"""Run the other Games browser specs locally. Discovery and preview builds only unless --run."""
import argparse
import fcntl
import http.client
import json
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
PARTIES = ("circles", "dance", "tables")
WIDTHS = ("320", "390", "768", "1024", "1440")
REPAIR_COUNTS = {"desktop": 15, "phone": 53}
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


def catalogue():
    games = json.loads((ROOT / "packages/api-client/src/generated/catalog.json").read_text())
    ids = {game["id"] for game in games}
    if len(ids) != 38 or len(games) != len(ids) or not all(re.fullmatch("[a-z0-9-]+", g) for g in ids):
        raise Error("Check the expected 38 tutorial IDs.")
    return ids


def selection(project, repair):
    args = []
    if repair:
        args.append(r"party-(circles|dance|tables)\.spec\.ts$")
        if project == "phone":
            args.append(r"tutorial-depth\.spec\.ts$")
    # Playwright takes all subsequent positional arguments as project names.
    return [*args, "--project", project]


def discover_repairs(cmd, cwd, env):
    for project in PROJECTS:
        result = subprocess.run([*cmd, *selection(project, True), "--list"], cwd=cwd, env=env,
                                capture_output=True, timeout=120)
        rows = re.findall(r"^  \[([^]]+)\] › ([\w.-]+)\.spec\.ts:\d+:\d+ › (.+)$",
                          result.stdout.decode(), re.M)
        expected = {(project, "party-" + party, w + "px") for party in PARTIES for w in WIDTHS}
        if project == "phone":
            expected.update((project, "tutorial-depth", "mobile tutorial decisions in " + g) for g in catalogue())
        actual = {(p, name, title.rsplit(" at ", 1)[-1] if name.startswith("party-") else title)
                  for p, name, title in rows}
        if result.returncode or len(rows) != REPAIR_COUNTS[project] or actual != expected:
            raise Error(project + " repair selection changed. Check the party widths and phone tutorials.")
        note(f"Selected {len(rows)} {project} checks.")


def verify_previews(cwd, env):
    # Exercise beforeAll from Playwright's actual working directory before starting Docker.
    for party in PARTIES:
        script = f"docs/evidence/destinations/{party}-preview/render.cjs"
        result = subprocess.run(["node", script, "--stdout"], cwd=cwd, env=env, timeout=60, capture_output=True)
        if result.returncode or not result.stdout.startswith(b"<!doctype html>") or len(result.stdout) > 4_000_000:
            raise Error("Could not build the isolated " + party + " preview.")
    note("Verified all three party preview builds in isolation.")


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


def report(project, output, code, repair=False):
    # Only public catalogue IDs, known widths, fixed error labels and source locations.
    text = re.sub(rb"\x1b\[[0-9;]*m", b"", output).decode(errors="replace")
    counts = {kind: int(count) for count, kind in re.findall(
        r"^\s*(\d+) (passed|skipped|failed|interrupted|flaky|did not run)\b", text, re.M)}
    for block in re.split(r"(?m)^\s*\d+\) \[(?:desktop|phone)\] › ", text)[1:]:
        header = re.match(r"(?:[^\n]*?/)?([a-z0-9_.-]+\.spec\.ts:\d+):\d+([^\n]*)", block)
        if not header:
            continue
        location, title = header.groups()
        details = [project, location]
        game = re.match(r" › mobile tutorial decisions in ([a-z0-9-]+)(?:\s|$)", title)
        width = re.search(r" at (\d+)px(?:\s|$)", title)
        if location.startswith("tutorial-depth.spec.ts:") and game and game[1] in catalogue():
            details.append(game[1])
        if location.startswith("party-") and width and width[1] in WIDTHS:
            details.append(width[1] + "px")
        if game or width:
            details.extend(dict.fromkeys(re.findall(
                r"tests/browser/([a-z0-9_.-]+\.ts:\d+:\d+)\b", block)))
            errors = "\n".join(re.findall(r"(?m)^[ \t]*(?:\w*Error:|Test timeout)[^\n]*", block))
            for label in ("TimeoutError", "Test timeout", "locator.click", "toBeVisible", "toHaveText",
                          "toHaveAttribute", "toBeGreaterThan", "toContainText", "browserType.launch"):
                if label in errors:
                    details.append(label)
        note(" ".join(details))
    note(project + " " + ", ".join(f"{n} {key}" for key, n in counts.items()))
    if code or any(counts.get(k) for k in ("failed", "interrupted", "flaky", "did not run")):
        return False
    if repair:
        return counts.get("passed") == REPAIR_COUNTS[project] and not counts.get("skipped")
    return counts.get("passed", 0) > 0 and counts["passed"] + counts.get("skipped", 0) == PER_PROJECT


def run_project(project, cmd, cwd, env, servers, repair=False):
    note("Starting " + project + " with one Chromium worker.")
    total = REPAIR_COUNTS[project] if repair else PER_PROJECT
    with tempfile.TemporaryFile(dir=cwd) as log, preview.service(
        [*cmd, *selection(project, repair)], cwd, env, output=log,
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
                if seen and last + (5 if repair else 20) <= int(seen[-1]) <= total:
                    last = int(seen[-1])
                    note(f"{project} reached {last} of {total} entries.")
        log.seek(0)
        return report(project, log.read(), test.returncode, repair)


def serve(work, cwd, cmd, pg, url, repair=False):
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
                results = [run_project(p, cmd, cwd, test_env, (pg, api, app), repair) for p in PROJECTS]
                if not all(results):
                    raise Error("Browser checks failed or the selected count changed.")


def open_log(name):
    record = ROOT / ".git/codex-workflow" / name
    if record.resolve() != record:
        raise Error("Expected a private checkout log.")
    # Opening with os.open and no O_TRUNC leaves the previous receipt intact.
    return os.fdopen(os.open(record, os.O_CREAT | os.O_WRONLY | os.O_NOFOLLOW, 0o600), "w")


def main(work, run, repair=False):
    guard()
    cwd = work / "checks"
    cwd.mkdir()
    # Tests use relative fixture paths and some write their own output/ and .vercel/ artifacts.
    for name in ("backend", "docs", "tests"):
        (cwd / name).symlink_to(ROOT / name, target_is_directory=True)
    cmd = ["node", CLI, "test", "--config", CONFIG, "--workers=1", "--trace=off",
           "--reporter=list", "--output", work / "results"]
    before = snapshot(ROOT) if run else None
    env = browser_env(work, 1)
    if repair:
        discover_repairs(cmd, cwd, env)
    else:
        discover(cmd, cwd, env)
    verify_previews(cwd, env)
    if not run:
        note("Discovery and preview builds only. No services started.")
        return
    if not before["fingerprint_complete"]:
        raise Error("Incomplete checkout fingerprint.")
    note("Source " + before["head"] + " " + before["fingerprint"])
    cluster = fresh_docker_postgres if SOCKET.is_socket() else preview.fresh_postgres
    if cluster == preview.fresh_postgres and not preview.PG:
        raise Error("Start Docker Desktop or install Homebrew PostgreSQL 17.")
    with cluster(work, preview.environment(work)) as (pg, url):
        serve(work, cwd, cmd, pg, url, repair)
    if not same_source(before, snapshot(ROOT)):
        raise Error("Checkout changed. Results are inconclusive.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", action="store_true")
    parser.add_argument("--repair", action="store_true", help="Check the three party previews and all phone tutorials.")
    args = parser.parse_args()
    os.umask(0o077)
    signal.signal(signal.SIGHUP, stop)
    signal.signal(signal.SIGTERM, stop)
    full_log = None
    try:
        if args.run:
            full_log = open_log("remaining-games.log")
            try:
                fcntl.flock(full_log, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                raise Error("Another browser verification is active.") from None
            progress = open_log("party-repairs.log") if args.repair else full_log
            progress.truncate(0)
            note("Local Games checks only. Temporary services will stop on exit.")
        with tempfile.TemporaryDirectory(prefix="games-qa-", dir="/tmp") as directory:
            main(Path(directory).resolve(), args.run, args.repair)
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
        if full_log and not full_log.closed:
            full_log.close()
