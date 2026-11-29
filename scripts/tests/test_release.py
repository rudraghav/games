"""Release helper: arguments, runtime file set, the next-env guard and private records. No network."""
from __future__ import annotations

import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "release"))
import release  # noqa: E402

OWNER = "owner@example.invalid"


def git(root: Path, *args: str) -> None:
    subprocess.run(["git", "-c", "user.name=Owner", "-c", f"user.email={OWNER}", *args],
                   cwd=root, check=True, capture_output=True)


class ReleaseRepo(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory(prefix="games-release-")
        self.root = Path(self.temp.name)
        files = {
            ".gitignore": ".vercel\n.env.*\nignored-build/\n",
            "package.json": "{}", "pnpm-lock.yaml": "", "vercel.json": "{}", "README.md": "",
            "apps/web/next-env.d.ts": "// committed\n",
            "apps/web/src/app/page.tsx": "page", "apps/web/src/games/README.md": "doc",
            "apps/web/src/tests/page.test.tsx": "t", "apps/web/src/games/Table.stories.tsx": "s",
            "apps/web/src/stories/generated/rooms.ts": "s",
            "backend/app/main.py": "app", "backend/tests/test_x.py": "t",
            "backend/alembic/versions/1.py": "m", "backend/pyproject.toml": "",
            "packages/ui/src/index.ts": "ui", "packages/api-client/src/index.ts": "api",
            "scripts/verify.py": "tooling", "docs/PRD.md": "doc", "tests/browser/a.spec.ts": "t",
        }
        for name, content in files.items():
            (self.root / name).parent.mkdir(parents=True, exist_ok=True)
            (self.root / name).write_text(content)
        git(self.root, "init", "-q", "-b", "main")
        git(self.root, "add", ".")
        git(self.root, "commit", "-q", "-m", "release")
        git(self.root, "update-ref", "refs/remotes/origin/main", "HEAD")

    def tearDown(self) -> None:
        self.temp.cleanup()

    def run_cli(self, *argv: str) -> tuple[int, str]:
        output = io.StringIO()
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
            code = release.main(list(argv), root=self.root)
        return code, output.getvalue()


class ArgumentTests(unittest.TestCase):
    def parse(self, *argv: str):
        with contextlib.redirect_stderr(io.StringIO()):
            return release.build_parser().parse_args(list(argv))

    def test_phase_steps_need_a_phase_and_a_prefix(self) -> None:
        args = self.parse("runtime", "--prefix", "batch4", "--phase", "before")
        self.assertEqual((args.command, args.prefix, args.phase, args.replace), ("runtime", "batch4", "before", False))
        for argv in (("runtime", "--prefix", "batch4"), ("owner", "--phase", "after"),
                     ("owner", "--prefix", "batch4", "--phase", "during")):
            with self.assertRaises(SystemExit):
                self.parse(*argv)

    def test_other_steps_take_no_phase(self) -> None:
        for command in ("start", "inspect", "logs", "qa"):
            self.assertEqual(self.parse(command, "--prefix", "b-4").command, command)
            with self.assertRaises(SystemExit):
                self.parse(command, "--prefix", "b-4", "--phase", "before")

    def test_prefix_cannot_leave_the_release_folder(self) -> None:
        for bad in ("Batch4", "../x", "a/b", "-x", "", "a" * 49, "batch 4"):
            with self.assertRaises(SystemExit):
                self.parse("logs", "--prefix", bad)

    def test_unknown_step_is_refused(self) -> None:
        with self.assertRaises(SystemExit):
            self.parse("deploy", "--prefix", "batch4")


class RuntimeTests(ReleaseRepo):
    def test_file_set_is_the_deployed_runtime_only(self) -> None:
        (self.root / "apps/web/src/games/new-table.tsx").write_text("untracked, not ignored")
        (self.root / "ignored-build").mkdir()
        (self.root / "ignored-build/apps-web.js").write_text("ignored")
        self.assertEqual(release.runtime_files(self.root), [
            "apps/web/next-env.d.ts", "apps/web/src/app/page.tsx", "apps/web/src/games/new-table.tsx",
            "backend/app/main.py", "backend/pyproject.toml", "package.json",
            "packages/api-client/src/index.ts", "packages/ui/src/index.ts", "pnpm-lock.yaml", "vercel.json",
        ])

    def test_before_refuses_a_rewritten_next_env_and_writes_nothing(self) -> None:
        (self.root / "apps/web/next-env.d.ts").write_text("// rewritten by next dev\n")
        code, output = self.run_cli("runtime", "--prefix", "batch4", "--phase", "before")
        self.assertEqual(code, 1)
        self.assertIn("next-env.d.ts differs from HEAD", output)
        self.assertFalse((self.root / ".vercel/batch4-runtime-before.json").exists())
        git(self.root, "restore", "apps/web/next-env.d.ts")
        self.assertEqual(self.run_cli("runtime", "--prefix", "batch4", "--phase", "before")[0], 0)

    def test_after_matches_or_names_the_changed_files(self) -> None:
        self.assertEqual(self.run_cli("runtime", "--prefix", "batch4", "--phase", "before")[0], 0)
        record = self.root / ".vercel/batch4-runtime-before.json"
        self.assertEqual(record.stat().st_mode & 0o777, 0o600)
        self.assertEqual(len(json.loads(record.read_text())["files"]), 9)
        self.assertEqual(self.run_cli("runtime", "--prefix", "batch4", "--phase", "after")[0], 0)
        (self.root / "apps/web/next-env.d.ts").write_text("// rewritten by next dev\n")
        code, output = self.run_cli("runtime", "--prefix", "batch4", "--phase", "after")
        self.assertEqual(code, 1)
        self.assertIn('"changed": ["apps/web/next-env.d.ts"]', output)

    def test_before_is_not_overwritten_without_replace(self) -> None:
        self.assertEqual(self.run_cli("runtime", "--prefix", "batch4", "--phase", "before")[0], 0)
        code, output = self.run_cli("runtime", "--prefix", "batch4", "--phase", "before")
        self.assertEqual(code, 1)
        self.assertIn("pass --replace", output)
        self.assertEqual(self.run_cli("runtime", "--prefix", "batch4", "--phase", "before", "--replace")[0], 0)


class RecordTests(ReleaseRepo):
    def test_records_are_refused_outside_an_ignored_folder(self) -> None:
        (self.root / ".gitignore").write_text("")
        with self.assertRaises(release.ReleaseError):
            release.write_private(self.root, self.root / ".vercel/batch4-x.json", "{}")
        with self.assertRaises(release.ReleaseError):
            release.write_private(self.root, self.root / "batch4-x.json", "{}")

    def test_owner_email_comes_from_the_environment_or_an_owner_only_file(self) -> None:
        with mock.patch.dict(os.environ, {release.OWNER_ENV: ""}):
            with self.assertRaises(release.ReleaseError):
                release.owner_email(self.root)
            path = self.root / release.OWNER_FILE
            path.write_text(f"{release.OWNER_ENV}=Owner@Example.invalid\n")
            path.chmod(0o644)
            with self.assertRaises(release.ReleaseError):
                release.owner_email(self.root)
            path.chmod(0o600)
            self.assertEqual(release.owner_email(self.root), OWNER)
        with mock.patch.dict(os.environ, {release.OWNER_ENV: "other@example.invalid"}):
            self.assertEqual(release.owner_email(self.root), "other@example.invalid")

    def test_start_records_the_pushed_owner_commit_once(self) -> None:
        with mock.patch.dict(os.environ, {release.OWNER_ENV: OWNER}):
            code, output = self.run_cli("start", "--prefix", "batch4")
            self.assertEqual(code, 0, output)
            sha = (self.root / ".vercel/batch4-application-sha").read_text().strip()
            self.assertEqual(len(sha), 40)
            self.assertEqual((self.root / ".vercel/batch4-release-start").stat().st_mode & 0o777, 0o600)
            self.assertEqual(self.run_cli("start", "--prefix", "batch4")[0], 1)
        with mock.patch.dict(os.environ, {release.OWNER_ENV: "someone-else@example.invalid"}):
            code, output = self.run_cli("start", "--prefix", "batch5")
            self.assertEqual(code, 1)
            self.assertIn("not the owner identity", output)
            self.assertNotIn("someone-else", output)

    def test_start_refuses_unpushed_or_uncommitted_work(self) -> None:
        with mock.patch.dict(os.environ, {release.OWNER_ENV: OWNER}):
            (self.root / "package.json").write_text('{"changed": true}')
            self.assertIn("differ from HEAD", self.run_cli("start", "--prefix", "batch4")[1])
            git(self.root, "commit", "-q", "-am", "unpushed")
            self.assertIn("push the release commit", self.run_cli("start", "--prefix", "batch4")[1])

    def test_unexpected_errors_are_summarised_without_detail(self) -> None:
        private = self.root / ".vercel/batch4-deployment-current-private.json"
        release.write_private(self.root, private, "{not json, secret-token-value")
        (self.root / ".vercel/batch4-release-start").write_text("2026-11-29T10:59:12Z\n")
        code, output = self.run_cli("logs", "--prefix", "batch4")
        self.assertEqual(code, 1)
        self.assertIn("JSONDecodeError", output)
        self.assertNotIn("secret-token-value", output)


if __name__ == "__main__":
    unittest.main()
