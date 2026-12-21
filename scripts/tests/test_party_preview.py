"""Local launcher safeguards, without binding a port or creating a database."""

import os
import signal
import subprocess
import sys
import tempfile
import unittest
from contextlib import contextmanager, nullcontext
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import party_preview as preview


class PartyPreviewTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.work = Path(tmp.name)
        self.web = self.work / "app"
        self.build = self.web / ".next"
        (self.web / "node_modules/next").mkdir(parents=True)
        (self.web / "public").mkdir()
        (self.web / "assets").mkdir()
        (self.build / "server/app/party/[id]").mkdir(parents=True)
        (self.build / "server/app/party/[id]/page.js").touch()
        (self.build / "BUILD_ID").touch()
        (self.build / "static/chunks").mkdir(parents=True)
        self.chunk = self.build / "static/chunks/app.js"
        self.chunk.write_text("NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")
        self.pg = self.work / "postgres-bin"
        self.pg.mkdir()
        (self.pg / "initdb").touch()
        self.enterContext(mock.patch.multiple(preview, WEB=self.web, PG=self.pg))
        self.enterContext(mock.patch.object(preview.shutil, "which", return_value="node"))
        self.enterContext(mock.patch.object(preview.os, "getuid", return_value=551))
        self.enterContext(mock.patch.dict(os.environ, {"VERCEL": ""}))
        self.enterContext(mock.patch("builtins.print"))

    def test_preflight_fails_closed_for_an_unknown_or_hosted_build(self):
        preview.preflight()
        for contents in (
            "no unbound settings",
            "https://example.supabase.co",
            "sb_publishable_example1234",
        ):
            self.chunk.write_text(contents)
            with self.assertRaises(preview.PreviewError):
                preview.preflight()

    def test_preparation_does_not_copy_local_dotenv_or_mutate_an_active_build(self):
        (self.web / ".env.local").write_text("unrelated")
        (self.build / "cache").mkdir()
        (self.build / "cache/build.pack").touch()
        target = preview.prepare_web(self.work)
        self.assertTrue((target / "assets").samefile(self.web / "assets"))
        self.assertFalse((target / ".env.local").exists())
        self.assertFalse((target / ".next/cache").exists())
        (target / ".next/BUILD_ID").write_text("copy")
        self.assertEqual((self.build / "BUILD_ID").read_text(), "")

    def test_check_is_offline_and_never_inherits_secrets(self):
        ambient = {
            "DATABASE_URL": "hosted",
            "APP_SECRET": "original",
            "NODE_OPTIONS": "unrelated",
            "SUPABASE_URL": "hosted",
            "MIGRATION_DATABASE_URL": "hosted",
            "PGHOSTADDR": "remote",
        }
        with (
            mock.patch.dict(os.environ, ambient),
            mock.patch.object(preview, "run_step") as step,
            mock.patch.object(preview, "fresh_postgres") as database,
            mock.patch.object(preview, "service") as service,
        ):
            preview.launch(self.work, True, False)
        database.assert_not_called()
        service.assert_not_called()
        migration, node = [call.args for call in step.call_args_list]
        self.assertEqual(migration[1][-3:], ["upgrade", "head", "--sql"])
        self.assertEqual(node[1][-1], "--check")
        for _, _, cwd, env in [migration, node]:
            self.assertEqual(cwd.parent, self.work)
            self.assertFalse(set(env.values()) & set(ambient.values()))
        self.assertFalse({"DATABASE_URL", "APP_SECRET"} & node[3].keys())
        self.assertEqual(migration[3]["PARTY_VOICE_ENABLED"], "false")
        self.assertEqual(migration[3]["LOUNGE_ACCESS"], "everyone")

    def test_startup_runs_upgrade_and_drift_check_before_starting_services(self):
        with (
            mock.patch.object(preview, "run_step") as step,
            mock.patch.object(preview, "fresh_postgres", return_value=nullcontext((None, "fresh"))),
            mock.patch.object(preview, "local_port", side_effect=OSError("blocked")),
            mock.patch.object(preview, "service") as service,
            self.assertRaises(OSError),
        ):
            preview.launch(self.work, False, False)
        service.assert_not_called()
        upgrade, drift = [call.args for call in step.call_args_list]
        self.assertEqual(upgrade[1][-2:], ["upgrade", "head"])
        self.assertEqual(drift[1][-1], "check")
        self.assertEqual(upgrade[3]["DATABASE_URL"], "fresh")

    def test_startup_failure_does_not_echo_credentials(self):
        error = subprocess.CalledProcessError(1, ["may-contain-private-info"])
        with (
            mock.patch.object(preview.subprocess, "run", side_effect=error),
            self.assertRaises(preview.PreviewError) as caught,
        ):
            preview.run_step("Migration", ["placeholder"], self.work, {})
        self.assertNotIn("private-info", str(caught.exception))

    def test_initdb_diagnostics_distinguish_ipc_disk_and_access_without_raw_output(self):
        for detail, hint in (
            (b"No space left on device\nDETAIL: Failed system call was shmget(key=0, size=56, 03600).",
             "System V shared memory"),
            (b"could not create semaphores: No space left on device", "System V semaphores"),
            (b"shmget(123): Operation not permitted", "denied access"),
            (b"could not write file: No space left on device", "free space"),
            (b"dyld[123]: Library not loaded", "library"),
            (b"something else", "initdb command failed"),
        ):
            cmd = [self.pg / "initdb", "--pwfile=private-info"]
            error = subprocess.CalledProcessError(1, cmd, stderr=detail + b" private-info")
            with (
                self.subTest(hint=hint),
                mock.patch.object(preview.subprocess, "run", side_effect=error) as started,
                self.assertRaises(preview.PreviewError) as caught,
            ):
                preview.run_step("PostgreSQL setup", cmd, self.work, {})
            self.assertEqual(started.call_args.kwargs["stderr"], subprocess.PIPE)
            self.assertIn(hint, str(caught.exception))
            self.assertNotIn("private-info", str(caught.exception))

    def test_test_hooks_share_the_verified_server_and_unwind_on_browser_failure(self):
        events = []
        server = mock.Mock()
        server.poll.return_value = None

        @contextmanager
        def postgres(work, env):
            events.append("start")
            try:
                yield server, "only-this-db"
            finally:
                events.append("stop")

        @contextmanager
        def service(cmd, cwd, env, **kwargs):
            is_api = cmd[0] == preview.PYTHON
            if is_api:
                self.assertEqual(env["DATABASE_URL"], "only-this-db")
            else:
                self.assertNotIn("DATABASE_URL", env)
                self.assertIn("--browser-tests", cmd)
                self.assertEqual(kwargs["output"], subprocess.PIPE)
            try:
                yield server
            finally:
                events.append("api exit" if is_api else "web exit")

        def browser(node):
            self.assertIs(node, server)
            events.append("browser")
            raise preview.PreviewError("test failed")

        with (
            mock.patch.object(preview, "fresh_postgres", postgres),
            mock.patch.object(preview, "service", service),
            mock.patch.object(preview, "local_port", return_value=nullcontext((mock.Mock(), 12345))),
            mock.patch.object(preview, "run_step") as step,
            mock.patch.object(preview, "wait_for"),
            self.assertRaisesRegex(preview.PreviewError, "test failed"),
        ):
            preview.launch(self.work, False, True, prepare_tests=events.append, run_tests=browser)
        self.assertEqual([c.args[3]["DATABASE_URL"] for c in step.call_args_list], ["only-this-db"] * 2)
        self.assertEqual(events, ["start", "only-this-db", "browser", "web exit", "api exit", "stop"])

    def test_failure_before_build_stops_database_and_skips_browser_start(self):
        with (
            mock.patch.object(preview, "fresh_postgres", return_value=nullcontext((None, "fresh"))) as cluster,
            mock.patch.object(preview, "prepare_web") as web,
            mock.patch.object(preview, "service") as service,
            self.assertRaisesRegex(preview.PreviewError, "policy failed"),
        ):
            preview.launch(self.work, False, True,
                           prepare_tests=mock.Mock(side_effect=preview.PreviewError("policy failed")))
        cluster.assert_called_once()
        web.assert_not_called()
        service.assert_not_called()

    def test_interrupt_stops_web_then_api_then_disposes_only_the_fresh_cluster(self):
        closed = []
        paths = []
        process = mock.Mock()
        process.poll.return_value = None

        @contextmanager
        def postgres(work, _):
            paths.append(work)
            try:
                yield process, "fresh"
            finally:
                closed.append("postgres")

        @contextmanager
        def start(cmd, cwd, env, **_):
            api = cmd[0] == preview.PYTHON
            if api:
                self.assertEqual(env["DATABASE_URL"], "fresh")
            else:
                self.assertNotIn("DATABASE_URL", env)
                self.assertEqual(env["BACKEND_INTERNAL_URL"], "http://127.0.0.1:12345")
            try:
                yield process
            finally:
                closed.append("api" if api else "web")

        with (
            mock.patch.object(sys, "argv", ["party_preview.py"]),
            mock.patch.object(preview, "fresh_postgres", postgres),
            mock.patch.object(preview, "run_step"),
            mock.patch.object(preview, "local_port", return_value=nullcontext((mock.Mock(), 12345))),
            mock.patch.object(preview, "wait_for"),
            mock.patch.object(preview, "service", start),
            mock.patch.object(preview.time, "sleep", side_effect=KeyboardInterrupt),
        ):
            preview.main()
        self.assertEqual(closed, ["web", "api", "postgres"])
        self.assertFalse(paths[0].exists())
        self.assertTrue(self.chunk.exists())

    def test_interrupt_closes_owned_child_and_waits(self):
        with (
            mock.patch.object(preview.subprocess, "Popen") as popen,
            self.assertRaises(KeyboardInterrupt),
        ):
            popen.return_value.poll.return_value = None
            with preview.service(["placeholder"], self.work, {}):
                raise KeyboardInterrupt
        self.assertTrue(popen.call_args.kwargs["start_new_session"])
        self.assertEqual(popen.call_args.kwargs["stderr"], subprocess.DEVNULL)
        popen.return_value.send_signal.assert_called_once_with(signal.SIGINT)
        popen.return_value.wait.assert_called_once_with(timeout=15)


if __name__ == "__main__":
    unittest.main()
