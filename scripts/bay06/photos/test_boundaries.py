"""Local synthetic checks for the private reconstruction pipeline."""

import hashlib
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace

import numpy as np

if __package__:
    from . import boundaries as b
    from . import shells, surface, traces
else:
    import boundaries as b
    import shells
    import surface
    import traces


class BoundaryTests(unittest.TestCase):
    def test_same_camera_and_wraparound_do_not_count(self):
        samples = np.array([[1, 1, 1], [1, 0, 0], [0, 0, 1]], bool)
        result = surface.angular_support(samples, np.deg2rad([359, 3, 21]))
        self.assertEqual(result.tolist(), [False, False, True])

    def test_closer_occluder_and_missing_depth(self):
        pose = np.array([0, 0, 100, 0, 0, 600, 0])
        p = np.array([[0.0, 0, 0], [0.0, 0, -0.04], [1.0, 0, 0]])
        z = np.zeros((480, 640))
        z[240, 320] = 1 / 6
        cam = SimpleNamespace(pose=pose, disparity=z, valid=np.ones_like(z, dtype=bool))
        with np.errstate(divide="raise"):
            self.assertEqual(surface.visible(p, cam)[0].tolist(), [0])

    def test_runs_stop_at_voids_and_recesses(self):
        grid = np.zeros((1, 16, 3))
        grid[0, :, 0] = np.arange(16) * 0.006
        grid[0, 11:, 2] = 0.08
        chart = SimpleNamespace(grid=grid, faces=np.zeros((1, 16), int), pitch=0.006)
        chart.faces[0, 5] = -1
        allowed = np.ones_like(chart.faces, bool)
        line = np.column_stack([np.arange(16), np.zeros(16, int)])
        self.assertEqual(
            [len(r) for r in traces.independent_runs(line, chart, allowed)], [5, 5, 5]
        )

    def test_tyres_do_not_mark_door_gaps(self):
        meta = {
            "nodes": [{"name": "tire_42", "parent": "wheel_fl", "start": 0, "count": 2}]
        }
        p = np.array([[0.65, -0.35, 0], [1.35, 0.35, 0]])
        grid = np.array([[[1.38, 0.0, 0.7], [1.48, 0.0, 0.7]]])
        self.assertEqual(
            surface.wheel_clearance(meta, p, grid).tolist(), [[False, True]]
        )

    def test_anchor_round_trip_rejects_moved_or_collapsed_skins(self):
        p = np.eye(3)
        f = np.array([[0, 1, 2]])
        curve = SimpleNamespace(points=np.array([[0.2, 0.5, 0.3]]), faces=np.array([0]))
        self.assertEqual(b.anchors(curve, p, f), [[0.5, 0.3]])
        for moved in [np.zeros_like(p), p + 0.02]:
            with self.assertRaises(ValueError):
                b.anchors(curve, moved, f)
        curve.points = np.array([[-0.1, 0.5, 0.6]])
        with self.assertRaises(ValueError):
            b.anchors(curve, p, f)

    def test_repartition_is_exact_and_preserves_winding_and_duplicates(self):
        p = np.eye(4, 3)
        f = np.array([[0, 1, 2], [2, 1, 3], [0, 1, 2]])
        key = b.triangle_set(p, f)
        self.assertTrue(np.array_equal(key, b.triangle_set(p, f[[1, 2, 0]])))
        for g in (f[:, ::-1], f[:2], f[[1, 1, 0]]):
            self.assertFalse(np.array_equal(key, b.triangle_set(p, g)))
        self.assertFalse(np.array_equal(key, b.triangle_set(p + 1e-6, f)))

    def test_coverage_and_majority(self):
        good = {"pixels": 10, "score": 0.8}
        miss = {"pixels": 50, "score": 0.2}
        for rows in ([], [good, miss], [good, good, miss]):
            self.assertFalse(b.check_bundle(rows, "door")["pass"])
        self.assertTrue(b.check_bundle([good], "door")["pass"])
        self.assertFalse(b.check_bundle([good], "reflector")["pass"])
        self.assertTrue(b.check_bundle([good, good], "reflector")["pass"])

    def test_reused_photo_cannot_confirm_itself(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp)
            data = {"id": "car", "hash": "source", "geometryHash": "rig"}
            meta = {**data, "car": {"id": "car"}}
            inputs = []
            for k in (1, 2):
                body = {"capture": k, "source": "studio", "license": "test"}
                frames = [{"view": n, "sha256": str(n)} for n in range(12)]
                file = path / str(k) / "views.json"
                file.parent.mkdir()
                file.write_text(json.dumps({**body, "frames": frames}))
                inputs.append(
                    {
                        **body,
                        "viewsHash": hashlib.sha256(file.read_bytes()).hexdigest(),
                        "id": "car",
                        "poses": [
                            {"view": n, "split": "train" if n < 9 else "test"}
                            for n in range(12)
                        ],
                    }
                )
            b.verify_sources(path, path, {**data, "sources": inputs[:1]}, meta)
            with self.assertRaisesRegex(ValueError, "Duplicate"):
                b.verify_sources(path, path, {**data, "sources": inputs}, meta)
            inputs[0]["poses"][0]["split"] = "test"
            with self.assertRaisesRegex(ValueError, "Insufficient"):
                b.verify_sources(path, path, {**data, "sources": inputs[:1]}, meta)

    def test_weld_only_coincident_points(self):
        p = np.vstack((np.eye(3), np.eye(3), np.eye(3) + 1e-6))
        f = np.arange(9).reshape(-1, 3)
        ids = shells.connected(p, f)
        self.assertEqual(ids[0], ids[1])
        self.assertNotEqual(ids[0], ids[2])

    def test_probe_reconstructs_reserved_camera_with_roll_and_off_axis_crop(self):
        pose = np.array([0.6, 0.13, 110, 35, -24, 560, 0.02])
        img = np.zeros((480, 640), bool)
        img[200:218, 340:362] = True
        cam = SimpleNamespace(
            pose=pose,
            owners=np.where(img, 0, -1),
            valid=img,
            labels=img * 8,
            disparity=np.full_like(img, 1 / 5.0, dtype=float),
            number=4,
        )
        (ray,) = shells.probes(
            cam, np.array([1]), {"groups": [0, 1], "end": "front"}, 1.6, 123
        )
        self.assertEqual(ray["side"], 0)
        self.assertEqual(len(ray["samples"]), 6)
        points = np.array(ray["samples"])
        for t in [0.6, 1.0]:
            world = points * t + np.array(ray["eye"]) * (1 - t) - [0, 0.8, 0]
            screen = surface.visibility.project(world, pose)
            self.assertTrue(np.allclose(screen[:, :2], np.rint(screen[:, :2])))
            self.assertTrue(
                np.all(
                    img[
                        screen[:, 1].round().astype(int),
                        screen[:, 0].round().astype(int),
                    ]
                )
            )

    def test_pair_requires_independent_views_per_side_and_reserve(self):
        parts = [
            {
                "node": "glass",
                "end": "rear",
                "seed": i,
                "center": [2, 0.2, z],
                "size": [0.2, 0.1, 0.2],
                "tagged": False,
                "triangles": 18,
            }
            for i, z in enumerate([0.7, -0.7])
        ]
        owners = np.array([1, 2])

        def frame(angle, n):
            return SimpleNamespace(
                owners=np.repeat([0, 1], 18),
                valid=np.ones(36, bool),
                labels=np.where(np.arange(36) < 18 + n, 4, 0),
                pose=[angle],
            )

        a, c, d = frame(0, 18), frame(0.1, 18), frame(0.5, 11)
        self.assertFalse(shells.match(parts, owners, [a, c, d]))
        e = frame(0.5, 12)
        (pair,) = shells.match(parts, owners, [a, e])
        self.assertTrue(
            shells.compare(pair, [shells.measure(c, parts, owners)])["both"]
        )
        self.assertFalse(
            shells.compare(pair, [shells.measure(d, parts, owners)])["both"]
        )
        # A hidden piece isn't a candidate. Two visible mirrors on
        # either side of the centre line invalidate the whole match.
        for side in [0, 1]:
            three = [*parts, dict(parts[side])]
            self.assertEqual(len(shells.match(three, owners, [a, e])), 1)
            observed = [
                SimpleNamespace(
                    owners=np.repeat([0, 1, 2], 18),
                    valid=np.ones(54, bool),
                    labels=np.full(54, 4),
                    pose=[angle],
                )
                for angle in [0, 0.5]
            ]
            self.assertFalse(shells.match(three, np.array([1, 2, 3]), observed))
