"""Numerical visual-hull checks, independent of all production vehicle files."""

import json
import tempfile
import unittest
from pathlib import Path

import numpy as np
from scipy.spatial import ConvexHull

if __package__:
    from . import hull, shape
else:
    import hull
    import shape


def assert_closed(test, vertices, faces):
    test.assertGreaterEqual(faces.min(), 0)
    test.assertLess(faces.max(), len(vertices))
    test.assertTrue(np.isfinite(vertices).all())
    a, b, c = vertices[faces].transpose(1, 0, 2)
    normal = np.cross(b - a, c - a)
    test.assertTrue((np.linalg.norm(normal, axis=1) > 0).all())
    test.assertGreater(np.einsum("ij,ij->", a, normal), 0)
    # Every directed edge has exactly one oppositely oriented partner.
    x, y = faces.ravel(), faces[:, [1, 2, 0]].ravel()
    forward = np.sort(x * len(vertices) + y)
    test.assertTrue((np.diff(forward) > 0).all())
    np.testing.assert_array_equal(forward, np.sort(y * len(vertices) + x))
    test.assertEqual(len(vertices) - len(faces) // 2, 2)


class TestHull(unittest.TestCase):
    def test_calibrated_ellipsoid(self):
        space = shape.controls(
            {"length": 4.55, "height": 1.48, "width": 1.86, "arch": 0.32}
        )
        radii = np.array([2.14, 0.65, 0.86])
        offset = np.array([0.04, 0.025, -0.023])
        a, e = np.meshgrid(
            np.linspace(0, 2 * np.pi, 193), np.linspace(-np.pi / 2, np.pi / 2, 97)
        )
        points = np.stack(
            (np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e)), axis=-1
        )
        points = points.reshape(-1, 3) * radii + offset
        train, contours = [], {}
        for n, yaw in enumerate(np.arange(16) * np.pi / 8):
            pose = np.array(
                [yaw, 0.09 * np.sin(yaw), 110, 5, -6, 610, 0.012 * np.cos(yaw)]
            )
            pixels = shape.project(points, pose)
            xy = pixels[ConvexHull(pixels).vertices]
            # One segmentation clips away both ends. A held-out view has
            # no usable data at all and must never enter the reconstruction.
            if n == 3:
                xy = (xy - [320, 240]) * 0.48 + [320, 240]
            contours[n] = xy
            train.append(shape.View(n, pose, shape.support(xy), 0.0))
        contours[99] = None
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "surface.obj"
            stats = hull.carve(space, train, contours, path)
            json.dumps(stats, allow_nan=False)
            with path.open() as src:
                v = np.loadtxt(src, usecols=(1, 2, 3), max_rows=stats["vertices"])
                f = np.loadtxt(src, usecols=(1, 2, 3), dtype=np.int64) - 1
        self.assertEqual(len(f), stats["triangles"])
        assert_closed(self, v, f)
        center = offset + [0, space["height"] / 2, 0]
        expected = np.stack((center - radii, center + radii))
        np.testing.assert_allclose(stats["bounds_m"], expected, atol=0.06)
        self.assertAlmostEqual(
            stats["volume_m3"] / (4 * np.pi * np.prod(radii) / 3), 1.0, delta=0.09
        )

    def test_bonnet_keeps_recess_below_windscreen(self):
        # Four orthogonal masks. The roof and bonnet form a concave
        # shoulder that a convex envelope would incorrectly fill.
        side = np.array(
            [
                [-2, -0.6, 0],
                [2, -0.6, 0],
                [2, 0.12, 0],
                [0.95, 0.12, 0],
                [0.6, 0.68, 0],
                [-0.5, 0.68, 0],
                [-0.95, 0.12, 0],
                [-2, 0.12, 0],
            ]
        )
        end = np.array(
            [[0, -0.6, -0.8], [0, -0.6, 0.8], [0, 0.68, 0.8], [0, 0.68, -0.8]]
        )
        train, contours = [], {}
        for n in range(4):
            pose = np.array([n * np.pi / 2, 0, 95, 0, 0, 840, 0])
            xy = shape.project(end if n % 2 else side, pose)
            contours[n] = xy
            train.append(shape.View(n, pose, shape.support(xy), 0.0))
        field = hull._field(
            (91, 37, 41),
            np.array([-2.25, -0.9, -1]),
            np.zeros(3),
            0.05,
            train,
            contours,
        )
        self.assertGreater(field[45, 28, 20], 0)  # under the roof
        self.assertGreater(field[20, 18, 20], 0)  # under the bonnet
        self.assertLess(field[20, 24, 20], 0)  # over the bonnet
        assert_closed(self, *hull._surface(field))

    def test_debris_and_sealed_cavity(self):
        x, y, z = np.indices((26, 20, 20))
        d = np.sqrt((x - 10) ** 2 + (y - 10) ** 2 + (z - 10) ** 2)
        field = np.minimum(7 - d, d - 2.0)
        field[22:24, 8:11, 8:11] = 1
        v, f = hull._surface(field)
        assert_closed(self, v, f)
        np.testing.assert_allclose(np.linalg.norm(v - 10, axis=1), 7.0, atol=0.08)

    def test_disjoint_masks(self):
        with self.assertRaisesRegex(ValueError, "no common volume"):
            hull._surface(-np.ones((24, 12, 12)))
