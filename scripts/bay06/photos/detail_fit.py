"""Align partial 3D curves to native camera pixels, with independent depth checks."""

from dataclasses import dataclass

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d

if __package__:
    from . import boundaries, surface, traces, visibility
else:
    import boundaries
    import surface
    import traces
    import visibility

# A nine-position strip, sampled in physical units. Never move a point
# more than 12 mm in the chart or take a shortcut across a panel opening.
OFFSETS = np.arange(-4, 5) * 0.003
CENTRE = len(OFFSETS) // 2
KINDS = ("lamp", "reflector", "door", "bumper")


def restore(c, p, f):
    faces = np.asarray(c["faces"], int)
    uv = np.asarray(c["weights"], float)
    if (
        len(faces) < 4
        or faces.min() < 0
        or faces.max() >= len(f)
        or uv.shape != (len(faces), 2)
    ):
        raise ValueError("Bad curve")
    w = np.column_stack([1 - uv.sum(axis=1), uv])
    if not np.isfinite(w).all() or w.min() < -1e-6:
        raise ValueError("Off-triangle weights")
    return np.einsum("ij,ijk->ik", w, p[f[faces]])


def native(xy, image):
    h, w = image.shape[:2]
    scale = min(640 / w, 480 / h)
    a, b = round(w * scale), round(h * scale)
    return (xy - [(640 - a) // 2, (480 - b) // 2] + 0.5) * [w / a, h / b] - 0.5


@dataclass
class Strip:
    index: int
    kind: str
    side: str
    code: int
    points: np.ndarray
    faces: np.ndarray
    valid: np.ndarray


def sample(index, curve, meta, p, f, roles):
    axis, sign = surface.SIDES[curve["side"]]
    origin = restore(curve, p, f)
    uv = origin[:, [2 - axis, 1]]
    centre = (uv.max(0) + uv.min(0)) * 0.5
    pitch = max(0.001, np.max((np.ptp(uv, axis=0) + 0.040) / [630, 470]))
    plane = p[:, [2 - axis, 1]]
    projected = np.column_stack(
        ((plane - centre) / pitch + [320, 240], sign * p[:, axis])
    )
    z, owner = visibility.raster(projected, f)
    tangent = np.gradient(gaussian_filter1d(uv, 1.6, axis=0), axis=0)
    normal = tangent[:, ::-1] * [1, -1]
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9)
    grid = uv[:, None, :] + normal[:, None, :] * OFFSETS[None, :, None]
    x, y = np.rint((grid - centre) / pitch + [320, 240]).astype(int).transpose(2, 0, 1)
    faces = owner[y, x].copy()
    pos = np.empty((*x.shape, 3))
    pos[:, :, 2 - axis] = (x - 320) * pitch + centre[0]
    pos[:, :, 1] = (y - 240) * pitch + centre[1]
    pos[:, :, axis] = z[y, x] * sign
    valid = (faces >= 0) & (np.linalg.norm(pos - origin[:, None, :], axis=2) < 0.022)
    if curve["kind"] == "door":
        valid &= (roles[faces] == surface.PAINT) & surface.wheel_clearance(meta, p, pos)
    # Keep the original sample even when it is too close to a silhouette to
    # shift. New samples may not cross a local change in depth.
    pos[:, CENTRE] = origin
    faces[:, CENTRE] = curve["faces"]
    valid[:, CENTRE] = True
    for step in [-1, 1]:
        for d in range(1, CENTRE + 1):
            j = CENTRE + step * d
            valid[:, j] &= valid[:, j - step] & (
                np.linalg.norm(
                    pos[:, j]
                    - np.where(valid[:, j - step, None], pos[:, j - step], origin),
                    axis=1,
                )
                < 0.012
            )
    pos[~valid] = np.broadcast_to(origin[:, None, :], pos.shape)[~valid]
    return Strip(index, curve["kind"], curve["side"], curve["code"], pos, faces, valid)


def evidence(strip, cam, im, training):
    axis, sign = surface.SIDES[strip.side]
    if sign * visibility.axes(cam.pose)[1][axis] < 0.23:
        return
    p = strip.points.reshape(-1, 3)
    ids, y, x = surface.visible(p, cam)
    valid = np.zeros(len(p), bool)
    valid[ids] = cam.trusted[y, x] if training else True
    valid = valid.reshape(strip.valid.shape) & strip.valid
    if np.count_nonzero(valid[:, CENTRE]) < max(6, len(valid) * 0.35):
        return
    xy = native(visibility.project(p, cam.pose)[:, :2], im).reshape(*valid.shape, 2)
    tangent = np.gradient(gaussian_filter1d(xy[:, CENTRE], 1.4, axis=0), axis=0)
    normal = tangent[:, ::-1] * [1, -1]
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9)
    # Sample at source resolution, including real colour differences.
    # Keep same-pixel visibility for all contrasts.
    h, w = im.shape[:2]
    valid &= np.all((xy >= 6) & (xy < [w - 6, h - 6]), axis=2)

    def read(offset):
        return cv2.remap(
            im,
            (xy + offset * normal[:, None, :]).astype(np.float32),
            None,
            cv2.INTER_LINEAR,
        ).astype(np.float32)

    a, b, c = read(-3), read(0), read(3)
    if strip.kind == "door":
        # Demand a narrow dark valley on both sides of the proposed gap.
        values = (np.minimum(a.mean(-1), c.mean(-1)) - b.mean(-1)) / 24
    elif strip.kind == "reflector":

        def colour(q):
            return np.maximum(
                q.mean(-1) - 154, q[:, :, 2] - np.maximum(q[:, :, 0], q[:, :, 1]) - 20
            )

        values = np.minimum(
            np.maximum(colour(a), colour(c)) / 30, np.abs(colour(a) - colour(c)) / 36
        )
    else:
        contrast = np.abs(a - c).mean(-1)
        groove = np.minimum(a.mean(-1), c.mean(-1)) - b.mean(-1)
        values = np.maximum(contrast / 42, groove / 28)
    scores = gaussian_filter1d(np.clip(values, 0, 1), 0.75, axis=1)
    return np.where(valid, scores, 0), valid, xy


def fit(strip, observations):
    if len(observations) < 2:
        return
    scores, valid, angles = zip(*observations, strict=True)
    visible = np.stack(valid)
    matrix = np.stack(scores)
    supported = surface.angular_support(
        (matrix > 0.20).reshape(len(scores), -1), angles
    ).reshape(strip.valid.shape)
    strength = matrix.sum(0) / np.maximum(visible.sum(0), 1)
    # Fit the whole path. Disallow a lateral jump of more than one bin
    # between neighbours and keep unseen stretches in their original seat.
    permitted = supported & strip.valid
    if np.mean(permitted.any(1)) < 0.3:
        return
    quality = np.where(permitted, strength, -np.inf)
    quality[:, CENTRE] = strength[:, CENTRE]
    cost = quality - 0.09 * (OFFSETS / 0.012) ** 2
    previous = cost[0]
    parents = []
    diff = np.abs(np.subtract.outer(np.arange(len(OFFSETS)), np.arange(len(OFFSETS))))
    for i in range(1, len(cost)):
        span = np.linalg.norm(
            strip.points[i - 1, :, None, :] - strip.points[i, None, :, :], axis=2
        )
        transitions = np.where(
            (diff <= 1) & (span <= 0.03500001), previous[:, None] - 0.11 * diff, -np.inf
        )
        parents.append(transitions.argmax(axis=0))
        previous = cost[i] + transitions.max(axis=0)
    if not np.isfinite(previous.max()):
        return
    cols = [int(previous.argmax())]
    for links in reversed(parents):
        cols.append(int(links[cols[-1]]))
    chosen = np.array(cols[::-1], int)
    take = np.arange(len(chosen)), chosen
    if not strip.valid[take].all() or (chosen != CENTRE).sum() < 3:
        return
    change = (strength[take] - strength[:, CENTRE]).mean()
    if change <= 0.015:
        return
    return chosen, float(change)


def trace(strip, cols):
    take = np.arange(len(cols)), cols
    return traces.Trace(
        strip.kind, strip.side, strip.code, strip.points[take], strip.faces[take], 0.0
    )


def check(obs, chosen):
    signal, visible, xy = obs
    ids = np.arange(len(chosen))
    valid = visible[ids, chosen] & visible[:, CENTRE]
    # Compare only samples seen in both variants. A disappearing hard
    # patch is not evidence of an improvement.
    ids = ids[valid]
    points = xy[ids, CENTRE]
    ids = ids[np.unique(np.rint(points).astype(int), axis=0, return_index=True)[1]]
    if len(ids) < max(6, len(chosen) * 0.35):
        return
    before = signal[ids, CENTRE]
    after = signal[ids, chosen[ids]]
    return {
        "pixels": len(ids),
        "before": float(before.mean()),
        "after": float(after.mean()),
    }


def verdict(rows):
    n = sum(r["pixels"] for r in rows)
    if not n:
        return {"views": 0, "passed": False}
    before, after = [
        sum(r[key] * r["pixels"] for r in rows) / n for key in ("before", "after")
    ]
    wins = sum(r["after"] > r["before"] for r in rows)
    return {
        "views": len(rows),
        "pixels": n,
        "before": before,
        "after": after,
        "wins": wins,
        "passed": after >= 0.24 and after - before >= 0.01 and 2 * wins > len(rows),
    }


def addresses(strip, chosen, p, f):
    path = trace(strip, chosen)
    return {"faces": path.faces.tolist(), "weights": boundaries.anchors(path, p, f)}
