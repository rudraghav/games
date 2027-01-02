"""Synthetic checks for photo selection, geometric constraints and rejection."""

import hashlib
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

if __package__:
    from . import (
        commons,
        harvest,
        inspect_refine,
        intake,
        orbits,
        refine,
        screen,
        shape,
        shortlist,
        visibility,
        workbench,
    )
else:
    import commons
    import harvest
    import inspect_refine
    import intake
    import orbits
    import refine
    import screen
    import shape
    import shortlist
    import visibility
    import workbench


class SourceTests(unittest.TestCase):
    def test_all_generations_of_one_family_are_compared(self):
        items = [
            {"id": key, "candidates": [lead], "reviewed": []}
            for key, lead in [("supra", 40), ("a90", 40), ("unrelated", 12)]
        ]
        self.assertEqual(
            workbench.required({"pull": [40], "catalogue": items}), {"supra", "a90"}
        )
        row = {
            "selected": [1, 2, 3, 4],
            "cameras": [
                {"view": i, "error": 1, "pose": [(i - 2) * np.pi / 2]}
                for i in (3, 4, 1, 2)
            ],
        }
        self.assertEqual(shortlist.keyframes(row), [1, 2, 3, 4])

    def test_visibility_is_measured_per_end(self):
        owner = np.array([[0] * 20 + [1] * 20 + [-1] * 20])
        roles = np.array([4, 8])
        mask = np.ones_like(owner, bool)
        self.assertAlmostEqual(inspect_refine.overlap(owner, roles, mask, 8), 1 / 3)
        self.assertIsNone(inspect_refine.overlap(owner, roles, mask, 3))

    def test_archive_and_new_frames_are_bound_separately(self):
        with TemporaryDirectory() as base:
            archive = Path(base)
            raw = archive / "raw"
            (raw / "1").mkdir(parents=True)
            (archive / "2").mkdir()
            first = raw / "1/views.json"
            first.write_bytes(b"[]")
            (archive / "2/views.json").write_bytes(b"{}")
            jobs = archive / "selection.json"
            jobs.write_text('[{"id":"car","capture":1,"confirmation":{"capture":2}}]')
            report = archive / "sealed.json"
            intake.prepare(raw, jobs, report, archive)
            sealed = json.loads(report.read_text())[0]
            self.assertNotEqual(
                sealed["viewsHash"], sealed["confirmation"]["viewsHash"]
            )
            first.write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "Previously reviewed"):
                intake.prepare(raw, report, archive / "changed.json", archive)

    def test_balanced_batch(self):
        rows = [
            {
                "id": "a",
                "choices": ["a", "a1"],
                "reviewed": [],
                "candidates": [12, 13, 14],
            },
            {"id": "b", "choices": ["b"], "reviewed": [11], "candidates": [12, 16]},
        ]
        self.assertEqual(harvest.select(rows, [], 4, True), [11, 12, 16, 13])
        self.assertEqual(harvest.select(rows, ["a"], 2, False), [12, 13])
        self.assertEqual(harvest.select(rows, ["a"], 2, False, {12, 13}), [14])
        with self.assertRaises(ValueError):
            harvest.select(rows, ["unknown"], 1, True)
        views = harvest.sample(range(100), 24)
        self.assertEqual(len(set(views)), 24)
        self.assertLessEqual(max(np.diff(views + [100])), 5)
        self.assertEqual(harvest.sample(range(0, 50, 3), 24), list(range(0, 50, 3)))

    def test_category_leads_are_separate_from_orbits(self):
        def request(**params):
            self.assertIn("Category:Toyota Supra (A90)", params["titles"])
            return {
                "pages": [
                    {
                        "title": "Category:Toyota Supra",
                        "categoryinfo": {"files": 10, "subcats": 0},
                    }
                ]
            }

        rows = commons.search(
            [{"body": ["Toyota", "Supra", "A90 Coupe", 2020], "candidates": []}],
            request,
        )
        self.assertEqual(rows[0]["candidates"], [])
        self.assertEqual(rows[0]["commons"][0]["level"], "family")
        self.assertEqual(commons.angle("File:Car hinten.jpg"), "rear")
        self.assertIsNone(commons.angle("front and rear"))

        def files(**params):
            return {
                "pages": [
                    {
                        "title": "File:Car front.jpg",
                        "imageinfo": [
                            {
                                "width": w,
                                "height": 900,
                                "descriptionurl": "ref",
                                "extmetadata": {"LicenseShortName": {"value": label}},
                            }
                        ],
                    }
                    for w, label in [(1200, "CC BY 4.0"), (400, "CC0"), (1400, "")]
                ]
            }

        self.assertEqual(
            [v["file"] for v in commons.references("Cars", files)], ["ref"]
        )

    def test_changed_selection_rejected(self):
        with TemporaryDirectory() as base:
            root = Path(base)
            (root / "81").mkdir()
            p = root / "81/views.json"
            harvest.save(p, b"{}")
            job = {
                "capture": 81,
                "viewsHash": hashlib.sha256(p.read_bytes()).hexdigest(),
            }
            self.assertEqual(orbits.get_source(root, root, job), root)
            with self.assertRaises(FileExistsError):
                harvest.save(p, b"new")
            p.write_bytes(b"[]")
            with self.assertRaisesRegex(ValueError, "Changed"):
                orbits.get_source(root, root, job)

    def test_angle_duplicates_focus_and_cropping(self):
        def candidate(n, a):
            return {
                "view": n,
                "pose": [a],
                "error": 1,
                "carPixels": 500,
                "sharpness": 20,
                "clipped": 0.01,
            }

        rows = [candidate(i, i * np.pi / 6) for i in range(12)]
        self.assertEqual(screen.pick(rows + [candidate(20, 2 * np.pi - 0.02)]), rows)
        contour = np.array([[130, 140], [500, 140], [500, 330], [130, 330]])
        image = np.random.default_rng(21).integers(
            40, 200, (480, 640, 3), dtype=np.uint8
        )
        self.assertIsNotNone(screen.quality(image, contour))
        self.assertIsNone(screen.quality(image, contour - [130, 0]))
        self.assertIsNone(screen.quality(np.full_like(image, 120), contour))


class RefinementTests(unittest.TestCase):
    def setUp(self):
        self.space = {"length": 4, "height": 2, "width": 2, "floor": 1}

    def test_recovers_known_normal_motion_on_both_sides(self):
        # Orthogonal planes with one edge locked. Create target disparity
        # analytically from the moved triangles, independent of the solver.
        for side in (1, -1):
            pose = np.array([0 if side == 1 else np.pi, 0, 110, 0, 0, 660, 0])
            p = np.array(
                [[-1, 0, side], [1, 0, side], [1, 1, side], [-1, 1, side]], dtype=float
            )
            f = np.array([[0, 1, 2], [0, 2, 3]], dtype=np.uint32)
            reference, owner = visibility.raster(visibility.project(p, pose), f)
            y, x = np.nonzero((owner >= 0) & (np.indices(owner.shape)[0] > 120))
            # New plane is |z|=1 + 0.03*y. A projected pixel has
            # y=(240-row)*distance/660 with the camera 6m from the origin.
            target = (1 + 0.03 * (240 - y) / 660) / 5
            obs = refine.Observation(
                shape.View(0, pose, None, 0),
                y,
                x,
                target,
                reference[y, x],
                owner[y, x],
                0.03,
            )
            design, delta = refine.constraints(p, f, self.space, obs)
            widths = design[:, 7:].sum(axis=1)
            # A single point-to-plane step uses stock barycentrics. On this
            # tilted target, perspective shrinks the step by 1/(1+.03*y/5).
            recovered = float(widths @ delta / (widths @ widths))
            self.assertGreaterEqual(recovered, 0.03 / (1 + 0.03 / 5))
            self.assertLessEqual(recovered, 0.03)
            np.testing.assert_allclose(design[:, :7], 0, atol=1e-9)
            self.assertGreater(len(delta), 50)
            self.assertLessEqual(len(delta), 240)

    def test_thin_seam_does_not_invert(self):
        p = np.array(
            [[-1.0, 2.0, 0.0], [1.0, 2.0, 0.0], [0.0, 1.997, 0.0], [0.0, 0.0, 0.0]]
        )
        f = np.array([[0, 1, 2], [0, 2, 3]])
        x = np.zeros(14)
        x[3] = 0.05
        moved = shape.warp(p, shape.weights(p, self.space), x)
        self.assertGreater(shape.fold_count(p, moved, f), 0)
        updated, coeff, steps = refine.safe_warp(p, f, self.space, x)
        self.assertGreater(steps, 0)
        self.assertEqual(shape.fold_count(p, updated, f), 0)
        np.testing.assert_array_equal(updated[3], p[3])
        self.assertGreater(coeff[3], 0)

    def test_better_outline_alone_is_insufficient(self):
        stats = {
            "n": 4,
            "improved": 4,
            "worstChange": -0.05,
            "before": 1,
            "after": 0.9,
            "depth": [{}] * 3,
            "beforeDepth": 0.08,
            "silhouetteDepth": 0.075,
            "afterDepth": 0.07,
        }
        self.assertTrue(refine.qualifies(stats, 0))
        self.assertFalse(refine.qualifies(stats, 1))
        for change in (
            {"afterDepth": 0.076},
            {"beforeDepth": 0.065},
            {"depth": [{}] * 2},
            {"improved": 2},
            {"after": 0.99},
        ):
            self.assertFalse(refine.qualifies({**stats, **change}, 0))
