"""Disposable database for local Mac QA when Docker Desktop is already running."""

import re
import secrets
import subprocess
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
    role = "party_" + secrets.token_hex(6)
    password = secrets.token_hex(32)
    marker = "games-motion-" + secrets.token_hex(10)
    cidfile = work / "container-id"
    with preview.local_port() as (_, port):
        address = f"{preview.LOOPBACK}:{port}"
    cmd = [
        CLI, "--host", "unix://" + str(SOCKET), "run", "--pull=never", "--rm",
        "--name", marker, "--cidfile", str(cidfile), "--log-driver=none",
        "--cpus=2", "--memory=1g", "--shm-size=128m",
        "--tmpfs", "/var/lib/postgresql/data:rw,nosuid,size=512m",
        "--publish", address + ":5432", "--env", "POSTGRES_USER", "--env", "POSTGRES_PASSWORD",
        "--env", "POSTGRES_DB=postgres", "--env", "POSTGRES_INITDB_ARGS=--locale=C --encoding=UTF8",
        image, "postgres", "-c", "cluster_name=" + marker,
    ]
    # Only the Docker CLI sees these random, single-use credentials.
    private = {**env, "POSTGRES_USER": role, "POSTGRES_PASSWORD": password}
    print("Starting a temporary PostgreSQL 17 container on loopback…", flush=True)
    with preview.service(cmd, work, private) as process:
        try:
            preview.wait_for("Docker PostgreSQL", process, lambda: matches_database(port, role, password, marker))
            if not cidfile.is_file() or not re.fullmatch(r"[0-9a-f]{64}", cidfile.read_text().strip()):
                raise preview.PreviewError("Docker did not return a valid container ID.")
            print("Verified local PostgreSQL 17. Running isolated checks…", flush=True)
            yield process, f"postgresql+psycopg://{role}:{password}@{address}/postgres"
        finally:
            # Docker Desktop writes the full immutable ID to our private directory.
            # No name lookup, volumes, existing databases or shared cleanup commands.
            cid = cidfile.read_text().strip() if cidfile.is_file() else ""
            if re.fullmatch(r"[0-9a-f]{64}", cid) and process.poll() is None:
                stopped = docker(env, "stop", "--time=8", cid, timeout=20)
                if stopped.returncode and b"No such container" not in stopped.stderr:
                    raise preview.PreviewError("Check the temporary container in Docker Desktop: " + marker)
