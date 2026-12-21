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
import check_policy as policy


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

    def test_role_replay_uses_only_a_fresh_local_cluster(self):
        with (
            patch.dict(os.environ, {"DATABASE_URL": "remote", "APP_SECRET": "remote", "PGHOST": "remote"}),
            patch.object(policy.qa, "SOCKET") as socket,
            patch.object(policy.qa, "fresh_docker_postgres", return_value=nullcontext((None, "ephemeral"))) as start,
            patch.object(policy.qa, "check") as check,
        ):
            socket.is_socket.return_value = True
            policy.run(self.work)
        self.assertNotIn("remote", start.call_args.args[1].values())
        _, args, env, _ = check.call_args.args
        self.assertNotIn("remote", env.values())
        self.assertEqual(env["DATABASE_URL"], "ephemeral")
        self.assertEqual(args[2:4], ["scripts/isolated_backend.py", "tests/test_party_change_rls.py"])

    def test_sanitized_progress_and_failed_count(self):
        secret = b"  1) [desktop] \xe2\x80\xba tests/browser/party.spec.ts:7:2 secret\n  1 failed\n  371 passed (3m)\n"
        self.assertFalse(qa.report("desktop", secret, 1))
        self.assertNotIn("secret", qa.progress.getvalue() + self.console.getvalue())
        self.assertIn("party.spec.ts:7", qa.progress.getvalue())
        self.assertFalse(qa.report("phone", b"  370 passed (2m)", 0))
        self.assertTrue(qa.report("phone", b"  2 skipped\n  370 passed (2m)", 0))

    def test_repair_requires_every_case_to_pass(self):
        for project, count in (("desktop", 15), ("phone", 53)):
            ok = f"  {count} passed (2m)\n".encode()
            self.assertTrue(qa.report(project, ok, 0, True))
            self.assertFalse(qa.report(project, ok, 1, True))
            self.assertFalse(qa.report(project, f"{count - 1} passed\n1 skipped".encode(), 0, True))
            for kind in ("did not run", "failed", "flaky", "interrupted", "skipped"):
                self.assertFalse(qa.report(project, ok + f"1 {kind}".encode(), 0, True))

    def test_repair_preserves_the_original_receipt(self):
        logs = self.work / ".git/codex-workflow"
        logs.mkdir(parents=True)
        original = logs / "remaining-games.log"
        original.write_text("full run")
        with patch.object(qa, "ROOT", self.work), qa.open_log(original.name) as full:
            qa.fcntl.flock(full, qa.fcntl.LOCK_EX | qa.fcntl.LOCK_NB)
            with qa.open_log("party-repairs.log") as repair:
                repair.truncate(0)
                repair.write("focused")
            with qa.open_log(original.name) as duplicate, self.assertRaises(BlockingIOError):
                qa.fcntl.flock(duplicate, qa.fcntl.LOCK_EX | qa.fcntl.LOCK_NB)
        self.assertEqual(original.read_text(), "full run")
        self.assertEqual((logs / "party-repairs.log").read_text(), "focused")

    def test_repair_rejects_duplicate_width_even_with_right_total(self):
        rows = [f"  [desktop] › party-{party}.spec.ts:17:3 › example at {width}px"
                for party in qa.PARTIES for width in qa.WIDTHS]
        rows[-1] = rows[0]
        response = Mock(returncode=0, stdout="\n".join(rows).encode())
        with patch.object(qa.subprocess, "run", return_value=response):
            with self.assertRaisesRegex(qa.Error, "desktop repair selection changed"):
                qa.discover_repairs([], self.work, {})

    def test_preview_preflight_does_not_print_html_or_errors(self):
        for code, html in ((1, b""), (0, b"secret"), (0, b"<!doctype html>" + b"x" * 4_000_000)):
            response = Mock(returncode=code, stdout=html, stderr=b"secret")
            with patch.object(qa.subprocess, "run", return_value=response):
                with self.assertRaisesRegex(qa.Error, "circles preview"):
                    qa.verify_previews(self.work, {})
        self.assertNotIn("secret", qa.progress.getvalue() + self.console.getvalue())

    def test_tutorial_diagnostics_keep_public_ids_only(self):
        output = """
  1) [phone] › tests/browser/tutorial-depth.spec.ts:91:3 › mobile tutorial decisions in uno-no-mercy ──
    TimeoutError: locator.click: secret
       78 | await expect(example).toBeVisible()
        at runTutorial (/private/example/tests/browser/tutorial-depth-run.ts:77:11)
  2) [phone] › tutorial-depth.spec.ts:91:3 › mobile tutorial decisions in secret-id ──
  3) [phone] › party-tables.spec.ts:23:3 › secret at 390px ──
  3 failed
  50 passed (12m)"""
        self.assertFalse(qa.report("phone", output.encode(), 1, True))
        logged = qa.progress.getvalue()
        for item in ("uno-no-mercy", "tutorial-depth-run.ts:77:11", "390px", "locator.click", "TimeoutError"):
            self.assertIn(item, logged)
        for item in ("secret", "private", "mobile tutorial decisions", "toBeVisible"):
            self.assertNotIn(item, logged + self.console.getvalue())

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
