"""Synthetic checks for depth and part projection. No learned weights or assets."""

import csv
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

if __package__:
    from . import check_optics, depth, estimate, inventory, visibility
else:
    import check_optics
    import depth
    import estimate
    import inventory
    import visibility


class DepthTests(unittest.TestCase):
    def test_failed_frame_cache_rejects_changed_input_and_incomplete_writes(self):
        with TemporaryDirectory() as tmp:
            raw = Path(tmp) / "frame.jpg"
            raw.write_bytes(b"sample")
            out = Path(tmp) / "frame.npz"
            with (
                patch.object(estimate.cv2, "imdecode", return_value=np.zeros(1)),
                patch.object(estimate, "prepare", return_value=None),
            ):
                with (
                    patch.object(
                        np, "savez_compressed", side_effect=RuntimeError("stopped")
                    ),
                    self.assertRaises(RuntimeError),
                ):
                    estimate.predict(raw, out, None)
                self.assertFalse(out.exists())
                estimate.predict(raw, out, None)
                estimate.predict(raw, out, None)
                raw.write_bytes(b"changed")
                with self.assertRaisesRegex(ValueError, "Stale prediction"):
                    estimate.predict(raw, out, None)

    def test_pose_must_match_source_and_cannot_vote_twice(self):
        meta = {"car": {"id": "a"}, "hash": "one", "geometryHash": "two"}
        job = {
            "id": "a",
            "hash": "one",
            "geometryHash": "old",
            "calibration": [{"view": 1}, {"view": 1}],
        }
        with patch.object(visibility, "read", return_value=(meta, None, None)):
            with self.assertRaisesRegex(ValueError, "Refit"):
                depth.reconstruct(None, None, job, None)
            job["geometryHash"] = "two"
            with self.assertRaisesRegex(ValueError, "Duplicate"):
                depth.reconstruct(None, None, job, None)

    def test_extension_stops_after_one_edge_and_respects_bends(self):
        p = np.array([[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 0], [2, 0, 0]], float)
        f = np.array([[0, 2, 1], [2, 3, 1], [2, 4, 3]])
        votes = np.array([[0, 0, 0], [3, 1, 1]])
        seen = np.array([4, 2, 1])
        strict = depth.consensus(votes, seen)
        np.testing.assert_array_equal(
            depth.adjacent(p, f, votes, seen, strict), [1, 1, 0]
        )
        p[3, 2] = 2
        np.testing.assert_array_equal(
            depth.adjacent(p, f, votes, seen, strict), [1, 0, 0]
        )
        np.testing.assert_array_equal(strict, [1, 0, 0])

    def test_occlusion_and_range(self):
        points = np.array(
            [
                [10, 10, 0.1],
                [30, 10, 0.1],
                [10, 30, 0.1],
                [10, 10, 0.2],
                [30, 10, 0.4],
                [10, 30, 0.6],
            ]
        )
        disp, owner = visibility.raster(points, [[3, 4, 5], [2, 1, 0]])
        self.assertEqual(owner[15, 15], 0)
        self.assertAlmostEqual(disp[15, 15], 0.35)
        self.assertEqual(owner[26, 25], -1)
        with self.assertRaises(ValueError):
            visibility.raster(points, [[0, 1, 6]])

    def test_camera_round_trip(self):
        p = np.array([[-1, 0.2, 0.4], [0.4, 0.5, -0.74], [0.8, -0.69, 0.2]])
        pose = [-0.55, 0.17, 83, 17, -19, 540, -0.09]
        q = visibility.project(p, pose)
        np.testing.assert_allclose(
            visibility.backproject(q[:, :2], q[:, 2], pose), p, atol=1e-10
        )
        with self.assertRaises(ValueError):
            visibility.project(p, [0, 0, 100, 0, 0, 44, 0])

    def test_affine_inverse_depth_and_outliers(self):
        rel = np.linspace(1, 4, 2400).reshape(60, 40)
        disp = 0.14 + 0.021 * rel
        noisy = disp.copy()
        noisy[12:15, 12:15] += 0.11
        mask = np.ones(rel.shape, np.uint8)
        mask[0:5] = 0
        guess, valid, _, noise = depth.registration(rel, noisy, mask)
        np.testing.assert_allclose(guess, disp, atol=0.0001)
        self.assertLess(noise, 0.001)
        self.assertFalse(valid[6, 16])
        self.assertIsNone(depth.registration(rel, -disp + 0.5, mask))
        self.assertIsNone(depth.registration(rel, disp, np.zeros_like(mask)))

    def test_carving_needs_two_depth_constraints(self):
        field = np.ones((9, 9, 9))
        pose = [0, 0, 100, 0, 0, 600, 0]
        camera = SimpleNamespace(pose=pose)
        valid = np.ones((480, 640), bool)

        def view(z):
            return camera, np.full(valid.shape, 1 / z), valid, 1, 0

        def carve(frames):
            return depth.fuse(field, np.zeros(3), 0.01, frames)

        np.testing.assert_allclose(carve([view(7)]), field)
        np.testing.assert_allclose(carve([view(7), view(5)]), field)
        out = carve([view(7), view(6.8), view(5)])
        self.assertLess(out.max(), 0)
        self.assertGreaterEqual(out.min(), -0.801)
        self.assertEqual(field.min(), 1)

    def test_light_class_crop_and_unsupported_object(self):
        boxes = np.zeros((1, 59, 3), np.float32)
        for i, (x, idx, score) in enumerate(
            [(118, 12, 0.95), (122, 13, 0.81), (432, 18, 0.99)]
        ):
            boxes[0, :4, i] = [x, 210, 40, 40]
            boxes[0, 4 + idx, i] = score
            boxes[0, 27, i] = 2
        parts, confidence = estimate.panel_masks(
            boxes, np.ones((1, 32, 160, 160), np.float32)
        )
        self.assertEqual(estimate.NAMES[parts[210, 118]], "frontLight")
        self.assertEqual(confidence[210, 118], 242)
        self.assertEqual(np.count_nonzero(parts), 1600)
        self.assertEqual(parts[210, 432], 0)

    def test_sparse_votes_and_abstentions(self):
        owner = np.array([[0, 0, 0, 1, 1, 2, -1]])
        labels = np.array([[8, 8, 0, 4, 4, 6, 6]])
        confidence = np.array([[180, 170, 200, 200, 100, 220, 240]])
        winner, visible = depth.ballots(owner, labels, confidence, 4)
        np.testing.assert_array_equal(winner, [8, 0, 0, 0])
        np.testing.assert_array_equal(visible, [1, 1, 1, 0])
        votes = np.array([[0, 0, 0, 0], [2, 1, 2, 0], [1, 0, 1, 0]])
        np.testing.assert_array_equal(
            depth.consensus(votes, np.array([3, 1, 4, 0])), [1, 0, 0, 0]
        )

    def test_recovered_glass_requires_two_way_overlap(self):
        owner = np.zeros((10, 20), np.int32)
        owner[:, 10:] = 1
        ids = np.array([True, False])
        confidence = np.full_like(owner, 255)

        def outcome(start):
            labels = np.zeros_like(owner)
            labels[:, start : start + 10] = 8
            return check_optics.compare(labels, confidence, owner, ids, "frontLight")[
                "status"
            ]

        self.assertEqual(outcome(1), "corroborated")
        self.assertEqual(outcome(9), "review")
        owner[:] = -1
        self.assertEqual(outcome(1), "not-visible")

    def test_trim_inherits_body_and_never_counts_as_another_scan(self):
        catalogue = {"cars": [{"id": "a"}], "variants": [{"id": "b", "base": "a"}]}
        rows = [
            {
                "id": "a",
                "status": "candidate",
                "parts": {"hood": {"triangles": 19}},
                "error": 1,
                "iou": 0.98,
            }
        ]
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "report.csv"
            with self.assertRaises(ValueError):
                inventory.coverage(catalogue, [], path)
            inventory.coverage(catalogue, rows, path)
            with path.open() as stream:
                data = list(csv.DictReader(stream))
            self.assertEqual([r["type"] for r in data], ["body", "trim"])
            self.assertEqual([r["hood"] for r in data], ["19", "19"])
            self.assertEqual(data[1]["base"], "a")
