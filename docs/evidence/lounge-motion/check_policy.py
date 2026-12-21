"""Local role replay only. Never target an existing development or hosted cluster."""
import argparse
import os
import secrets
import signal
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_motion as qa
from remaining_games import guard

TEST = "tests/test_party_change_rls.py"


def run(work):
    guard()
    env = qa.preview.environment(work)
    cluster = qa.fresh_docker_postgres if qa.SOCKET.is_socket() else qa.preview.fresh_postgres
    if cluster == qa.preview.fresh_postgres and not qa.preview.PG:
        raise qa.preview.PreviewError("Start Docker Desktop or install Homebrew PostgreSQL 17.")
    with cluster(work, env) as (_, url):
        db = {**env, "APP_ENV": "development", "DEV_AUTH_ENABLED": "true",
              "DATABASE_URL": url, "APP_SECRET": secrets.token_hex(32)}
        qa.check("Local recipient policy under restricted roles",
                 [qa.preview.PYTHON, "-B", "scripts/isolated_backend.py", TEST,
                  "-q", "--disable-warnings", "-p", "no:cacheprovider"], db, 240)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("test", choices=[TEST])
    parser.parse_args()
    os.umask(0o077)
    signal.signal(signal.SIGHUP, qa.stop)
    signal.signal(signal.SIGTERM, qa.stop)
    try:
        with tempfile.TemporaryDirectory(prefix="games-rls-", dir="/tmp") as directory:
            run(Path(directory).resolve())
    except qa.preview.PreviewError as exc:
        raise SystemExit(str(exc)) from None
    except (KeyboardInterrupt, OSError, subprocess.SubprocessError):
        raise SystemExit("Local policy checks interrupted or a dependency is unavailable.") from None
