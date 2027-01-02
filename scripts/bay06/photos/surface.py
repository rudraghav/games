"""Accumulate photo evidence on the first visible skin in four car-space views."""

from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

if __package__:
    from . import depth, orbits, visibility
else:
    import depth
    import orbits
    import visibility

# Axis, outward sign. The car points towards negative X.
SIDES = {"front": (0, -1), "rear": (0, 1), "left": (2, 1), "right": (2, -1)}
SHAPE = (480, 640)
WINDOW, PAINT, OTHER = 1, 2, 0


def roles(meta):
    values = np.zeros(meta["triangles"], np.uint8)
    for node in meta["nodes"]:
        name = node["name"]
        if node.get("lens") in ("front", "rear"):
            continue
        if name.startswith(("glass", "window")) and name != "glass_covers":
            values[node["first"] : node["end"]] = WINDOW
        elif name.startswith(("body", "door", "paint", "bumper")):
            values[node["first"] : node["end"]] = PAINT
    return values


def orthographic(p, f, car, side):
    axis, sign = SIDES[side]
    pitch = max(car["length" if axis == 2 else "width"] / 600, car["height"] / 430)
    projected = np.column_stack(
        (320 + p[:, 2 - axis] / pitch, 240 - p[:, 1] / pitch, sign * p[:, axis])
    )
    z, faces = visibility.raster(projected, f)
    y, x = np.nonzero(faces >= 0)
    points = np.empty((len(y), 3))
    points[:, axis] = z[y, x] * sign
    points[:, 1] = (240 - y) * pitch
    points[:, 2 - axis] = (x - 320) * pitch
    return pitch, faces, y, x, points


def features(image):
    # Measure at source resolution before projecting to the segmenter's canvas.
    h, w = image.shape[:2]
    factor = min(640 / w, 480 / h)
    nw, nh = round(w * factor), round(h * factor)
    u, v = (640 - nw) // 2, (480 - nh) // 2
    grey = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    softened = cv2.GaussianBlur(grey, (5, 5), 0.85)
    gradient = cv2.Canny(softened, 26, 68, L2gradient=True)
    size = 2 * max(2, round(2 / factor)) + 1
    crease = cv2.morphologyEx(
        softened, cv2.MORPH_BLACKHAT, np.ones((3, size), np.uint8)
    )
    # Narrow, high-contrast reflective features are cues, not a material ID.
    # Relative local colour avoids treating a red paint job as a reflector.
    b, g, r = cv2.split(image.astype(np.float32))
    red = r - np.maximum(b, g)
    spec = grey.astype(np.float32) - cv2.blur(grey, (size * 3, size * 3))
    signal = (
        (red > 35) & (red - cv2.blur(red, (size * 5, size * 5)) > 20) & (r > 95)
    ) | ((spec > 48) & (grey > 170))
    frame = np.zeros((*SHAPE, 3), np.float32)
    frame[v : v + nh, u : u + nw] = cv2.resize(
        np.stack((gradient / 255, np.minimum(1, crease / 26), signal), axis=-1).astype(
            np.float32
        ),
        (nw, nh),
        interpolation=cv2.INTER_AREA,
    )
    return frame


@dataclass
class Frame:
    number: int
    pose: np.ndarray
    path: Path
    labels: np.ndarray
    valid: np.ndarray
    field: np.ndarray
    disparity: np.ndarray
    trusted: np.ndarray
    owners: np.ndarray


def frame(photo, run, source, item, p, f):
    base = orbits.get_source(photo, run, source)
    n = item["view"]
    mask, relative, labels, confidence = depth.read_frame(
        base, run / "predictions", source, n
    )
    mask = mask.astype(bool)
    labels = np.where(mask & (confidence >= 128), labels, 0)
    path = base / str(source["capture"]) / f"{n:02}.jpg"
    pose = np.array(item["pose"], float)
    if pose.shape != (7,) or not np.isfinite(pose).all():
        raise ValueError("Invalid camera")
    disp, owner = visibility.raster(visibility.project(p, pose), f)
    registration = depth.registration(relative, disp, mask)
    trusted = np.zeros(SHAPE, bool)
    valid = mask & (owner >= 0)
    if registration is not None:
        target, inside, _, noise = registration
        distance = np.abs(1 / target[inside] - 1 / disp[inside])
        consistent = distance <= max(0.075, 2.5 * noise)
        valid[inside] &= consistent
        trusted[inside] = consistent
    return Frame(
        n,
        pose,
        path,
        labels,
        valid,
        features(cv2.imread(str(path))),
        disp,
        trusted,
        owner,
    )


def visible(points, cam, tol=0.025):
    coords = visibility.project(points, cam.pose)
    x, y = np.rint(coords[:, :2]).astype(np.int32).T
    ids = np.flatnonzero((x >= 0) & (x < 640) & (y >= 0) & (y < 480))
    xx, yy = x[ids], y[ids]
    z = cam.disparity[yy, xx]
    actual = np.divide(1.0, z, out=np.full(z.shape, np.inf), where=z > 0)
    valid = cam.valid[yy, xx] & (abs(actual - 1 / coords[ids, 2]) <= tol)
    return ids[valid], yy[valid], xx[valid]


def angular_support(votes, angles, gap=12):
    # Count a repeated angle only once. Two nearby views cannot validate a part.
    result = np.zeros(votes.shape[1], bool)
    for i in range(len(angles)):
        for j in range(i):
            if np.cos(angles[i] - angles[j]) <= np.cos(np.deg2rad(gap)):
                result |= votes[i] & votes[j]
    return result


def wheel_clearance(meta, points, grid):
    """Exclude tyre arcs and the trim immediately surrounding a wheel."""
    safe = np.ones(grid.shape[:2], bool)
    for node in meta["nodes"]:
        if not node["name"].startswith(("tire_", "tyre_")) or not node.get(
            "parent", ""
        ).startswith("wheel_"):
            continue
        tyre = points[node["start"] : node["start"] + node["count"], :2]
        if not len(tyre):
            continue
        low, high = tyre.min(0), tyre.max(0)
        rx, ry = (high - low) * 0.5
        if not (0.15 < rx < 0.9 and 0.9 < ry / rx < 1.1):
            continue
        x, y = (high + low) * 0.5
        safe &= (grid[:, :, 0] - x) ** 2 + (grid[:, :, 1] - y) ** 2 > (
            max(rx, ry) + 0.060
        ) ** 2
    return safe


@dataclass
class Chart:
    side: str
    pitch: float
    faces: np.ndarray
    role: np.ndarray
    grid: np.ndarray
    support: dict
    channels: np.ndarray
    witnessed: np.ndarray
    coverage: np.ndarray


def fuse(p, f, meta, side, frames):
    axis, sign = SIDES[side]
    pitch, faces, y, x, points = orthographic(p, f, meta["car"], side)
    role = np.zeros(SHAPE, np.uint8)
    role[y, x] = roles(meta)[faces[y, x]]
    grid = np.zeros((*SHAPE, 3))
    grid[y, x] = points
    if axis == 2:
        role[(role == PAINT) & ~wheel_clearance(meta, p, grid)] = OTHER
    # A delayed camera, including all views of the second vehicle, never enters here.
    use = [v for v in frames if sign * visibility.axes(v.pose)[1][axis] > 0.20]
    angles = [v.pose[0] for v in use]
    n = len(points)
    semantic = np.zeros((len(use), n), np.uint8)
    gradients = np.zeros((len(use), n, 3), np.float32)
    visibility_count = np.zeros(n, np.uint8)
    trusted = np.zeros_like(semantic, dtype=bool)
    for i, cam in enumerate(use):
        ids, v, u = visible(points, cam)
        visibility_count[ids] += 1
        trusted[i, ids] = cam.trusted[v, u]
        semantic[i, ids] = cam.labels[v, u]
        gradients[i, ids] = cam.field[v, u]
    support = {}
    for code in [2, 6] if axis == 2 else [5, 7, 8] if sign < 0 else [1, 3, 4]:
        votes = semantic == code
        keep = angular_support(votes, angles)
        # Count only independent segmentation evidence, with at least one
        # image supported by registered relative depth.
        keep &= (votes & trusted).any(axis=0)
        prob = np.zeros(SHAPE, np.float32)
        prob[y, x] = keep * votes.sum(axis=0) / np.maximum(visibility_count, 1)
        support[code] = prob
    field = np.zeros((*SHAPE, 3), np.float32)
    if len(use):
        # Pool a small neighbourhood for physical edges. Camera registration
        # can differ by a few pixels, especially on side trim.
        for i in range(len(use)):
            buf = np.zeros_like(field)
            buf[y, x] = gradients[i]
            gradients[i] = cv2.dilate(buf, np.ones((3, 3), np.uint8))[y, x]
        for k in range(3):
            evidence = gradients[:, :, k]
            keep = angular_support(evidence > 0.10, angles)
            score = evidence.sum(axis=0) / np.maximum(visibility_count, 1)
            field[y, x, k] = keep * score
    witnessed = np.zeros(SHAPE, bool)
    witnessed[y, x] = angular_support(trusted, angles)
    coverage = np.zeros(SHAPE, np.uint8)
    coverage[y, x] = visibility_count
    return Chart(side, pitch, faces, role, grid, support, field, witnessed, coverage)
