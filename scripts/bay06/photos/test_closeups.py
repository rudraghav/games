"""Offline checks for native photo sampling and multi-view fitting."""

import hashlib
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace

import cv2
import numpy as np

if __package__:
    from . import (
        bumper_views,
        closeups,
        details,
        inspect_closeups,
        revisit,
        rings,
        surface,
        visibility,
    )
    from . import detail_fit as fit
else:
    import bumper_views
    import closeups
    import detail_fit as fit
    import details
    import inspect_closeups
    import revisit
    import rings
    import surface
    import visibility


class SourceTests(unittest.TestCase):
    def test_aliases_are_only_leads(self):
        family = details.family(["Toyota", "GT86", "Standard", 2012])
        self.assertTrue(
            family.search(details.normal("File:Toyota 86 GT - Headlamp.jpg"))
        )
        self.assertFalse(
            family.search(details.normal("File:Toyota 860 - Headlamp.jpg"))
        )
        self.assertEqual(details.classify("Rückleuchte"), "tail lamp")
        self.assertEqual(details.classify("Phare avant"), "headlamp")
        rows = [{"id": "test", "leads": [{"sha1": "unused"}], "choices": ["a", "b"]}]
        queue = list(inspect_closeups.queue(rows, {}, Path(".")))
        self.assertEqual([r["reviewedBody"] for r in queue], [0, 0])
        with self.assertRaises(ValueError):
            list(inspect_closeups.queue(rows * 2, {}, Path(".")))

    def test_source_and_rights_filters(self):
        with self.assertRaises(ValueError):
            details.fetch(None, {"url": "https://other.test/a.jpg"}, Path("."))
        with self.assertRaises(ValueError):
            details.private(Path("apps/web/public/model"))
        info = {"extmetadata": {"LicenseShortName": {"value": "CC BY-SA 4.0"}}}
        page = {"imageinfo": [info]}
        self.assertIsNone(details.metadata(page))
        info["extmetadata"]["Artist"] = {"value": "<p>Author</p>"}
        info.update(
            mime="image/jpeg",
            width=1920,
            height=1080,
            size=1234,
            descriptionurl="https://commons.wikimedia.org/wiki/File:Test.jpg",
            url="https://upload.wikimedia.org/wikipedia/commons/a.jpg",
            sha1="0" * 40,
        )
        self.assertEqual(details.metadata(page)["artist"], "Author")
        info["height"] = 50
        self.assertIsNone(details.metadata(page))

    def test_calibrate_only_unseen_interpolated_angles(self):
        poses = [
            {"view": i, "pose": [np.deg2rad(a)]}
            for i, a in [(2, 344), (6, 4), (10, 24)]
        ]
        picked = revisit.select(poses, range(12), [2, 5, 6, 10], 12)
        self.assertTrue(picked)
        self.assertEqual(set(picked) - {3, 4, 7, 8, 9}, set())
        self.assertLess(max(abs(np.sin(x)) for x in picked.values()), 0.4)
        with self.assertRaises(ValueError):
            revisit.select(poses[:1], range(12), [], 2)

    def test_fresh_cameras_do_not_reuse_original_bytes(self):
        with TemporaryDirectory() as directory:
            home = Path(directory)

            def source(run, sha):
                folder = run / "raw/12"
                folder.mkdir(parents=True)
                meta = {"capture": 12, "source": "example", "license": "test"}
                data = json.dumps(
                    {**meta, "frames": [{"view": 1, "sha256": sha}]}
                ).encode()
                (folder / "views.json").write_bytes(data)
                return {
                    **meta,
                    "viewsHash": hashlib.sha256(data).hexdigest(),
                    "id": "car",
                    "poses": [{"view": 1, "split": "test"}],
                }

            old = source(home / "base", "same")
            extra = source(home / "new", "same")
            rec = {"id": "car", "geometryHash": "hash"}
            (home / "new/car.json").write_text(
                json.dumps({**rec, "previous": old["viewsHash"], "source": extra})
            )
            with self.assertRaisesRegex(ValueError, "Reused"):
                closeups.reserve(
                    home,
                    home / "base",
                    {"id": "car", "sources": [old]},
                    rec,
                    home / "new",
                )

    def test_diverse_sharp_picks(self):
        ranked = [
            {"capture": 1, "rank": idx, "yaw": np.deg2rad(d)}
            for idx, d in enumerate([31, 1, 359])
        ]
        self.assertEqual([i["rank"] for i in closeups.choose(ranked)], [2, 0])
        im = np.zeros((1080, 1920, 3), np.uint8)
        np.testing.assert_allclose(
            fit.native(np.array([[0.0, 60.0], [639.0, 419.0]]), im),
            [[1, 1], [1918, 1078]],
        )


class CurveTests(unittest.TestCase):
    def setUp(self):
        self.p = np.array([[-1.0, -1.0, 0.0], [1.0, -1.0, 0.0], [0.0, 1.0, 0.0]])
        self.f = np.array([[0, 1, 2]])
        points = np.zeros((20, 9, 3))
        points[:, :, 0] = fit.OFFSETS
        points[:, :, 1] = np.arange(20)[:, None] * 0.01
        self.strip = fit.Strip(
            0, "door", "left", 6, points, np.zeros((20, 9), int), np.ones((20, 9), bool)
        )
        self.scores = np.zeros((20, 9))
        self.scores[:, 6] = 1

    def test_path_roundtrip_and_no_depth_jump(self):
        rows = [(self.scores, self.strip.valid, a) for a in [0.0, 0.4]]
        cols, gain = fit.fit(self.strip, rows)
        self.assertGreater(gain, 0.9)
        curve = fit.addresses(self.strip, cols, self.p, self.f)
        np.testing.assert_allclose(
            fit.restore(curve, self.p, self.f), self.strip.points[:, 6], atol=1e-7
        )
        curve["weights"][0] = [-0.12, 0.3]
        with self.assertRaises(ValueError):
            fit.restore(curve, self.p, self.f)
        self.strip.points[9:, :, 2] += 0.04
        self.assertIsNone(fit.fit(self.strip, rows))

    def test_no_credit_for_repeated_view_or_repeated_pixel(self):
        row = self.scores, self.strip.valid, 0.0
        self.assertIsNone(fit.fit(self.strip, [row, row]))
        xy = np.zeros((20, 9, 2))
        self.assertIsNone(
            fit.check((self.scores, self.strip.valid, xy), np.full(20, 6))
        )
        self.assertFalse(fit.verdict([])["passed"])
        self.assertFalse(
            fit.verdict([{"pixels": 20, "before": 0.4, "after": 0.4}])["passed"]
        )

    def test_valley_must_be_visible_in_training(self):
        cam = SimpleNamespace(
            pose=np.array([0.0, 0.0, 400, 0, 0, 800, 0]),
            valid=np.ones((480, 640), bool),
            disparity=np.full((480, 640), 0.5),
            trusted=np.ones((480, 640), bool),
        )
        im = np.full((480, 640, 3), 180, np.uint8)
        im[:, 322:324] = 0
        obs = fit.evidence(self.strip, cam, im, True)
        self.assertGreater(obs[0][:, 6].mean(), obs[0][:, 4].mean())
        cam.trusted[:] = False
        self.assertIsNone(fit.evidence(self.strip, cam, im, True))
        self.assertIsNotNone(fit.evidence(self.strip, cam, im, False))


class OpticTests(unittest.TestCase):
    def setUp(self):
        self.cam = SimpleNamespace(
            pose=np.array([-np.pi / 2, 0, 200, 0, 0, 800, 0]),
            valid=np.ones((480, 640), bool),
            labels=np.full((480, 640), 8),
            disparity=np.full((480, 640), 1 / 2.2),
            trusted=np.ones((480, 640), bool),
            owners=np.zeros((480, 640), int),
            number=8,
        )

    def test_ring_controls_and_angle_support(self):
        q = np.array([[-1.8, 0.0, 0.45, 0.05, 0.01]])
        im = np.zeros((480, 640, 3), np.uint8)
        score, valid = rings.evidence(q, self.cam, im)
        self.assertTrue(valid[0])
        self.assertFalse(rings.reserve(score[None, :], valid[None, :])[0]["passed"])
        path = np.rint(
            visibility.project(rings.circle(q)[0], self.cam.pose)[:, :2]
        ).astype(np.int32)
        cv2.fillConvexPoly(im, path, (220, 220, 220))
        score, valid = rings.evidence(q, self.cam, im)
        self.assertGreater(score[0], 0.5)
        self.assertTrue(rings.evidence(q, self.cam, im, controls=True)[2][0])
        offset = im.copy()
        offset[:] = 0
        cv2.fillConvexPoly(offset, path + [6, 0], (220, 220, 220))
        self.assertFalse(rings.evidence(q, self.cam, offset, controls=True)[2][0])
        pair = np.stack([score, score])
        seen = np.stack([valid, valid])
        self.assertEqual(rings.select(q, pair, seen, [0.0, 0.01]), [])
        self.assertEqual(rings.select(q, pair, seen, [0.0, 0.4]), [0])
        self.cam.labels[:] = 5
        self.assertFalse(rings.evidence(q, self.cam, im)[1][0])

    def test_bumper_probes_require_paint_and_depth(self):
        names = ["trim_1", "chrome_8", "body_2", "tire_35", "chrome_3"]
        meta = {
            "triangles": 5,
            "nodes": [
                {"name": name, "first": i, "end": i + 1} for i, name in enumerate(names)
            ],
        }
        meta["nodes"][-1]["lens"] = "rear"
        self.assertEqual(
            bumper_views.targets(meta, True).tolist(), [True, True, False, False, False]
        )
        self.assertEqual(
            bumper_views.targets(meta, False).tolist(),
            [False, False, True, False, False],
        )
        self.cam.labels[:] = 0
        self.cam.labels[230:390, 110:520] = 5
        car = {"height": 1.5, "length": 4.2, "width": 1.8}

        def sample(role):
            return list(
                bumper_views.probes(self.cam, np.array([role == surface.PAINT]), car)
            )

        views = sample(surface.PAINT)
        self.assertEqual([v["end"] for v in views], ["front"])
        self.assertEqual(len({s["band"] for s in views[0]["samples"]}), 5)
        self.assertEqual(sample(surface.WINDOW), [])
        self.cam.trusted[:] = False
        self.assertEqual(sample(surface.PAINT), [])
