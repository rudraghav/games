"""Fit a labelled car mesh to observed silhouettes in vehicle metres."""

from dataclasses import dataclass

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull

angles = np.arange(64) * np.pi / 32
D = np.stack((np.cos(angles), np.sin(angles)))
STATIONS = 7
LIMIT = 0.06


def support(p):
    return (p @ D).max(axis=0)


def project(p, pose):
    # y up, -x forward. pose = yaw, elevation, scale, principal offsets,
    # focal length, roll. Image coordinates always refer to the 640x480 canvas.
    a, e, scale, tx, ty, focal, r = pose
    right = np.array([np.cos(a), 0, -np.sin(a)])
    toward = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
    screen = np.stack((right, np.cross(right, toward)), axis=1)
    roll = np.array([[np.cos(r), np.sin(r)], [-np.sin(r), np.cos(r)]])
    factor = 1 - (scale / focal) * (p @ toward)
    return (scale * (p @ screen @ roll) + [tx, ty]) / np.maximum(
        0.28, factor[:, None]
    ) + [320, 240]


def initial_angles(points, observations):
    """Find a consistent orbit in either direction, including repeated laps."""
    yaw = np.arange(24) * np.pi / 12
    # Use a small representative subset for coarse search only.
    directions = np.random.default_rng(0).normal(size=(3, 320))
    p = points[np.unique((points @ directions).argmax(axis=0))]
    cost = []
    for _, _, c in observations:
        target = support(c)
        xy = (c.min(axis=0) + c.max(axis=0)) / 2 - [320, 240]
        extent = np.ptp(c, axis=0).sum()

        def score(a, e, xy=xy, extent=extent, target=target):
            pose = [a, e, 1, *xy, 510, 0]
            pose[2] = extent / np.ptp(project(p, pose), axis=0).sum()
            uv = project(p, pose)
            # Translation and size are nuisance variables in this search.
            uv = (
                (uv - (uv.min(axis=0) + uv.max(axis=0)) / 2)
                * (extent / np.ptp(uv, axis=0).sum())
                + xy
                + [320, 240]
            )
            return np.mean(np.abs(support(uv) - target))

        cost.append([min(score(a, e) for e in (0.07, 0.19, 0.32)) for a in yaw])

    def track(sign):
        # Soft penalty for long jumps or reversing direction. No constant
        # angular velocity assumption and no assumption of a complete lap.
        step = (sign * (yaw[None, :] - yaw[:, None]) + np.pi) % (2 * np.pi) - np.pi
        penalty = 1.1 * step**2 + 6 * np.maximum(-step, 0)
        score = cost[0]
        parents = []
        for emission in cost[1:]:
            options = np.asarray(score)[:, None] + penalty
            parents.append(options.argmin(axis=0))
            score = options.min(axis=0) + emission
        path = [np.argmin(score)]
        for prev in reversed(parents):
            path.append(prev[path[-1]])
        return min(score), yaw[path[::-1]]

    return min((track(1), track(-1)), key=lambda r: r[0])[1]


@dataclass(eq=False)
class View:
    number: int
    pose: np.ndarray
    target: np.ndarray
    error: float


def calibrate(points, number, yaw, contour):
    target = support(contour)
    extent = np.ptp(contour, axis=0)
    xy = (contour.min(axis=0) + contour.max(axis=0)) / 2 - [320, 240]

    def residual(pose):
        a, e, _, _, _, f, r = pose
        prior = [(a - yaw) / 0.14, (e - 0.145) / 0.08, (f - 510) / 90, r / 0.018]
        return np.r_[support(project(points, pose)) - target, prior]

    guess = np.array([yaw, 0.15, 1.0, *xy, 510.0, 0.0])
    # Depth, focal length and scale are partially ambiguous in a single view.
    guess[2] = np.clip(
        extent.sum() / np.ptp(project(points, guess), axis=0).sum(), 8, 160
    )
    lo = [yaw - 0.75, -0.08, 4, -240, -170, 300, -0.11]
    hi = [yaw + 0.75, 0.55, 200, 240, 170, 850, 0.11]
    fit = least_squares(
        residual, guess, bounds=(lo, hi), loss="soft_l1", f_scale=2.5, max_nfev=45
    )
    error = np.abs(fit.fun[: D.shape[1]]).mean()
    return View(number, fit.x, target, float(error))


def controls(car):
    h = car["height"]
    floor = max(car["arch"] * 2 + 0.04, 0.55 * h)
    if h - floor < 0.2:
        raise ValueError("Insufficient room above the axles")
    return {"length": car["length"], "width": car["width"], "height": h, "floor": floor}


def weights(points, space):
    # The same smooth displacement field applies to adjacent meshes. Freeze
    # everything below the belt region, including tyres and suspension.
    x, y, z = points.T
    t = np.clip((x / space["length"] + 0.5) * (STATIONS - 1), 0, STATIONS - 1)
    u = np.clip((y - space["floor"]) / (space["height"] - space["floor"]), 0, 1)

    def smooth(a):
        return a * a * (3 - 2 * a)

    w = (
        smooth(np.clip(1 - np.abs(t[:, None] - np.arange(STATIONS)), 0, 1))
        * smooth(u)[:, None]
    )
    return w, w * np.clip(2 * z / space["width"], -1, 1)[:, None]


def warp(points, basis, offsets):
    out = points.copy()
    out[:, 1] += basis[0] @ offsets[:STATIONS]
    out[:, 2] += basis[1] @ offsets[STATIONS:]
    return out


def surface(points):
    return points[ConvexHull(points).vertices]


def split(views):
    good = [v for v in views if v.error <= 4]
    if len(good) < 12:
        raise ValueError("Fewer than 12 calibrated silhouettes")

    # Reserve one view per observed octant for training. Taking every
    # fourth frame can withhold the only view of one side on a slow orbit.
    def angle(v):
        return v.pose[0] % (2 * np.pi)

    def distance(a, b):
        return abs((a - b + np.pi) % (2 * np.pi) - np.pi)

    def sector(v):
        return round(angle(v) * 4 / np.pi) % 8

    def sectors(rows):
        return {sector(v) for v in rows}

    keep = {
        min(
            (v for v in good if sector(v) == s),
            key=lambda v: distance(angle(v), s * np.pi / 4),
        )
        for s in sectors(good)
    }
    pool = [v for v in good if v not in keep]
    test = []
    while len(test) < len(good) // 4 and pool:

        def separation(v):
            near = min(distance(angle(v), angle(t)) for t in good if t != v)
            spread = min((distance(angle(v), angle(t)) for t in test), default=0)
            return spread + near

        v = max(pool, key=separation)
        pool.remove(v)
        if all(distance(angle(v), angle(t)) > np.deg2rad(4) for t in good if t != v):
            test.append(v)
    train = [v for v in good if v not in test]
    if (
        not {0, 2, 4, 6} <= sectors(train)
        or len(sectors(train)) < 6
        or len(sectors(test)) < 3
    ):
        raise ValueError("Insufficient independent directions")
    return train, test


def errors(points, rows):
    p = surface(points)
    return np.array(
        [np.abs(support(project(p, v.pose)) - v.target).mean() for v in rows]
    )


def regression(points, space, train, planes=None):
    # Only the training views influence the displacement coefficients. Recompute
    # the support points after the first solve in case a vertex moved past them.
    center = np.array([0, space["height"] / 2, 0])
    offsets = np.zeros(2 * STATIONS)
    basis = weights(points, space)
    for _ in range(2):
        moved = warp(points, basis, offsets)
        indices = ConvexHull(moved).vertices
        p = points[indices]
        small = weights(p, space)

        def residual(x, p=p, small=small):
            fitted = warp(p, small, x) - center
            loss = [support(project(fitted, v.pose)) - v.target for v in train]
            if planes is not None:
                loss.append(planes[0] @ x - planes[1])
            # Damping and neighbouring stations discourage distortions from
            # small mask errors, foreshortening, shadows and highlights.
            return np.concatenate(
                [*loss, x / 0.012, np.diff(x.reshape(2, -1)).ravel() / 0.008]
            )

        offsets = least_squares(
            residual,
            offsets,
            bounds=(-LIMIT, LIMIT),
            loss="soft_l1",
            f_scale=2,
            max_nfev=16,
        ).x
    return warp(points, basis, offsets), offsets


def fold_count(before, after, faces):
    def normals(v):
        p = v[faces]
        return np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])

    a, b = normals(before), normals(after)
    return int(np.sum((np.sum(a * a, axis=1) > 1e-16) & (np.sum(a * b, axis=1) <= 0)))


def evaluate(before, after, rows):
    old = errors(before, rows)
    new = errors(after, rows)
    return {
        "before": float(old.mean()),
        "after": float(new.mean()),
        "n": len(rows),
        "improved": int(np.sum(new < old)),
        "worstChange": float((new - old).max()),
    }


def passes(test, folds):
    return (
        folds == 0
        and test["after"] < 0.98 * test["before"]
        and test["improved"] > test["n"] / 2
        and test["worstChange"] <= 0.3
    )
