"""Offline release tests. Do not start any databases or send any provider requests."""
import io
import json
import sys
import tempfile
import unittest
from contextlib import nullcontext, redirect_stdout
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ship_motion as ship

SHA = "c" * 40
BUILD = "dpl_testOnly"


class ReleaseChecks(unittest.TestCase):
    def setUp(self):
        self.work = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.enterContext(redirect_stdout(io.StringIO()))
        self.enterContext(patch.object(ship, "ATTEMPT", self.work / "attempt"))
        self.enterContext(patch.object(ship, "PUSH", self.work / "push"))
        self.enterContext(patch.object(ship, "candidate", return_value=SHA))
        self.enterContext(patch.object(ship, "local_inputs", return_value="test-only"))

    def test_policy_failure_or_existing_attempt_prevents_provider_access(self):
        with (
            patch.object(ship.subprocess, "run", return_value=Mock(returncode=1)) as local,
            patch.object(ship, "publish") as publish,
            patch.object(ship.previous, "prepare_vercel") as prepare,
        ):
            with self.assertRaisesRegex(ship.Stop, "Local role check failed"):
                ship.execute(True)
            self.assertEqual(local.call_args.args[0][-2:], ["scripts/verify.py", "party-rls"])
            ship.ATTEMPT.touch()
            with self.assertRaisesRegex(ship.Stop, "already requested"):
                ship.execute(True)
            local.assert_called_once()
            publish.assert_not_called()
            prepare.assert_not_called()

    def test_offline_does_not_start_services(self):
        with (
            patch.object(ship.previous, "prepare_vercel"), patch.object(ship, "checkout"),
            patch.object(ship, "policy_gate") as gate, patch.object(ship, "publish") as publish,
        ):
            ship.execute(False)
            gate.assert_not_called()
            publish.assert_not_called()

    def test_checks_both_directions_and_both_source_fields(self):
        data = {"meta": {"githubCommitSha": SHA, "releaseSourceSha": SHA, "releaseBranch": "main"},
                "readyState": "READY", "regions": ["bom1"]}
        with (
            patch.object(ship.lounge, "deployment", return_value=data),
            patch.object(ship.lounge, "alias", return_value=BUILD) as alias,
            patch.object(ship.voice, "domains", return_value=True) as domains,
        ):
            self.assertEqual(ship.verify_binding(None, BUILD, SHA), data)
            for key in ["githubCommitSha", "releaseSourceSha", "releaseBranch"]:
                with patch.dict(data["meta"], {key: "wrong"}), self.assertRaises(ship.Stop):
                    ship.verify_binding(None, BUILD, SHA)
            with patch.dict(data, {"regions": ["other"]}), self.assertRaises(ship.Stop):
                ship.verify_binding(None, BUILD, SHA)
            domains.return_value = False
            with self.assertRaises(ship.Stop):
                ship.verify_binding(None, BUILD, SHA)
            domains.return_value = True
            alias.return_value = "dpl_unrelated"
            with self.assertRaises(ship.Stop):
                ship.verify_binding(None, BUILD, SHA)

    def test_missing_voice_or_pending_configuration_blocks_push(self):
        entries = {key: (key, 100, kind) for key, kind in ship.voice.TYPES.items()}
        with (
            patch.object(ship, "verify_binding", return_value={"createdAt": 101}),
            patch.object(ship.voice, "assignment", return_value={}),
            patch.object(ship.voice, "settings", return_value=entries),
        ):
            self.assertEqual(ship.baseline(None), entries)
            with patch.dict(entries, {"changed": ("new", 102, "plain")}), self.assertRaises(ship.Stop):
                ship.baseline(None)
            del entries[ship.voice.SRI]
            with self.assertRaises(ship.Stop):
                ship.baseline(None)

    def test_unexpected_db_or_changed_production_stops_before_writes(self):
        with (
            patch.object(ship.lounge, "production_client", return_value=nullcontext(None)),
            patch.object(ship.previous, "github"), patch.object(ship.previous, "require_remote"),
            patch.object(ship.lounge, "helper", return_value={"alembicHead": "wrong"}) as owner,
            patch.object(ship, "baseline", side_effect=[{}, {}, {"changed": True}]),
            patch.object(ship, "save_local"), patch.object(ship, "prepare_upload"),
            patch.object(ship, "pushed") as push, patch.object(ship, "deploy_once") as deploy,
        ):
            with self.assertRaisesRegex(ship.Stop, "recipient policy"):
                ship.publish(self.work, {}, SHA, "test")
            owner.return_value = {"alembicHead": ship.REVISION, "permanentGoogleAccount": True}
            with self.assertRaisesRegex(ship.Stop, "Release inputs changed"):
                ship.publish(self.work, {}, SHA, "test")
            push.assert_not_called()
            deploy.assert_not_called()

    def test_push_is_fast_forward_only(self):
        remote = Mock()
        with (patch.object(ship.previous, "require_remote") as head, patch.object(ship, "clean"),
              patch.object(ship.release, "write_json") as write,
              patch.object(ship, "git", return_value=SHA)):
            ship.pushed(self.work, remote, SHA)
        write.assert_called_once_with(ship.HOME, ship.PUSH, {"base": ship.BASE, "sha": SHA}, replace=False)
        self.assertEqual([c.args[1] for c in head.call_args_list], [ship.BASE, SHA])
        self.assertEqual([c.args for c in remote.call_args_list if c.args[0] == "push"], [
            ("push", "--dry-run", "origin", SHA + ":refs/heads/main"),
            ("push", "origin", SHA + ":refs/heads/main"),
        ])

    def test_only_resume_a_recorded_push_of_the_same_sha(self):
        remote = Mock(return_value=SHA + "\trefs/heads/main")
        with self.assertRaisesRegex(ship.Stop, "GitHub main changed"):
            ship.already_pushed(remote, SHA)
        ship.PUSH.write_text(json.dumps({"base": ship.BASE, "sha": SHA}))
        with self.assertRaisesRegex(ship.Stop, "Previous push"):
            ship.already_pushed(remote, "d" * 40)
        with patch.object(ship, "git", return_value=SHA):
            ship.pushed(self.work, remote, SHA)
        self.assertFalse(any(c.args[0] == "push" for c in remote.call_args_list))

    def test_an_ambiguous_deployment_cannot_be_submitted_twice(self):
        def reserve(root, path, value, replace):
            self.assertFalse(replace)
            path.write_text(json.dumps(value))

        with (
            patch.object(ship.release, "owner_email", return_value="test@example.invalid"),
            patch.object(ship.release, "write_json", side_effect=reserve),
            patch.object(ship, "run", return_value=json.dumps({"applicationCommit": SHA})),
            patch.object(ship, "save_local"),
            patch.object(ship, "cli", side_effect=TimeoutError) as cli,
        ):
            with self.assertRaises(TimeoutError):
                ship.deploy_once(self.work, {}, "prefix", SHA)
            with self.assertRaisesRegex(ship.Stop, "already requested"):
                ship.deploy_once(self.work, {}, "prefix", SHA)
            cli.assert_called_once_with(self.work, {}, SHA, dry=False)

    def test_only_preflight_is_dry_and_real_build_has_pinned_metadata(self):
        with patch.object(ship, "run", return_value="{}") as invoke:
            for dry in (True, False):
                ship.cli(self.work, {}, SHA, dry=dry)
                cmd = invoke.call_args.args
                self.assertEqual("--dry" in cmd, dry)
                self.assertEqual("--archive=tgz" in cmd, not dry)
                for item in ("--prod", "releaseSourceSha=" + SHA, "githubCommitSha=" + SHA,
                             "releaseBranch=main", "rudraghavs-projects"):
                    self.assertIn(item, cmd)


if __name__ == "__main__":
    unittest.main()
