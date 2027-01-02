"""Offline checks. Fixtures contain synthetic metadata only."""

import csv
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

if __package__:
    from .index import BASE, HEADER, build, matches
else:
    from index import BASE, HEADER, build, matches


def view(capture, number, brand="vaz", model="2104"):
    return ["000000", model, brand, capture, number, f"{BASE}/{capture}/{number}.jpg"]


class PhotoIndexTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.source = self.root / "mad.csv"
        self.catalogue = {
            "cars": [
                {"id": "wagon", "make": "Lada", "name": "2104", "year": 1991},
                {"id": "sedan", "make": "Lada", "name": "2105", "year": 1992},
            ],
            "variants": [
                {
                    "id": "trim",
                    "base": "wagon",
                    "make": "Lada",
                    "model": "2104 GL",
                    "year": 1992,
                }
            ],
        }

    def run_index(self, rows, header=HEADER):
        (self.root / "catalogue.json").write_text(json.dumps(self.catalogue))
        with self.source.open("w", newline="") as stream:
            writer = csv.writer(stream)
            writer.writerow(header)
            writer.writerows(rows)
        return build(self.root, expected_bytes=self.source.stat().st_size)

    def test_exact_families(self):
        for make, name, brand, model, expected in [
            ("Lada", "2104", "vaz", "2104", True),
            ("VAZ", "2104", "lada", "2104", True),
            ("Škoda", "Octavia", "skoda", "octavia", True),
            ("Mercedes-Benz", "SLK", "mercedes", "slk", True),
            ("Toyota", "GR Supra", "toyota", "supra", True),
            ("Toyota", "C-HR", "toyota", "c_hr", True),
            ("Toyota", "Supra", "toyota", "supra_mk4", False),
            ("Toyota", "GR Supra", "other", "gr_supra", False),
            ("Nissan", "Skyline GT-R", "nissan", "skyline", False),
            ("Lada", "2104", "vaz", "210", False),
            ("", "", "", "", False),
        ]:
            with self.subTest(make=make, name=name, model=model):
                car = {"make": make, "name": name}
                self.assertEqual(
                    matches(car, {"brand": brand, "model": model}), expected
                )

    def test_quality_filters_reject_mixed_captures_even_with_interleaved_rows(self):
        stats = self.run_index(
            [
                view(0, 99),
                view(1, 0),
                view(0, 0),
                view(0, 99),
                view(2, 3),
                view(1, 0, model="2105"),
                view(2, 4, brand=""),
                view(3, -1),
                view(3, 100),
                view(3, "x"),
                view(-1, 2),
                view(10_000_001, 3),
                ["incomplete"],
                [*view(4, 1)[:-1], "wrong-url"],
            ]
        )
        self.assertEqual(stats["rejected_label_captures"], 2)
        self.assertEqual(stats["valid_views_in_rejected_captures"], 2)
        self.assertEqual(stats["duplicate_views"], 1)
        self.assertEqual(stats["invalid_view_rows"], 3)
        self.assertEqual(stats["invalid_capture_rows"], 2)
        self.assertEqual(stats["unexpected_url_rows"], 1)
        self.assertEqual(stats["malformed_rows"], 1)
        self.assertEqual(
            json.loads((self.root / "captures.json").read_text()),
            {
                "0": {"brand": "vaz", "model": "2104", "views": [0, 99]},
            },
        )

    def test_queue_prefers_spread_then_count_then_numeric_id_and_shares_variant_body(
        self,
    ):
        rows = [view(1, i) for i in range(40)]
        rows.extend(view(10, i) for i in range(0, 100, 5))
        rows.extend(view(2, i) for i in range(0, 100, 5))
        rows.extend(view(8, i) for i in range(0, 96, 8))
        rows.extend(view(9, i, model="2105") for i in [*range(11), 10])
        stats = self.run_index(rows)
        self.assertEqual(stats["captures"], 5)
        self.assertEqual(stats["eligible_captures"], 4)
        self.assertEqual(stats["matched_bases"], 1)
        self.assertEqual(stats["matched_choices"], 2)
        self.assertEqual(stats["matched_variants"], 1)
        self.assertEqual(
            json.loads((self.root / "queue.json").read_text()),
            [
                {"id": "wagon", "candidates": [2, 10, 8], "count": 4},
                {"id": "sedan", "candidates": [], "count": 0},
            ],
        )
        with (self.root / "coverage.csv").open(newline="") as stream:
            base, unmatched, trim = csv.DictReader(stream)
        self.assertEqual(trim["base_id"], base["id"])
        self.assertEqual(trim["shared_body"], "yes")
        self.assertEqual(trim["base_model"], base["model"])
        self.assertEqual(trim["model"], "2104 GL")
        self.assertEqual(trim["candidate_1"], base["candidate_1"])
        self.assertIn("manually", trim["review"])
        self.assertEqual(unmatched["candidate_1"], "")
        self.assertEqual(unmatched["review"], "No eligible family match")

    def test_shared_family_is_counted_once_across_generations(self):
        self.catalogue["cars"].append(
            {"id": "older", "make": "Lada", "name": "2104", "year": 1985}
        )
        stats = self.run_index([view(1, i) for i in range(12)])
        self.assertEqual(stats["matched_families"], 1)
        self.assertEqual(stats["distinct_matched_captures"], 1)
        self.assertEqual(stats["matched_bases"], 2)
        self.assertEqual(stats["matched_choices"], 3)

    def test_reject_bad_file_before_writing_index(self):
        self.source.write_text("incomplete")
        with self.assertRaisesRegex(ValueError, "byte"):
            build(self.root)
        with self.assertRaisesRegex(ValueError, "header"):
            self.run_index([], ["wrong", "columns"])
        self.assertFalse((self.root / "captures.json").exists())

    def test_reject_catalogue_collisions_and_missing_bases(self):
        self.catalogue["variants"][0]["base"] = "missing"
        with self.assertRaisesRegex(ValueError, "Unknown base"):
            self.run_index([])
        self.catalogue["variants"][0]["id"] = "sedan"
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            self.run_index([])


if __name__ == "__main__":
    unittest.main()
