"""Find surface-anchored contours. Abstain at unsupported gaps and depth jumps."""

from dataclasses import dataclass

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter

if __package__:
    from . import surface
else:
    import surface


@dataclass
class Trace:
    kind: str
    side: str
    code: int
    points: np.ndarray
    faces: np.ndarray
    strength: float


def morph(mask, radius, op=cv2.MORPH_CLOSE):
    size = 2 * radius + 1
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))
    return cv2.morphologyEx(mask.astype(np.uint8), op, kernel).astype(bool)


def smooth(a, s=1.75):
    return cv2.GaussianBlur(a.astype(np.float32), (0, 0), s)


def components(mask, pitch, minimum, maximum):
    count, ids, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8))
    for i in range(1, count):
        area = stats[i, 4] * pitch**2
        if minimum <= area <= maximum:
            yield ids == i


def independent_runs(xy, chart, allowed):
    coords = chart.grid[xy[:, 1], xy[:, 0]]
    # No connection across recessed grilles, openings, unseen regions or
    # an occluding side mirror. Every sample must land on a visible face.
    usable = allowed[xy[:, 1], xy[:, 0]] & (chart.faces[xy[:, 1], xy[:, 0]] >= 0)
    breaks = (
        np.flatnonzero(
            (
                np.linalg.norm(np.diff(coords, axis=0), axis=1)
                > max(0.035, 5 * chart.pitch)
            )
            | ~usable[:-1]
            | ~usable[1:]
        )
        + 1
    )
    for ids in np.split(np.arange(len(xy)), breaks):
        if len(ids) >= 4 and usable[ids].all():
            yield ids


def anchored(chart, xy, kind, code, field, minimum, allowed):
    if len(xy) < 5:
        return []
    # Search perpendicular to the coarse boundary. The same bounded offset
    # must explain a stretch of line, not just one isolated glint.
    tangent = np.gradient(gaussian_filter1d(xy.astype(float), 2, axis=0), axis=0)
    normal = tangent[:, ::-1] * [1, -1]
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-6)
    radius = max(2, round((0.05 if kind == "door" else 0.022) / chart.pitch))
    offsets = np.arange(-radius, radius + 1)
    window = np.rint(
        xy[:, None, :] + normal[:, None, :] * offsets[None, :, None]
    ).astype(int)
    window = np.clip(window, [0, 0], [639, 479])
    x, y = window.transpose(2, 0, 1)
    scores = field[y, x] - 0.20 * (offsets / radius) ** 2
    scores[~allowed[y, x]] = -0.5
    locked = gaussian_filter1d(scores, 3, axis=0).argmax(axis=1)
    displacement = gaussian_filter1d(offsets[locked].astype(float), 1.5)
    aligned = np.rint(xy + normal * displacement[:, None]).astype(int)
    aligned = np.clip(aligned, [0, 0], [639, 479])
    aligned = aligned[np.r_[True, np.any(np.diff(aligned, axis=0) != 0, axis=1)]]
    result = []
    for ids in independent_runs(aligned, chart, allowed):
        x, y = aligned[ids].T
        if np.linalg.norm([np.ptp(x), np.ptp(y)]) * chart.pitch < minimum:
            continue
        score = np.mean(field[y, x])
        if score < (0.17 if kind == "door" else 0.075):
            continue
        result.append(
            Trace(
                kind,
                chart.side,
                code,
                chart.grid[y, x],
                chart.faces[y, x],
                float(score),
            )
        )
    return result


def contours(chart, mask, kind, code, field, minimum, allowed):
    result = []
    for ring in cv2.findContours(
        mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE
    )[0]:
        xy = ring[:, 0, :]
        if len(xy) * chart.pitch > minimum:
            result += anchored(
                chart, np.vstack((xy, xy[0])), kind, code, field, minimum, allowed
            )
    return result


def line(chart, x, y, kind, code, field, minimum, allowed):
    out = []
    if not len(x):
        return out
    for ids in np.split(
        np.arange(len(x)),
        np.where((np.abs(np.diff(x)) > 6) | (np.abs(np.diff(y)) > 6))[0] + 1,
    ):
        if len(ids) < 6:
            continue
        a, b = x[ids], y[ids]
        # Suppress detector stair-stepping before searching for image ridges.
        if kind == "door":
            a = np.rint(gaussian_filter1d(median_filter(a.astype(float), 5), 3)).astype(
                int
            )
        else:
            b = np.rint(gaussian_filter1d(median_filter(b.astype(float), 5), 3)).astype(
                int
            )
        out += anchored(
            chart, np.column_stack((a, b)), kind, code, field, minimum, allowed
        )
    return out


def doors(q, body, edge, crease):
    traces = []
    # Trace only the upright side of an observed door, never add a pillar to
    # a two-door coupe by mirroring/transferring a different car's template.
    seen = []
    for code in (6, 2):
        candidate = morph(smooth(q.support[code]) > 0.27, 3) & body
        panels = list(components(candidate, q.pitch, 0.05, 2.6))
        if not panels:
            continue
        best = max(panels, key=np.sum)
        rows = np.flatnonzero(best.sum(axis=1) * q.pitch > 0.24)
        for boundary in (best.argmax(axis=1), 639 - best[:, ::-1].argmax(axis=1)):
            x = boundary[rows]
            if not len(x):
                continue
            # Both doors can report the same physical B-pillar gap.
            if any(abs(np.median(x) - s) * q.pitch < 0.135 for s in seen):
                continue
            found = line(
                q,
                x,
                rows,
                "door",
                code,
                0.75 * crease + 0.25 * edge,
                0.18,
                body & q.witnessed,
            )
            if found:
                seen.append(np.median(x))
                traces += found
    return traces


def extract(q, car):
    h, w = car["height"], car["width"]
    x, y, z = q.grid.transpose(2, 0, 1)
    height = y / h + 0.5
    edge, crease, bright = q.channels.transpose(2, 0, 1)
    trace = []
    outside = q.witnessed & (q.faces >= 0)
    glass = (q.role == surface.WINDOW) & (height > 0.48)
    if q.side in ("left", "right"):
        glass &= (np.abs(z) > 0.20 * w) & (np.abs(x) < 0.40 * car["length"])
        body = (
            (height > 0.17)
            & (height < 0.62)
            & (np.abs(z) > 0.34 * w)
            & (np.abs(x) < 0.34 * car["length"])
            & (q.role == surface.PAINT)
        )
        trace += doors(q, body, edge, crease)
        pane_evidence = morph((q.support[2] + q.support[6]) > 0.2, 3, cv2.MORPH_DILATE)
        pane = 0
    else:
        front = q.side == "front"
        lamp, pane, bumper = (8, 7, 5) if front else (4, 3, 1)
        pane_evidence = morph(q.support[pane] > 0.2, 6, cv2.MORPH_DILATE)
        # A high-confidence region must persist at different camera angles.
        # Never infer both lamps solely from one visible corner.
        mask = (
            (smooth(q.support[lamp]) > 0.29)
            & (height > 0.19)
            & (height < 0.88)
            & (np.abs(z) > 0.10 * w)
        )
        for island in components(morph(mask, 4), q.pitch, 0.0025, 0.25):
            trace += contours(q, island, "lamp", lamp, edge, 0.055, outside)
            # Substructures need sustained brightness/colour contrast INSIDE
            # the lamp. Camera flashes or bumper paint alone cannot create one.
            inside = cv2.erode(island.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
            hot = (smooth(bright, 1.2) > 0.48) & inside & outside
            for spot in components(morph(hot, 1), q.pitch, 0.0006, 0.018):
                if spot.sum() > 0.55 * island.sum():
                    continue
                trace += contours(
                    q, spot, "reflector", lamp, edge, 0.027, outside & island
                )
        # Sample the actual join at the top of the bumper. A contour along
        # the ground, number plate or wheel arch is not an upper joint.
        skin = (smooth(q.support[bumper]) > 0.27) & (height > 0.08) & (height < 0.69)
        for panel in components(morph(skin, 5), q.pitch, 0.045, 2.25):
            columns = np.flatnonzero(panel.sum(axis=0) * q.pitch > 0.075)
            y0 = panel[:, columns].argmax(axis=0)
            keep = (height[y0, columns] > 0.20) & (height[y0, columns] < 0.675)
            trace += line(
                q, columns[keep], y0[keep], "bumper", bumper, edge, 0.14, outside
            )
    for pane_mask in components(morph(glass, 2), q.pitch, 0.018, 2.6):
        # Gate whole panes. Clipping them to a detector's partial label
        # would introduce an artificial line through the middle of a pane.
        if np.count_nonzero(pane_mask & pane_evidence) < 0.10 * pane_mask.sum():
            continue
        trace += contours(q, pane_mask, "window", pane, edge, 0.105, outside)
    return trace
