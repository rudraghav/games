"""Run the other Games browser specs locally. Dry discovery only unless --run."""
import argparse
import fcntl
import http.client
import os
import re
import secrets
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from check_motion import ROOT, SPECS, SOCKET, fresh_docker_postgres, preview, stop
from workflow_store import same_source, snapshot

CONFIG = HERE / "remaining.config.ts"
CLI = ROOT / "node_modules/@playwright/test/cli.js"
PROJECTS = ("desktop", "phone")
PER_PROJECT = 372
Error = preview.PreviewError
progress = None


def note(message):
    print(message, flush=True)
    if progress:
        print(time.strftime("%Y-%m-%d %H:%M:%S"), message, file=progress, flush=True)


def guard():
    if os.getuid() == 0 or os.environ.get("VERCEL"):
        raise Error("Run as your regular Mac user.")
    for directory in (ROOT.parent, ROOT, ROOT / "apps", preview.BACKEND, preview.WEB):
        if any(p.name not in (".env.example", ".env.template") for p in directory.glob(".env*")):
            raise Error("Use a clean Games checkout without local settings files.")
    for key in tuple(os.environ):
        if key.startswith("PG"):
            del os.environ[key]


def browser_env(work, port):
    return {
        **preview.environment(work), "PLAYWRIGHT_BROWSERS_PATH": str(Path.home() / "Library/Caches/ms-playwright"),
        "NO_COLOR": "1", "LOCAL_GAME_TEST_PORT": str(port), "LOCAL_GAME_EXCLUDE": ",".join(SPECS),
    }


def discover(cmd, cwd, env):
    result = subprocess.run([*cmd, "--list"], cwd=cwd, env=env, capture_output=True, timeout=120)
    rows = re.findall(r"^  \[(desktop|phone)\] › ([a-z0-9_.-]+\.spec\.ts):", result.stdout.decode(), re.M)
    if (result.returncode or any("tests/browser/" + name in SPECS for _, name in rows)
            or any(sum(group == p for group, _ in rows) != PER_PROJECT for p in PROJECTS)
            or len({name for _, name in rows}) != 84):
        raise Error("Browser selection changed. Check the expected 744 entries across 84 specs.")
    note("Discovered 744 entries in 84 specs. The seven motion specs are excluded.")


def prepare_web(web):
    # A sibling has the same monorepo and Tailwind paths. Next may rewrite
    # next-env.d.ts, tsconfig, its agent docs and caches only in the copy.
    for name in ("package.json", "tsconfig.json", "next.config.ts", "postcss.config.mjs", "next-env.d.ts"):
        shutil.copyfile(preview.WEB / name, web / name)
    shutil.copytree(preview.WEB / "src", web / "src")
    for name in ("node_modules", "public", "assets"):
        (web / name).symlink_to(preview.WEB / name, target_is_directory=True)


def web_ready(port):
    conn = http.client.HTTPConnection(preview.LOOPBACK, port, timeout=10)
    try:
        conn.request("GET", "/")
        return conn.getresponse().status == 200
    except (OSError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def report(project, output, code):
    # Keep only counts and source locations. Never retain traces, case titles or payloads.
    text = re.sub(rb"\x1b\[[0-9;]*m", b"", output).decode(errors="replace")
    counts = {kind: int(count) for count, kind in re.findall(
        r"^\s*(\d+) (passed|skipped|failed|interrupted|did not run)\b", text, re.M)}
    for location in sorted(set(re.findall(
        r"^\s*\d+\) \[(?:desktop|phone)\] › (?:.*?/)?([a-z0-9_.-]+\.spec\.ts:\d+):", text, re.M))):
        note(project + " " + location)
    note(project + " " + ", ".join(f"{n} {key}" for key, n in counts.items()))
    return (code == 0 and counts.get("passed", 0) > 0
            and counts["passed"] + counts.get("skipped", 0) == PER_PROJECT)


def run_project(project, cmd, cwd, env, servers):
    note("Starting " + project + " with one Chromium worker.")
    with tempfile.TemporaryFile(dir=cwd) as log, preview.service(
        [*cmd, "--project", project], cwd, env, output=log,
    ) as test:
        deadline = time.monotonic() + 14400
        last = 0
        while test.poll() is None:
            if any(service.poll() is not None for service in servers):
                raise Error("A temporary service stopped during browser checks.")
            if time.monotonic() > deadline:
                raise Error(project + " checks timed out.")
            try:
                test.wait(timeout=5)
            except subprocess.TimeoutExpired:
                # pread leaves the worker's output offset unchanged.
                size = os.fstat(log.fileno()).st_size
                tail = os.pread(log.fileno(), 32768, max(0, size - 32768))
                seen = re.findall(rb"^\s*[^\s]+\s+(\d+) \[(?:desktop|phone)\] ", tail, re.M)
                if seen and last + 20 <= int(seen[-1]) <= PER_PROJECT:
                    last = int(seen[-1])
                    note(f"{project} reached {last} of {PER_PROJECT} entries.")
        log.seek(0)
        return report(project, log.read(), test.returncode)


def serve(work, cwd, cmd, pg, url):
    api_dir = work / "api"
    api_dir.mkdir()
    base = preview.environment(work)
    db = {"DATABASE_URL": url, "APP_SECRET": secrets.token_hex(32), "APP_ENV": "development",
          "DEV_AUTH_ENABLED": "true", "LOUNGE_ACCESS": "everyone", "PARTY_VOICE_ENABLED": "false"}
    env = {**base, **db, "PYTHONPATH": str(preview.BACKEND)}
    migrate = [preview.PYTHON, "-B", "-m", "alembic", "-c", preview.BACKEND / "alembic.ini"]
    note("Applying migrations and checking schema on the temporary database.")
    preview.run_step("Migrations", [*migrate, "upgrade", "head"], api_dir, env)
    preview.run_step("Schema check", [*migrate, "check"], api_dir, env)
    with tempfile.TemporaryDirectory(dir=preview.WEB.parent, prefix="games-remaining-") as folder:
        web = Path(folder)
        prepare_web(web)
        with preview.local_port() as (_, api_port), preview.local_port() as (_, web_port):
            origin = f"http://127.0.0.1:{api_port}"
        api_cmd = [preview.PYTHON, "-B", "-m", "uvicorn", "app.main:app", "--host", preview.LOOPBACK,
                   "--port", str(api_port), "--no-access-log", "--no-proxy-headers"]
        web_cmd = ["node", "node_modules/next/dist/bin/next", "dev", "--hostname", preview.LOOPBACK,
                   "--port", str(web_port)]
        web_env = {**base, "BACKEND_INTERNAL_URL": origin, "DEV_AUTH_ENABLED": "true",
                   "NEXT_PUBLIC_DEV_AUTH": "true", "NEXT_TELEMETRY_DISABLED": "1", "NODE_ENV": "development"}
        note("Starting the local API and Next development server.")
        with preview.service(api_cmd, api_dir, env) as api:
            preview.wait_for("Games API", api, lambda: preview.healthy(api_port))
            with preview.service(web_cmd, web, web_env) as app:
                preview.wait_for("Games web", app, lambda: web_ready(web_port))
                # Tarot's local seed helper requires the very same disposable DB.
                test_env = {**browser_env(work, web_port), **db}
                results = [run_project(p, cmd, cwd, test_env, (pg, api, app)) for p in PROJECTS]
                if not all(results):
                    raise Error("Browser checks failed or the selected count changed.")


def main(work, run):
    guard()
    cwd = work / "checks"
    cwd.mkdir()
    # Tests use relative fixture paths and some write their own output/ and .vercel/ artifacts.
    for name in ("backend", "docs", "tests"):
        (cwd / name).symlink_to(ROOT / name, target_is_directory=True)
    cmd = ["node", CLI, "test", "--config", CONFIG, "--workers=1", "--trace=off",
           "--reporter=list", "--output", work / "results"]
    before = snapshot(ROOT) if run else None
    discover(cmd, cwd, browser_env(work, 1))
    if not run:
        note("Discovery only. No services started.")
        return
    if not before["fingerprint_complete"]:
        raise Error("Incomplete checkout fingerprint.")
    note("Source " + before["head"] + " " + before["fingerprint"])
    cluster = fresh_docker_postgres if SOCKET.is_socket() else preview.fresh_postgres
    if cluster == preview.fresh_postgres and not preview.PG:
        raise Error("Start Docker Desktop or install Homebrew PostgreSQL 17.")
    with cluster(work, preview.environment(work)) as (pg, url):
        serve(work, cwd, cmd, pg, url)
    if not same_source(before, snapshot(ROOT)):
        raise Error("Checkout changed. Results are inconclusive.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", action="store_true")
    args = parser.parse_args()
    os.umask(0o077)
    signal.signal(signal.SIGHUP, stop)
    signal.signal(signal.SIGTERM, stop)
    try:
        if args.run:
            record = ROOT / ".git/codex-workflow/remaining-games.log"
            if record.resolve() != record:
                raise Error("Expected a private checkout log.")
            handle = os.fdopen(os.open(record, os.O_CREAT | os.O_WRONLY | os.O_NOFOLLOW, 0o600), "w")
            try:
                fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                handle.close()
                raise Error("Another browser verification is active.") from None
            progress = handle
            progress.truncate(0)
            note("Local Games checks only. Temporary services will stop on exit.")
        with tempfile.TemporaryDirectory(prefix="games-qa-", dir="/tmp") as directory:
            main(Path(directory).resolve(), args.run)
        if args.run:
            note("Complete. Local checks only.")
    except Error as exc:
        note("Stopped. " + str(exc))
        raise SystemExit(1) from None
    except (KeyboardInterrupt, OSError, subprocess.SubprocessError):
        note("Stopped. Local checks interrupted or a dependency is unavailable.")
        raise SystemExit(1) from None
    finally:
        if progress:
            progress.close()
