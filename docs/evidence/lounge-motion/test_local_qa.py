"""Offline tests for the Docker Desktop motion check. No Docker access."""
import io
import os
import subprocess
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
            def service(command, cwd, private, *, stderr):
                self.assertEqual(cwd, work)
                self.assertEqual(command[2], "unix://" + str(pg.SOCKET))
                self.assertEqual(command[command.index("--publish") + 1], "127.0.0.1::5432")
                self.assertIn("--rm", command)
                self.assertIn("--tmpfs", command)
                self.assertNotIn(private["POSTGRES_PASSWORD"], " ".join(map(str, command)))
                self.assertNotIn("DOCKER_HOST", private)
                Path(command[command.index("--cidfile") + 1]).write_text(marker)
                yield Mock(poll=Mock(return_value=None))

            with (
                patch.dict(os.environ, {"DOCKER_HOST": "tcp://unrelated"}),
                patch.object(Path, "is_socket", return_value=True),
                patch.object(Path, "is_file", return_value=True),
                patch.object(pg, "docker", return_value=Mock(returncode=0, stdout=b"127.0.0.1:4321\n")) as cli,
                patch.object(pg.preview, "local_port", side_effect=AssertionError("host port race")),
                patch.object(pg.preview, "service", service),
                patch.object(pg, "matches_database", return_value=True) as matches,
                redirect_stdout(io.StringIO()),
            ):
                with self.assertRaisesRegex(RuntimeError, "fixture failure"):
                    with pg.fresh_docker_postgres(work, env) as (_, url):
                        self.assertTrue(url.endswith("@127.0.0.1:4321/postgres"))
                        raise RuntimeError("fixture failure")
                self.assertEqual(matches.call_args.args[0], 4321)
                cli.assert_any_call(env, "port", marker, "5432/tcp", timeout=5)
                cli.assert_called_with(env, "stop", "--time=8", marker, timeout=20)
                self.assertNotIn("POSTGRES_PASSWORD", env)

    def test_only_one_verified_loopback_mapping(self):
        with patch.object(pg, "docker") as cli:
            for output in (b"0.0.0.0:51001", b"127.0.0.1:0", b"127.0.0.1:65536",
                           b"127.0.0.1:53123\n[::]:53123", b"127.0.0.1:111\n127.0.0.1:222"):
                cli.return_value = Mock(returncode=0, stdout=output)
                with self.subTest(output=output), self.assertRaisesRegex(pg.preview.PreviewError, "loopback"):
                    pg.published_port({}, "a" * 64)

    def test_wait_for_container_id_then_mapping_then_database(self):
        with tempfile.TemporaryDirectory() as tmp:
            cidfile = Path(tmp) / "test.cid"

            def wait(label, process, ready):
                self.assertFalse(ready())
                cidfile.write_text("a" * 10)
                self.assertFalse(ready())
                cidfile.write_text("c" * 64)
                self.assertFalse(ready())
                self.assertFalse(ready())
                self.assertFalse(ready())
                self.assertTrue(ready())

            with (
                patch.object(pg.preview, "wait_for", wait),
                patch.object(pg, "docker", side_effect=[
                    subprocess.TimeoutExpired("docker", 5),
                    Mock(returncode=1), Mock(returncode=0, stdout=b"127.0.0.1:55003\n")]) as cli,
                patch.object(pg, "matches_database", side_effect=[False, True]) as matches,
            ):
                self.assertEqual(pg.wait_for_database(Mock(), {}, cidfile, "role", "pass", "tag"), 55003)
                self.assertEqual(cli.call_count, 3)
                matches.assert_called_with(55003, "role", "pass", "tag")

    def test_only_bind_errors_retry_and_never_replay_checks(self):
        for exits, expected in (([b"bind: address already in use", None], "check failed"),
                                ([b"port is already allocated"] * 2, "either attempt"),
                                ([b"other error"], "exit 125")):
            with self.subTest(expected=expected), tempfile.TemporaryDirectory() as tmp:
                starts, closes, checks = [], [], []

                @contextmanager
                def service(cmd, cwd, env, *, stderr):
                    self.assertEqual(len(starts), len(closes))
                    failure = exits[len(starts)]
                    starts.append(cmd[cmd.index("--cidfile") + 1])
                    if failure:
                        stderr.write(failure + b" private-info")
                    try:
                        yield Mock(poll=Mock(return_value=125 if failure else None))
                    finally:
                        closes.append(True)

                with (
                    patch.object(Path, "is_socket", return_value=True),
                    patch.object(pg, "CLI", Mock(is_file=Mock(return_value=True))),
                    patch.object(pg, "docker", return_value=Mock(returncode=0)),
                    patch.object(pg.preview, "service", service),
                    patch.object(pg, "wait_for_database", side_effect=[
                        pg.preview.PreviewError("stopped") if fail else 55004 for fail in exits]),
                    redirect_stdout(io.StringIO()) as console,
                    self.assertRaisesRegex(pg.preview.PreviewError, expected) as error,
                ):
                    with pg.fresh_docker_postgres(Path(tmp), {}):
                        checks.append(True)
                        raise pg.preview.PreviewError("check failed")
                self.assertEqual(len(set(starts)), len(exits))
                self.assertEqual(len(closes), len(exits))
                self.assertEqual(len(checks), exits.count(None))
                self.assertNotIn("private-info", console.getvalue() + str(error.exception))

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
