"""Deterministic numerical checks using no photos, models or network."""

import hashlib
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

if __package__:
    from . import fit, shape, vision
else:
    import fit
    import shape
    import vision


class ShapeTests(unittest.TestCase):
    def setUp(self):
        self.space = {"length": 4, "height": 1.5, "width": 1.6, "floor": 0.5}
        profile = [
            (-2, 0.5),
            (-1, 0.85),
            (-0.45, 1.5),
            (0.7, 1.5),
            (1.45, 0.9),
            (2, 0.68),
        ]
        self.p = np.array(
            [[x, y, z] for z in (-0.8, 0.8) for x, t in profile for y in (0.0, t)]
        )
        self.center = np.array([0, 0.75, 0])
        self.poses = [
            np.array([yaw, 0.15, 69, 10, -3, 510, 0])
            for yaw in np.arange(16) * np.pi / 8
        ]

    def test_calibrate_both_orbit_directions(self):
        p = self.p - self.center
        obs = [(i, None, shape.project(p, v)) for i, v in enumerate(self.poses)]
        for items in (obs, obs[::-1]):
            angles = shape.initial_angles(p, items)
            distance = [
                abs(np.angle(np.exp(1j * (a - self.poses[i][0]))))
                for (i, _, _), a in zip(items, angles, strict=True)
            ]
            self.assertLess(np.median(distance), 0.25)
        fitted = shape.calibrate(p, 0, 0.04, obs[0][2])
        self.assertLess(fitted.error, 0.15)

    def test_warp_and_holdout(self):
        basis = shape.weights(self.p, self.space)
        moved = shape.warp(
            self.p, basis, np.array([0, 0, 0.04, 0.04, 0.04, 0, 0] + [0] * 7)
        )
        views = [
            shape.View(i, v, shape.support(shape.project(moved - self.center, v)), 0)
            for i, v in enumerate(self.poses)
        ]
        train, test = shape.split(views)
        self.assertEqual(len(test), 4)
        self.assertFalse({v.number for v in train} & {v.number for v in test})
        fitted, coefficients = shape.regression(self.p, self.space, train)
        self.assertLessEqual(np.abs(coefficients).max(), 0.06)
        low = self.p[:, 1] <= 0.5
        np.testing.assert_array_equal(fitted[low], self.p[low])
        stats = shape.evaluate(self.p - self.center, fitted - self.center, test)
        self.assertTrue(shape.passes(stats, 0))
        self.assertFalse(shape.passes(stats, 1))
        self.assertFalse(shape.passes({**stats, "after": stats["before"]}, 0))
        with self.assertRaises(ValueError):
            shape.split(views[:11])
        with self.assertRaises(ValueError):
            shape.split([views[0]] * 16)
        face = np.array([[0, 1, 2]])
        self.assertEqual(shape.fold_count(self.p, self.p[[0, 2, 1]], face), 1)

    def test_manual_hints_allow_both_directions(self):
        views = [0, 25, 50, 75]
        np.testing.assert_allclose(
            vision.hints(views, views), -np.arange(4) * np.pi / 2
        )
        np.testing.assert_allclose(
            vision.hints([0, 75, 50, 25], views), np.arange(4) * np.pi / 2
        )
        with self.assertRaises(ValueError):
            vision.hints([0, 50, 25, 75], views)

    def test_review_is_bound_to_exact_model_and_manifest(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "views.json"
            path.write_text(
                json.dumps(
                    {
                        "capture": 9,
                        "source": "synthetic",
                        "license": "test",
                        "frames": [{"view": 0}],
                    }
                )
            )
            car = {
                "id": "c",
                "make": "Toyota",
                "name": "Supra",
                "edition": "A80",
                "year": 1993,
            }
            captures = {"9": {"brand": "toyota", "model": "supra", "views": [0]}}
            job = {
                "capture": 9,
                "id": "c",
                "evidence": "reviewed",
                "reviewedBody": ["Supra", "A80", 1993],
                "viewsHash": hashlib.sha256(path.read_bytes()).hexdigest(),
            }
            self.assertEqual(
                fit.validate(job, {"car": car}, captures, path.parent)["capture"], 9
            )
            for change in [
                {"reviewedBody": ["Supra", "A90", 2020]},
                {"viewsHash": "changed"},
                {"evidence": ""},
            ]:
                with self.assertRaises(ValueError):
                    fit.validate({**job, **change}, {"car": car}, captures, path.parent)


if __name__ == "__main__":
    unittest.main()
