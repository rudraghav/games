"""Offline safeguards. No servers, databases or browser launches."""
import io
import os
import sys
import tempfile
import unittest
from contextlib import nullcontext, redirect_stdout
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import remaining_games as qa


class RemainingTests(unittest.TestCase):
    def setUp(self):
        self.work = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.console = self.enterContext(redirect_stdout(io.StringIO()))
        self.enterContext(patch.object(qa, "progress", io.StringIO()))

    def test_environment_is_local_only_and_exact_complement(self):
        with patch.dict(os.environ, {"GAMES_TEST_URL": "remote", "DATABASE_URL": "remote",
                                     "APP_SECRET": "remote", "VERCEL_OIDC_TOKEN": "remote"}):
            env = qa.browser_env(self.work, 9999)
        self.assertNotIn("remote", env.values())
        self.assertEqual(env["LOCAL_GAME_TEST_PORT"], "9999")
        self.assertEqual(env["LOCAL_GAME_EXCLUDE"].split(","), qa.SPECS)
        self.assertEqual(len(qa.SPECS), 7)

    def test_refuse_accidental_partial_run(self):
        with patch.object(qa.subprocess, "run", return_value=Mock(returncode=0, stdout=b"Total: 3 tests")):
            with self.assertRaisesRegex(qa.Error, "selection changed"):
                qa.discover([], self.work, {})

    def test_sanitized_progress_and_failed_count(self):
        secret = b"  1) [desktop] \xe2\x80\xba tests/browser/party.spec.ts:7:2 secret\n  1 failed\n  371 passed (3m)\n"
        self.assertFalse(qa.report("desktop", secret, 1))
        self.assertNotIn("secret", qa.progress.getvalue() + self.console.getvalue())
        self.assertIn("party.spec.ts:7", qa.progress.getvalue())
        self.assertFalse(qa.report("phone", b"  370 passed (2m)", 0))
        self.assertTrue(qa.report("phone", b"  2 skipped\n  370 passed (2m)", 0))

    def test_original_next_types_are_never_rewritten(self):
        source = self.work / "web"
        copy = self.work / "copy"
        for path in (source, copy, source / "src"):
            path.mkdir()
        for name in ("package.json", "tsconfig.json", "next.config.ts", "postcss.config.mjs", "next-env.d.ts"):
            (source / name).write_text("original")
        with patch.object(qa.preview, "WEB", source):
            qa.prepare_web(copy)
        (copy / "next-env.d.ts").write_text("changed")
        self.assertEqual((source / "next-env.d.ts").read_text(), "original")

    def test_startup_order_and_cleanup_on_browser_failure(self):
        web = self.work / "source"
        with (
            patch.object(qa.preview, "WEB", web),
            patch.object(qa, "prepare_web") as prepare,
            patch.object(qa.preview, "local_port", side_effect=[nullcontext((None, 8891)), nullcontext((None, 8892))]),
            patch.object(qa.preview, "run_step") as step, patch.object(qa.preview, "wait_for"),
            patch.object(qa.preview, "service", side_effect=[nullcontext(Mock()), nullcontext(Mock())]) as service,
            patch.object(qa, "run_project", side_effect=[False, True]) as run,
            self.assertRaisesRegex(qa.Error, "checks failed"),
        ):
            qa.serve(self.work, self.work, [], Mock(), "ephemeral")
        self.assertFalse(prepare.call_args.args[0].exists())
        self.assertEqual([c.args[0] for c in step.call_args_list], ["Migrations", "Schema check"])
        api, web_call = service.call_args_list
        self.assertEqual(api.args[2]["DATABASE_URL"], "ephemeral")
        self.assertNotIn("DATABASE_URL", web_call.args[2])
        self.assertEqual(web_call.args[2]["NODE_ENV"], "development")
        self.assertEqual(web_call.args[2]["BACKEND_INTERNAL_URL"], "http://127.0.0.1:8891")
        self.assertEqual([c.args[0] for c in run.call_args_list], ["desktop", "phone"])
        self.assertNotIn("GAMES_TEST_URL", run.call_args.args[3])
        self.assertEqual(run.call_args.args[3]["DATABASE_URL"], "ephemeral")


if __name__ == "__main__":
    unittest.main()
