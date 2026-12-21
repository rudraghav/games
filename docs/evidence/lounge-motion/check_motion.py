"""Local-only QA. No deployment or network account. Use --run to start ephemeral services."""
import argparse
import os
import re
import secrets
import select
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import party_preview as preview
from docker_postgres import SOCKET, fresh_docker_postgres

SPECS = ["tests/browser/" + name + ".spec.ts" for name in (
    "lounge-performance", "party-voice", "private-party", "destinations",
    "party-recovery", "party-integration", "lounge",
)]


# A single, private progress record lets the operator check a long run without
# collecting shell history, invitation links, screenshots or browser logs.
progress = None


def note(event):
    if progress is not None:
        print(time.strftime("%Y-%m-%d %H:%M:%S"), event, file=progress, flush=True)


def failure_summary(output):
    """Only give the operator test locations and known error categories."""
    for source in sorted(set(re.findall(
        r"(?:tests/browser/[a-z0-9_.-]+\.spec\.ts:\d+|(?:backend/)?tests/test_[a-z0-9_]+\.py(?:::\w+|:\d+))",
        output,
    ))):
        note(source)
        print(source, flush=True)
    if "INCONCLUSIVE:" in output:
        print("Checkout changed during verification. Run again with no edits in progress.", flush=True)
    if "Failed to fetch" in output and "Google Fonts" in output:
        print("Next could not download the web fonts. Check the Mac’s internet connection.", flush=True)
    for error in ("UndefinedTable", "UndefinedFunction", "IntegrityError", "ProgrammingError",
                  "InvalidTextRepresentation", "OperationalError", "InsufficientPrivilege",
                  "ForeignKeyViolation", "AssertionError", "TimeoutError"):
        if re.search(rf"\b{error}\b", output):
            print(error, flush=True)


def check(label, args, env, timeout=900, *, cwd=ROOT):
    note(label)
    print(label + "…", flush=True)
    # Suppress all private database output, invitation links and browser dumps.
    result = subprocess.run(args, check=False, env=env, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    for line in result.stdout.splitlines():
        if re.fullmatch(r"(?:desktop|phone) (?:\(touch, 4× CPU\)|\(keyboard\)) · [A-Za-z0-9 ,·./%×:-]{8,220}", line):
            note(line)
            print(line, flush=True)
        if re.fullmatch(r"\s*\d+ passed \([0-9.ms]+\)", line):
            note(line.strip())
            print(line.strip(), flush=True)
    if result.returncode:
        failure_summary(result.stdout + "\n" + result.stderr)
        raise preview.PreviewError(label + " failed. No production changes.")
    note("Passed " + label)
    print("Passed " + label, flush=True)


def measurement_build(env):
    # Only the Next build downloads fonts. Keep proxies out of loopback tests.
    build = {**env, **{k: os.environ[k] for k in ("HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "NODE_USE_ENV_PROXY")
                       if k in os.environ}}
    # The invite card renderer looks up its fonts and frame under process.cwd().
    check("Local measurement build", ["node", "node_modules/next/dist/bin/next", "build"], build, cwd=preview.WEB)


def main(work, run):
    if os.getuid() == 0 or os.environ.get("VERCEL"):
        raise preview.PreviewError("Run as your regular Mac user.")
    docker = SOCKET.is_socket()
    if not docker and not preview.PG:
        raise preview.PreviewError("Start Docker Desktop or install Homebrew PostgreSQL 17.")
    if any((ROOT.parent / name).is_file() for name in (".env", ".env.ai.local")):
        raise preview.PreviewError("Use a checkout without parent directory settings.")
    for directory in (ROOT, preview.BACKEND, preview.WEB):
        if any(f.is_file() and f.name not in (".env.example", ".env.template")
               for f in directory.glob(".env*")):
            raise preview.PreviewError("Use a clean checkout without private environment files.")
    for key in tuple(os.environ):
        if key.startswith("PG"):
            del os.environ[key]
    base = preview.environment(work)
    env = {**base, "HOME": str(Path.home()), "NEXT_TELEMETRY_DISABLED": "1",
           "NEXT_PUBLIC_LOUNGE_DEMO": "1", "NEXT_PUBLIC_DEV_AUTH": "true",
           "DEV_AUTH_ENABLED": "true", "APP_ENV": "development", "LOUNGE_ACCESS": "everyone",
           "PARTY_VOICE_ENABLED": "false"}
    playwright = ["node", "node_modules/@playwright/test/cli.js", "test", *SPECS, "--workers=1",
                  "--output", str(work / "results"), "--trace=off", "--reporter=list"]
    check("Browser test discovery", [*playwright, "--list"], env)
    if not run:
        print("Dry check only. No servers started.")
        return
    print("Local QA only. Temporary PostgreSQL, Games and Chromium will close on exit.", flush=True)

    def prepare_tests(url):
        # isolated_backend creates and drops separate games_verify_* databases.
        # The initial database remains untouched for the browser preview.
        db = {**env, "DATABASE_URL": url, "APP_SECRET": secrets.token_hex(32)}
        check("Migrations, policy tests and multiplayer",
              [preview.PYTHON, "-B", "scripts/verify.py", "migrations", "multiplayer"], db, 3600)
        check("Browser type checks", ["node", "node_modules/typescript/bin/tsc", "-p", "tests/tsconfig.json"], env)
        measurement_build(env)

    def run_tests(app):
        # Read lines from the unbuffered descriptor so select sees every chunk.
        received = b""
        match = None
        for _ in range(12):
            if not select.select([app.stdout], [], [], 15)[0]:
                if app.poll() is not None:
                    break
                continue
            part = os.read(app.stdout.fileno(), 4096)
            if not part:
                break
            received += part
            match = re.search(rb"(?m)^GAMES_TEST_URL=(http://127\.0\.0\.1:[0-9]{1,5})\r?\n", received)
            if match:
                break
        if not match or app.poll() is not None:
            raise preview.PreviewError("Local party did not start.")
        test = {**env, "GAMES_TEST_URL": match[1].decode("ascii"), "GAMES_LOUNGE_PERF": "1"}
        check("Chromium desktop and emulated phone", playwright, test, 3600)

    stack = work / "stack"
    stack.mkdir(mode=0o700)
    note("Docker Desktop" if docker else "Homebrew PostgreSQL")
    preview.launch(stack, check=False, browser_tests=True, prepare_tests=prepare_tests, run_tests=run_tests,
                   test_cluster=fresh_docker_postgres if docker else None)
    print("Local QA complete. Hosted Realtime and physical microphones need separate checks.")


def stop(*_):
    raise KeyboardInterrupt


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", action="store_true")
    args = parser.parse_args()
    os.umask(0o077)
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGHUP, stop)
    directory = ROOT / ".git/codex-workflow"
    if args.run and directory.is_dir() and directory.resolve() == directory:
        record = directory / "motion-check.log"
        progress = os.fdopen(os.open(record, os.O_CREAT | os.O_TRUNC | os.O_WRONLY | os.O_NOFOLLOW, 0o600), "w")
    try:
        with tempfile.TemporaryDirectory(prefix="games-motion-", dir="/tmp") as folder:
            main(Path(folder).resolve(), args.run)
        note("Complete")
    except preview.PreviewError as exc:
        note("Stopped")
        raise SystemExit(str(exc)) from None
    except (KeyboardInterrupt, subprocess.TimeoutExpired, OSError):
        note("Interrupted")
        raise SystemExit("Local checks interrupted. No production changes.") from None
    finally:
        if progress is not None:
            progress.close()
