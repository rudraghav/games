"""Disposable database for local Mac QA when Docker Desktop is already running."""

import re
import secrets
import subprocess
import tempfile
from contextlib import contextmanager
from pathlib import Path

import party_preview as preview

SOCKET = Path.home() / ".docker/run/docker.sock"
CLI = Path("/Applications/Docker.app/Contents/Resources/bin/docker")
IMAGE = "docker.io/library/postgres:17-alpine"


def docker(env, *args, timeout=15):
    # Do not inherit Docker contexts, credentials, proxies or remote endpoints.
    return subprocess.run(
        [CLI, "--host", "unix://" + str(SOCKET), *args],
        stdin=subprocess.DEVNULL, capture_output=True, env=env, timeout=timeout, check=False,
    )


def image_for_tests(env):
    for tag in [IMAGE, "docker.io/library/postgres:17"]:
        inspect = docker(env, "image", "inspect", "--format={{.Id}}", tag)
        if inspect.returncode == 0:
            return tag
    print("Downloading the official PostgreSQL 17 Alpine image for local tests…", flush=True)
    if docker(env, "pull", IMAGE, timeout=480).returncode:
        raise preview.PreviewError("Docker could not download postgres:17-alpine. Check Docker Desktop and network.")
    return IMAGE


def matches_database(port, role, password, marker):
    import psycopg

    try:
        with psycopg.connect(
            host=preview.LOOPBACK, hostaddr=preview.LOOPBACK, port=port,
            user=role, password=password, dbname="postgres", connect_timeout=2, sslmode="disable",
        ) as conn:
            return conn.execute(
                "SELECT current_database(), current_user, current_setting('cluster_name'), "
                "current_setting('server_version_num')::int / 10000"
            ).fetchone() == ("postgres", role, marker, 17)
    except psycopg.OperationalError:
        return False


def container_id(path):
    if not path.is_file() or path.is_symlink():
        return None
    try:
        cid = path.read_text().strip()
    except FileNotFoundError:
        return None
    return cid if re.fullmatch(r"[0-9a-f]{64}", cid) else None


def published_port(env, cid):
    # Docker can create the cidfile before the network mapping is ready.
    try:
        mapping = docker(env, "port", cid, "5432/tcp", timeout=5)
    except subprocess.TimeoutExpired:
        return None
    if mapping.returncode or not mapping.stdout.strip():
        return None
    match = re.fullmatch(rb"127\.0\.0\.1:([1-9][0-9]{0,4})", mapping.stdout.strip())
    if not match or int(match[1]) > 65535:
        raise preview.PreviewError("Docker did not publish exactly one loopback port.")
    return int(match[1])


def wait_for_database(process, env, cidfile, role, password, marker):
    port = None

    def ready():
        nonlocal port
        if port is None:
            cid = container_id(cidfile)
            if cid:
                port = published_port(env, cid)
        return port is not None and matches_database(port, role, password, marker)

    preview.wait_for("Docker PostgreSQL", process, ready)
    return port


@contextmanager
def fresh_docker_postgres(work, env):
    print("Checking the local Docker Desktop engine…", flush=True)
    if not CLI.is_file() or not SOCKET.is_socket():
        raise preview.PreviewError("Start Docker Desktop and wait for the engine to be ready.")
    status = docker(env, "version", "--format={{.Server.Version}}")
    if status.returncode:
        if b"permission denied" in status.stderr.lower() or b"operation not permitted" in status.stderr.lower():
            raise preview.PreviewError("This session cannot reach Docker Desktop. Open the check in Mac Terminal.")
        raise preview.PreviewError("Docker Desktop is not ready. Wait for the engine to start and try again.")

    image = image_for_tests(env)
    for attempt in range(2):
        with docker_attempt(work, env, image) as database:
            if database is not None:
                yield database
                return
        # Retry only an explicit bind failure, after the previous process has closed.
        if attempt == 0:
            print("Docker reported a port collision. Trying a fresh local port…", flush=True)
    raise preview.PreviewError("Docker could not allocate a free loopback port on either attempt.")


@contextmanager
def docker_attempt(work, env, image):
    role = "party_" + secrets.token_hex(6)
    password = secrets.token_hex(32)
    marker = "games-motion-" + secrets.token_hex(10)
    cidfile = work / (marker + ".cid")
    cmd = [
        CLI, "--host", "unix://" + str(SOCKET), "run", "--pull=never", "--rm",
        "--name", marker, "--cidfile", str(cidfile), "--log-driver=none",
        "--cpus=2", "--memory=1g", "--shm-size=128m",
        "--tmpfs", "/var/lib/postgresql/data:rw,nosuid,size=512m",
        "--publish", "127.0.0.1::5432", "--env", "POSTGRES_USER", "--env", "POSTGRES_PASSWORD",
        "--env", "POSTGRES_DB=postgres", "--env", "POSTGRES_INITDB_ARGS=--locale=C --encoding=UTF8",
        image, "postgres", "-c", "cluster_name=" + marker,
    ]
    # Only the Docker CLI sees these random, single-use credentials.
    private = {**env, "POSTGRES_USER": role, "POSTGRES_PASSWORD": password}
    print("Starting a temporary PostgreSQL 17 container on loopback…", flush=True)
    with tempfile.TemporaryFile(dir=work) as errors, preview.service(cmd, work, private, stderr=errors) as process:
        try:
            try:
                port = wait_for_database(process, env, cidfile, role, password, marker)
            except preview.PreviewError:
                code = process.poll()
                if code is None:
                    raise
                errors.seek(0)
                detail = errors.read(16384).lower()
                if b"address already in use" in detail or b"port is already allocated" in detail:
                    yield None
                    return
                raise preview.PreviewError(f"Docker exited before PostgreSQL was ready (exit {code}).") from None
            print("Verified local PostgreSQL 17. Running isolated checks…", flush=True)
            yield process, f"postgresql+psycopg://{role}:{password}@{preview.LOOPBACK}:{port}/postgres"
        finally:
            # Docker Desktop writes the full immutable ID to our private directory.
            # No name lookup, volumes, existing databases or shared cleanup commands.
            cid = container_id(cidfile)
            if cid and process.poll() is None:
                stopped = docker(env, "stop", "--time=8", cid, timeout=20)
                if stopped.returncode and b"No such container" not in stopped.stderr:
                    raise preview.PreviewError("Check the temporary container in Docker Desktop: " + marker)
