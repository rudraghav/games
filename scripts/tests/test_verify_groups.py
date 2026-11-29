"""Every backend test file belongs to a verify group, so none silently stops running."""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class VerifyGroupsTest(unittest.TestCase):
    def test_every_backend_test_file_is_in_a_group(self) -> None:
        listed = (ROOT / "scripts/verify.py").read_text()
        orphans = sorted(
            path.name
            for path in (ROOT / "backend/tests").glob("test_*.py")
            if path.name not in listed
        )
        self.assertEqual(orphans, [], "Add these to a group in scripts/verify.py")


if __name__ == "__main__":
    unittest.main()
