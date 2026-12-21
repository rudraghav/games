"""Launch a disposable development party on this computer, without hosted services."""

import argparse
import http.client
import os
import re
import secrets
import shutil
import signal
import socket
import subprocess
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "apps/web"
BACKEND = ROOT / "backend"
PYTHON = BACKEND / ".venv/bin/python"
LOOPBACK = "127.0.0.1"
TOOLS = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
PG = next(
    (
        Path(p)
        for p in (
            "/opt/homebrew/opt/postgresql@17/bin",
            "/usr/local/opt/postgresql@17/bin",
        )
        if (Path(p) / "postgres").is_file()
    ),
    None,
)


class PreviewError(RuntimeError):
    pass


def preflight(*, require_homebrew=True):
    if os.environ.get("VERCEL") or os.getuid() == 0:
        raise PreviewError("Use a regular account on your Mac.")
    if require_homebrew and (not PG or not (PG / "initdb").is_file()):
        raise PreviewError("The preview needs the local Homebrew PostgreSQL 17 tools.")
    if not shutil.which("node", path=TOOLS) or not (WEB / "node_modules/next").is_dir():
        raise PreviewError("The preview needs Node and installed web dependencies.")
    build = WEB / ".next"
    if not (build / "BUILD_ID").is_file() or not (build / "server/app/party/[id]/page.js").is_file():
        raise PreviewError("Build the local party app first with pnpm build.")
    # Next replaces public variables at compile time. Only accept a local build
    # whose Supabase settings are still unbound. Runtime env alone cannot undo it.
    chunks = (build / "static/chunks").rglob("*.js")
    unbound = False
    for chunk in chunks:
        source = chunk.read_bytes()
        if re.search(rb"https://[\w-]+\.supabase\.(co|in)|sb_publishable_[\w-]{10}", source):
            raise PreviewError("Rebuild without hosted Supabase settings.")
        if b"NEXT_PUBLIC_SUPABASE_URL" in source and b"NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" in source:
            unbound = True
    if not unbound:
        raise PreviewError("Could not verify a local web build. Rebuild without hosted settings.")


def environment(work):
    # All processes run one level below this private, empty directory. Pydantic
    # reads both "." and ".." for dotenv files. Never inherit any caller secrets.
    return {
        "HOME": str(work),
        "TMPDIR": str(work),
        "PATH": TOOLS,
        "LANG": "en_US.UTF-8",
        "PYTHONDONTWRITEBYTECODE": "1",
        "PYTHONNOUSERSITE": "1",
    }


def prepare_web(work):
    target = work / "web"
    target.mkdir()
    shutil.copytree(
        WEB / ".next",
        target / ".next",
        ignore=shutil.ignore_patterns("dev", "cache", "trace*", "diagnostics", ".env*"),
    )
    for name in ("public", "node_modules", "assets"):
        (target / name).symlink_to(WEB / name, target_is_directory=True)
    shutil.copyfile(ROOT / "scripts/party_preview.cjs", target / "party_preview.cjs")
    return target


def initdb_failure(stderr):
    """Return only fixed messages. Never print paths, argv or server output."""
    detail = (stderr or b"").lower()
    shared = b"shmget(" in detail or b"could not create shared memory segment" in detail
    semaphores = b"semget(" in detail or b"could not create semaphores" in detail
    if shared or semaphores:
        resource = "shared memory" if shared else "semaphores"
        if b"no space left on device" in detail:
            return (f"PostgreSQL setup failed. macOS has run out of available System V {resource}. "
                    "Save your work, restart the Mac and run the same command again. "
                    "No disk cleanup or API keys needed.")
        if b"operation not permitted" in detail or b"permission denied" in detail:
            return (f"PostgreSQL setup failed. This session denied access to System V {resource}. "
                    "Run the local check in Terminal as your regular Mac user.")
    if b"no space left on device" in detail:
        return "PostgreSQL setup failed. Check free space for the temporary database."
    if b"library not loaded" in detail or b"dyld[" in detail:
        return "PostgreSQL setup failed. A Homebrew PostgreSQL 17 library could not load."
    if b"permission denied" in detail or b"operation not permitted" in detail:
        return "PostgreSQL setup failed. Check access to the PostgreSQL 17 tools and temporary folder."
    return "PostgreSQL setup failed. The local PostgreSQL 17 initdb command failed."


def run_step(label, cmd, cwd, env):
    setup = PG is not None and cmd[0] == PG / "initdb"
    try:
        subprocess.run(
            cmd,
            cwd=cwd,
            env=env,
            check=True,
            timeout=90,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE if setup else subprocess.DEVNULL,
        )
    except (subprocess.SubprocessError, OSError) as exc:
        if setup:
            if isinstance(exc, subprocess.CalledProcessError):
                raise PreviewError(initdb_failure(exc.stderr)) from None
            if isinstance(exc, subprocess.TimeoutExpired):
                raise PreviewError("PostgreSQL setup timed out after 90 seconds.") from None
            raise PreviewError("Could not start the local PostgreSQL 17 initdb command.") from None
        # Errors from migrations and identity endpoints may contain credentials.
        raise PreviewError(f"{label} failed. Check local dependencies and the build.") from None


@contextmanager
def service(cmd, cwd, env, *, output=subprocess.DEVNULL, stderr=subprocess.DEVNULL, pass_fds=()):
    process = subprocess.Popen(
        cmd,
        cwd=cwd,
        env=env,
        stdin=subprocess.DEVNULL,
        stdout=output,
        stderr=stderr,
        start_new_session=True,
        pass_fds=pass_fds,
    )
    try:
        yield process
    finally:
        if process.poll() is None:
            process.send_signal(signal.SIGINT)  # PostgreSQL fast shutdown, no detached daemon
            try:
                process.wait(timeout=15)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                process.wait()


@contextmanager
def local_port():
    with socket.socket() as sock:
        sock.bind((LOOPBACK, 0))
        yield sock, sock.getsockname()[1]


def wait_for(label, process, ready):
    deadline = time.monotonic() + 35
    while process.poll() is None and time.monotonic() < deadline:
        if ready():
            return
        time.sleep(0.2)
    raise PreviewError(f"{label} did not start on loopback.")


def healthy(port):
    conn = http.client.HTTPConnection(LOOPBACK, port, timeout=2)
    try:
        conn.request("GET", "/health")
        response = conn.getresponse()
        return response.status == 200 and response.read() == b'{"status":"ok"}'
    except (OSError, http.client.HTTPException):
        return False
    finally:
        conn.close()


@contextmanager
def fresh_postgres(work, env):
    import psycopg

    data = work / "postgres"
    password = secrets.token_hex(32)
    role = "party_" + secrets.token_hex(6)
    with tempfile.NamedTemporaryFile(dir=work) as pw:
        pw.write((password + "\n").encode())
        pw.flush()
        run_step(
            "PostgreSQL setup",
            [
                PG / "initdb",
                "-D",
                data,
                "-U",
                role,
                "--pwfile=" + pw.name,
                "--auth=scram-sha-256",
                "--encoding=UTF8",
                "--locale=C",
            ],
            work,
            env,
        )
    with local_port() as (_, port):
        pg = [PG / "postgres", "-D", data, "-h", LOOPBACK, "-k", work, "-p", str(port)]

    # A random role + password and an exact data-directory check ensure a port
    # race cannot run migrations on another local server.
    def ready():
        try:
            with psycopg.connect(
                host=LOOPBACK,
                hostaddr=LOOPBACK,
                port=port,
                user=role,
                password=password,
                dbname="postgres",
                connect_timeout=2,
                sslmode="disable",
            ) as conn:
                actual = conn.execute("SHOW data_directory").fetchone()[0]
                return Path(actual).resolve() == data.resolve()
        except psycopg.OperationalError:
            return False

    with service(pg, work, env) as server:
        wait_for("PostgreSQL", server, ready)
        yield (
            server,
            f"postgresql+psycopg://{role}:{password}@{LOOPBACK}:{port}/postgres",
        )


def launch(work, check, browser_tests, *, prepare_tests=None, run_tests=None, test_cluster=None):
    # In-process QA hooks keep a single verified cluster alive through the run.
    # No caller-supplied database address or preview URL is accepted.
    if (prepare_tests or run_tests or test_cluster) and (check or not browser_tests):
        raise PreviewError("Test hooks require browser test mode.")
    env = environment(work)
    api_dir = work / "api"
    api_dir.mkdir()
    backend_env = {
        **env,
        "PYTHONPATH": str(BACKEND),
        "APP_ENV": "development",
        "APP_SECRET": secrets.token_hex(32),
        "DEV_AUTH_ENABLED": "true",
        "LOUNGE_ACCESS": "everyone",
        "PARTY_VOICE_ENABLED": "false",
    }
    web_env = {
        **env,
        "NODE_ENV": "production",
        "NEXT_TELEMETRY_DISABLED": "1",
        "DEV_AUTH_ENABLED": "true",
        "NEXT_PUBLIC_DEV_AUTH": "true",
    }
    migrate = [PYTHON, "-B", "-m", "alembic", "-c", BACKEND / "alembic.ini"]
    next_server = ["node", "party_preview.cjs"]
    if check:
        web = prepare_web(work)
        backend_env["DATABASE_URL"] = "postgresql+psycopg://127.0.0.1/offline"
        run_step(
            "Migration SQL",
            [*migrate, "upgrade", "head", "--sql"],
            api_dir,
            backend_env,
        )
        web_env["BACKEND_INTERNAL_URL"] = "http://127.0.0.1:1"  # intercepted in memory
        run_step("Next party page and proxy", [*next_server, "--check"], web, web_env)
        print("Party page, Next proxy and offline migration SQL passed. No server started.")
        return
    print(
        "Starting a temporary local party. All preview data will be discarded on exit.",
        flush=True,
    )
    with (test_cluster or fresh_postgres)(work, env) as (postgres, database):
        if prepare_tests:
            prepare_tests(database)
            preflight(require_homebrew=test_cluster is None)
        web = prepare_web(work)
        backend_env["DATABASE_URL"] = database
        run_step("Migrations", [*migrate, "upgrade", "head"], api_dir, backend_env)
        run_step("Schema check", [*migrate, "check"], api_dir, backend_env)
        with local_port() as (sock, port):
            sock.listen()
            # Preserve the socket's AF_INET family. Uvicorn's CLI --fd
            # reconstructs a Unix socket, which is incompatible with uvloop.
            api_cmd = [
                PYTHON,
                "-B",
                "-c",
                (
                    "import socket, sys, uvicorn; "
                    "sock = socket.socket(fileno=int(sys.argv[1])); "
                    "cfg = uvicorn.Config('app.main:app', access_log=False, proxy_headers=False); "
                    "uvicorn.Server(cfg).run(sockets=[sock])"
                ),
                str(sock.fileno()),
            ]
            with service(api_cmd, api_dir, backend_env, pass_fds=(sock.fileno(),)) as api:
                sock.close()
                wait_for("Games API", api, lambda: healthy(port))
                web_env["BACKEND_INTERNAL_URL"] = f"http://{LOOPBACK}:{port}"
                if browser_tests:
                    next_server.append("--browser-tests")
                output = subprocess.PIPE if run_tests else None
                with service(next_server, web, web_env, output=output) as node:
                    if run_tests:
                        run_tests(node)
                        if any(p.poll() is not None for p in (postgres, api, node)):
                            raise PreviewError("A local preview service stopped during testing.")
                        return
                    while all(p.poll() is None for p in (postgres, api, node)):
                        time.sleep(0.5)
                    raise PreviewError("A local preview service stopped. Check the build and try again.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--check", action="store_true", help="Verify prerequisites without listening")
    modes.add_argument("--browser-tests", action="store_true", help="One origin with empty sessions")
    args = parser.parse_args()
    try:
        preflight()
        # The parent also uses libpq for one local readiness check.
        for key in tuple(os.environ):
            if key.startswith("PG"):
                del os.environ[key]
        # A short path also fits PostgreSQL's macOS Unix socket length limit.
        with tempfile.TemporaryDirectory(prefix="games-party-", dir="/tmp") as directory:
            launch(Path(directory).resolve(), args.check, args.browser_tests)
    except KeyboardInterrupt:
        print("\nLocal party stopped.")
    except (OSError, PreviewError) as exc:
        raise SystemExit(str(exc)) from None


if __name__ == "__main__":

    def stop(*_):
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGHUP, stop)
    main()
