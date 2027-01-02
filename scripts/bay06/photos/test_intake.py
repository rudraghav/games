import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

if __package__:
    from . import fit, intake
else:
    import fit
    import intake


class WalkaroundTests(unittest.TestCase):
    def test_local_input_and_changed_files(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            folder = root / "10000001"
            folder.mkdir()
            for i in range(12):
                (folder / f"{i:02}.jpg").write_bytes(bytes([i]))
            car = {
                "id": "wagon",
                "name": "2111",
                "make": "Lada",
                "edition": "Standard",
                "year": 2000,
            }
            job = {
                "id": "wagon",
                "capture": 10000001,
                "local": {
                    "brand": "Lada",
                    "model": "2111",
                    "source": "test",
                    "license": "synthetic",
                },
                "evidence": "fixture",
                "reviewedBody": ["2111", "Standard", 2000],
            }
            selection = root / "batch.json"
            selection.write_text(json.dumps([job]))
            out = root / "review.json"
            intake.prepare(root, selection, out)
            reviewed = json.loads(out.read_text())[0]
            self.assertEqual(
                len(fit.validate(reviewed, {"car": car}, {}, folder)["frames"]), 12
            )
            (folder / "04.jpg").write_bytes(b"different")
            with self.assertRaises(ValueError):
                intake.prepare(root, selection, root / "other.json")
