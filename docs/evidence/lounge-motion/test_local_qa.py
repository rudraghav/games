"""Offline tests for the Docker Desktop motion check. No Docker access."""
import io
import os
import sys
import tempfile
import unittest
from contextlib import contextmanager, redirect_stdout
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_motion as qa
import docker_postgres as pg


class LocalChecks(unittest.TestCase):
    def test_only_safe_diagnostics(self):
        with redirect_stdout(io.StringIO()) as out:
            qa.failure_summary("postgresql://private-info\nFAILED tests/test_room.py::test_policy[private-info]\n"
                               "psycopg.errors.InsufficientPrivilege: private-info\n"
                               "tests/browser/lounge.spec.ts:17:2")
        self.assertNotIn("private-info", out.getvalue())
        self.assertIn("test_policy", out.getvalue())
        self.assertIn("lounge.spec.ts:17", out.getvalue())
        self.assertIn("InsufficientPrivilege", out.getvalue())

    def test_match_requires_database_role_marker_and_major(self):
        import psycopg
        with patch.object(psycopg, "connect") as connect:
            row = connect.return_value.__enter__.return_value.execute.return_value.fetchone
            row.return_value = ("postgres", "test", "cluster", 17)
            self.assertTrue(pg.matches_database(4321, "test", "test-only", "cluster"))
            self.assertEqual(connect.call_args.kwargs["hostaddr"], "127.0.0.1")
            for index in range(4):
                values = list(("postgres", "test", "cluster", 17))
                values[index] = None
                row.return_value = tuple(values)
                self.assertFalse(pg.matches_database(4321, "test", "test-only", "cluster"))

    def test_loopback_cleanup_even_when_checks_fail(self):
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            env = qa.preview.environment(work)
            marker = "a" * 64

            @contextmanager
            def service(command, cwd, private):
                self.assertEqual(cwd, work)
                self.assertEqual(command[2], "unix://" + str(pg.SOCKET))
                self.assertIn("127.0.0.1:4321:5432", command)
                self.assertIn("--rm", command)
                self.assertIn("--tmpfs", command)
                self.assertNotIn(private["POSTGRES_PASSWORD"], " ".join(map(str, command)))
                self.assertNotIn("DOCKER_HOST", private)
                (work / "container-id").write_text(marker)
                yield Mock(poll=Mock(return_value=None))

            with (
                patch.dict(os.environ, {"DOCKER_HOST": "tcp://unrelated"}),
                patch.object(Path, "is_socket", return_value=True),
                patch.object(Path, "is_file", return_value=True),
                patch.object(pg, "docker", return_value=Mock(returncode=0)) as cli,
                patch.object(pg.preview, "local_port") as port,
                patch.object(pg.preview, "service", service),
                patch.object(pg, "matches_database", return_value=True),
                redirect_stdout(io.StringIO()),
            ):
                port.return_value.__enter__.return_value = None, 4321
                with self.assertRaisesRegex(RuntimeError, "fixture failure"):
                    with pg.fresh_docker_postgres(work, env) as (_, url):
                        self.assertTrue(url.endswith("@127.0.0.1:4321/postgres"))
                        raise RuntimeError("fixture failure")
                cli.assert_called_with(env, "stop", "--time=8", marker, timeout=20)
                self.assertNotIn("POSTGRES_PASSWORD", env)

    def test_refuse_unavailable_engine(self):
        with (
            patch.object(Path, "is_socket", return_value=True),
            patch.object(Path, "is_file", return_value=True),
            patch.object(pg, "docker", return_value=Mock(returncode=1, stderr=b"permission denied private-info")),
            patch.object(pg.preview, "service") as app,
            redirect_stdout(io.StringIO()),
            self.assertRaisesRegex(qa.preview.PreviewError, "Mac Terminal"),
        ):
            with pg.fresh_docker_postgres(Path("/unused"), {}):
                self.fail("no container may start")
        app.assert_not_called()


if __name__ == "__main__":
    unittest.main()
