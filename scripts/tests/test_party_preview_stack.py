"""Check the compiled preview through the real API without a hosted account or sockets.

Run explicitly with the backend pytest environment after a local production build.
Only the test subprocess sees the temporary credentials. Never log its traffic.
"""

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / part) for part in ("scripts", "backend", "backend/tests")]

import party_preview as preview
from test_private_party import client, database  # noqa: F401


def test_compiled_seats_and_authorized_pulses(client):  # noqa: F811
    preview.preflight()
    with tempfile.TemporaryDirectory(prefix="party-test-") as directory:
        work = Path(directory)
        web = preview.prepare_web(work)
        helper = "party_preview_stack.cjs"
        shutil.copyfile(ROOT / "scripts/tests" / helper, web / helper)
        env = {
            **preview.environment(work),
            "NODE_ENV": "production",
            "NEXT_TELEMETRY_DISABLED": "1",
            "DEV_AUTH_ENABLED": "true",
            "BACKEND_INTERNAL_URL": "http://127.0.0.1:1",  # intercepted by the adapter
        }
        calls = 0
        with subprocess.Popen(
            ["node", helper],
            cwd=web,
            env=env,
            text=True,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        ) as proc:
            try:
                for line in proc.stdout:
                    if not line.startswith("API "):
                        continue
                    calls += 1
                    method, path, auth, body = json.loads(line[4:])
                    if calls > 80 or not path.startswith("/v1/"):
                        raise RuntimeError("Unexpected test request")
                    response = client.request(
                        method,
                        path,
                        headers={"Authorization": auth} if auth else {},
                        json=body,
                    )
                    if not response.is_success:
                        raise RuntimeError(
                            f"Fixture request {calls} failed ({response.status_code})"
                        )
                    proc.stdin.write(response.text + "\n")
                    proc.stdin.flush()
                if proc.wait(timeout=15) != 0 or calls < 25:
                    raise RuntimeError(
                        f"Compiled preview check stopped after {calls} API requests (code {proc.returncode})"
                    )
            finally:
                if proc.poll() is None:
                    proc.kill()
