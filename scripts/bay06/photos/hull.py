"""Visual hull from calibrated masks. No donor mesh or held-out views are read."""

from itertools import permutations

import cv2
import numpy as np
from scipy import ndimage

if __package__:
    from . import shape
else:
    import shape


def _distance(contour):
    xy = np.asarray(contour)
    if xy.ndim != 2 or xy.shape[1] != 2 or len(xy) < 3 or not np.isfinite(xy).all():
        raise ValueError("Invalid silhouette")
    mask = np.zeros((480, 640), np.uint8)
    cv2.fillPoly(mask, [np.rint(xy).astype(np.int32)], 1)
    if not mask.any() or mask.all():
        raise ValueError("Missing silhouette boundary")
    inside = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    outside = cv2.distanceTransform(1 - mask, cv2.DIST_L2, 5)
    return inside - outside + np.where(mask, -0.5, 0.5).astype(np.float32)


def _field(grid, origin, center, pitch, train, contours):
    # Stream one view at a time. Keep only the two tightest distances
    # per voxel, in approximate world units at the car's centre depth.
    first = np.full(np.prod(grid), np.inf, np.float32)
    second = first.copy()
    for view in train:
        image = _distance(contours[view.number])
        scale = view.pose[2]
        if scale <= 0 or not np.isfinite(view.pose).all():
            raise ValueError("Invalid camera pose")
        for start in range(0, len(first), 32768):
            sl = slice(start, min(start + 32768, len(first)))
            ijk = np.stack(np.unravel_index(np.arange(sl.start, sl.stop), grid), axis=1)
            xy = shape.project(origin + pitch * ijk - center, view.pose)
            d = ndimage.map_coordinates(image, xy.T[::-1], order=1, cval=-640.0) / scale
            second[sl] = np.minimum(second[sl], np.maximum(first[sl], d))
            first[sl] = np.minimum(first[sl], d)
    # With good angular coverage, one bad segmentation may shave off at
    # most half a voxel beyond the second tightest silhouette.
    if len(train) >= 8:
        first = np.maximum(first, second - pitch * 0.5)
    field = np.clip(first.reshape(grid) / pitch, -3, 3)
    return ndimage.gaussian_filter(field, 0.72)


def _surface(field):
    # Close the padded exterior. Keep just the largest connected volume
    # and fill enclosed cavities that silhouettes cannot observe.
    for axis in range(3):
        np.swapaxes(field, 0, axis)[[0, -1]] = -1
    labels, count = ndimage.label(field > 0)
    if not count:
        raise ValueError("Silhouettes have no common volume")
    main = np.bincount(labels.ravel())[1:].argmax() + 1
    inside = ndimage.binary_fill_holes(labels == main)
    field = np.where(inside, 1, -1) * np.maximum(np.abs(field), 1e-4)
    active = ndimage.maximum_filter(inside, 2) != ndimage.minimum_filter(inside, 2)
    # A size-two filter refers to the high corner of each cell.
    bases = np.ravel_multi_index(np.nonzero(active[1:, 1:, 1:]), field.shape)
    strides = np.asarray(field.strides) // field.itemsize
    size = field.size
    # Split every crossing cube around the same low-to-high diagonal.
    # Neighbours therefore agree on all shared faces, including saddles.
    faces = []
    for order in permutations(range(3)):
        corners = np.vstack(
            ([0, 0, 0], np.eye(3, dtype=int)[list(order)].cumsum(axis=0))
        )
        indices = bases[:, None] + corners @ strides
        cases = inside.ravel()[indices] @ np.array([1, 2, 4, 8])
        for case in range(1, 15):
            ids = indices[cases == case]
            if not len(ids):
                continue
            pos = [i for i in range(4) if case & (1 << i)]
            neg = [i for i in range(4) if i not in pos]
            edges = [(i, j) for i in pos for j in neg]
            if len(edges) == 4:
                edges[2], edges[3] = edges[3], edges[2]
            # Mid-edge signs give the same orientation as the interpolated
            # crossings. Point every face toward negative (empty) space.
            a, b, c = corners[edges[:3], :].mean(axis=1)
            if np.dot(np.cross(b - a, c - a), corners[neg[0]] - corners[pos[0]]) < 0:
                edges.reverse()
            pair = ids[:, edges]
            code = pair.min(axis=2) * size + pair.max(axis=2)
            faces.append(code[:, :3])
            if len(edges) == 4:
                faces.append(code[:, [0, 2, 3]])
    # A grid edge owns one interpolated vertex, even across tetrahedra.
    keys, inverse = np.unique(np.concatenate(faces).ravel(), return_inverse=True)
    i, j = np.divmod(keys, size)
    a, b = (np.stack(np.unravel_index(k, field.shape), axis=1) for k in (i, j))
    t = field.ravel()[i] / (field.ravel()[i] - field.ravel()[j])
    return a + (b - a) * t[:, None], inverse.reshape(-1, 3)


def carve(space, train, contours, path):
    """Write a closed, outward-facing OBJ in metres and return mesh statistics."""
    size = np.array([space["length"], space["height"], space["width"]], dtype=float)
    if not np.isfinite(size).all() or np.any(size <= 0) or len(train) < 3:
        raise ValueError("Need positive dimensions and at least three views")
    pitch = float(size.max() / 144)
    center = np.array([0, size[1] / 2, 0])
    half = np.ceil(0.55 * size / pitch).astype(int) + 1
    origin = center - half * pitch
    field = _field(tuple(2 * half + 1), origin, center, pitch, train, contours)
    vertices, faces = _surface(field)
    vertices = vertices * pitch + origin
    a, b, c = vertices[faces].transpose(1, 0, 2)
    volume = float(np.einsum("ij,ij->", a, np.cross(b, c)) / 6)
    if not np.isfinite(volume) or volume <= 0:
        raise ValueError("Invalid visual hull")
    with path.open("w", encoding="ascii") as out:
        np.savetxt(out, vertices, fmt="v %.9f %.9f %.9f")
        np.savetxt(out, faces + 1, fmt="f %d %d %d")
    return {
        "pitch_m": pitch,
        "bounds_m": [vertices.min(axis=0).tolist(), vertices.max(axis=0).tolist()],
        "vertices": len(vertices),
        "triangles": len(faces),
        "volume_m3": volume,
    }
