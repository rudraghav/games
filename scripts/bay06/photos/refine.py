"""Transfer multi-camera depth to editable meshes with fixed triangle order and hard points."""

import argparse
import json
import re
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import minimize

if __package__:
    from . import depth, fit, orbits, shape, visibility
else:
    import depth
    import fit
    import orbits
    import shape
    import visibility


@dataclass
class Observation:
    view: shape.View
    # Disparities at pixels of the eroded common foreground. Preserve the
    # original registration for every subsequent comparison.
    y: np.ndarray
    x: np.ndarray
    target: np.ndarray
    reference: np.ndarray
    owner: np.ndarray
    noise: float


def observe(p, f, view, relative, mask):
    reference, owner = visibility.raster(visibility.project(p, view.pose), f)
    match = depth.registration(relative, reference, mask)
    if match is None:
        return None
    target, valid, _, noise = match
    y, x = np.nonzero(valid)
    return Observation(view, y, x, target[y, x], reference[y, x], owner[y, x], noise)


def constraints(p, f, space, obs):
    # Back-project the camera ray twice. The component of the mismatch
    # normal to the visible source triangle is a linear displacement target.
    center = np.array([0, space["height"] * 0.5, 0])
    xy = np.column_stack((obs.x, obs.y))
    stock = visibility.backproject(xy, obs.reference, obs.view.pose)
    target = visibility.backproject(xy, obs.target, obs.view.pose)
    tri = f[obs.owner]
    a = p[tri[:, 0]]
    normal = np.cross(p[tri[:, 1]] - a, p[tri[:, 2]] - a)
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    delta = np.sum((target - stock) * normal, axis=1)
    toward = visibility.axes(obs.view.pose)[1]
    # Reject glancing, badly occluded, or locked surface samples.
    indices = np.flatnonzero(
        (np.abs(normal @ toward) > 0.38)
        & (np.abs(delta) < 0.24)
        & (stock[:, 1] + center[1] > space["floor"] + 0.025)
    )
    if len(indices) < 50:
        return None
    ix = indices[np.linspace(0, len(indices) - 1, min(240, len(indices)), dtype=int)]
    # Interpolate the same basis that the game evaluates at vertices.
    # This matters for low-poly roofs represented by a few broad triangles.
    u = p[tri[ix, 1]] - a[ix]
    v = p[tri[ix, 2]] - a[ix]
    w = stock[ix] - a[ix]
    n = normal[ix]

    def triple(x, y):
        return np.sum(np.cross(x, y) * n, axis=1)

    denom = triple(u, v)
    b = triple(w, v) / denom
    c = triple(u, w) / denom
    bary = np.column_stack((1 - b - c, b, c))
    coords = p[tri[ix].ravel()] + center
    y, z = shape.weights(coords, space)

    def interpolate(values):
        return (bary[:, :, None] * values.reshape(len(ix), 3, -1)).sum(axis=1)

    design = np.column_stack((interpolate(y) * n[:, 1:2], interpolate(z) * n[:, 2:3]))
    # One view has 64 silhouette samples. Dense pixels within a single
    # depth map are correlated and must not overwhelm that evidence.
    scale = np.sqrt(64 / len(ix)) / max(0.042, obs.noise)
    return design * scale, delta[ix] * scale


def collect(photo, run, source, p, f):
    root = orbits.get_source(photo, run, source)
    rows = source["poses"]
    if len({r["view"] for r in rows}) != len(rows):
        raise ValueError("Duplicate view")
    views = []
    measurements = {}
    for r in rows:
        pose = np.asarray(r["pose"], dtype=float)
        if (
            r["split"] not in ("train", "test")
            or pose.shape != (7,)
            or not np.isfinite(pose).all()
        ):
            raise ValueError("Invalid pose or split")
        mask, relative, _, _ = depth.read_frame(
            root, run / "predictions", source, r["view"]
        )
        contour = max(
            cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0],
            key=cv2.contourArea,
        )[:, 0, :]
        v = shape.View(r["view"], pose, shape.support(contour), r["error"])
        views.append(v)
        obs = observe(p, f, v, relative, mask)
        if obs is not None:
            measurements[v.number] = obs
    train = [v for v, r in zip(views, rows, strict=True) if r["split"] == "train"]
    test = [v for v, r in zip(views, rows, strict=True) if r["split"] == "test"]
    if (
        len(train) < 9
        or len(test) < 3
        or not {0, 2, 4, 6} <= sectors(train)
        or len(sectors(test)) < 3
    ):
        raise ValueError("Insufficient views for an independent test")
    return train, test, measurements


def sectors(views):
    return {round(v.pose[0] * 4 / np.pi) % 8 for v in views}


def scores(p, silhouette, updated, f, views, measurements):
    checks = []
    for view in views:
        obs = measurements.get(view.number)
        if obs is None:
            continue

        def sample(points, cam=obs):
            disp = visibility.raster(visibility.project(points, cam.view.pose), f)[0]
            return disp[cam.y, cam.x]

        old = sample(silhouette)
        new = sample(updated)
        common = np.isfinite(old) & np.isfinite(new)
        if np.mean(common) < 0.98:
            raise ValueError("Lost depth coverage")

        def error(disparity, valid=common, truth=obs.target):
            return float(np.mean(np.abs(1 / disparity[valid] - 1 / truth[valid])))

        checks.append(
            {
                "view": view.number,
                "before": error(obs.reference),
                "silhouette": error(old),
                "after": error(new),
            }
        )
    summary = shape.evaluate(p, updated, views)
    summary["depth"] = checks
    if checks:
        for key in ("before", "after", "silhouette"):
            summary[key + "Depth"] = float(np.mean([r[key] for r in checks]))
    return summary


def qualifies(metrics, folds):
    return bool(
        shape.passes(metrics, folds)
        and len(metrics["depth"]) >= 3
        and metrics["afterDepth"] < metrics["beforeDepth"]
        and metrics["afterDepth"] < metrics["silhouetteDepth"]
    )


def safe_warp(original, f, space, offsets):
    basis = shape.weights(original, space)

    def cross(p, faces):
        a = p[faces[:, 0]]
        return np.cross(p[faces[:, 1]] - a, p[faces[:, 2]] - a)

    old = cross(original, f)
    norm = np.sum(old * old, axis=1)
    wanted = offsets / shape.LIMIT
    candidate = wanted.copy()
    active = np.array([], int)
    # Constrain just the threatened triangles. Shrinking every station to
    # accommodate one narrow window seam can erase a valid opposite-side fit.
    for attempt in range(7):
        new = (
            shape.warp(original, basis, candidate * shape.LIMIT)
            .astype(np.float32)
            .astype(float)
        )
        projected = np.sum(old * cross(new, f), axis=1)
        risky = np.flatnonzero((norm > 1e-16) & (projected < 0.12 * norm))
        if not len(risky):
            return new, candidate * shape.LIMIT, attempt
        active = np.union1d(active, risky)
        vertices, indices = np.unique(f[active].ravel(), return_inverse=True)
        samples = original[vertices]
        small = shape.weights(samples, space)
        threatened = indices.reshape(-1, 3)
        # Each edge is affine in the controls. Supply its exact derivative
        # to avoid finite-difference cancellation on very thin trim faces.
        jac = np.zeros((len(samples), len(wanted), 3))
        jac[:, : shape.STATIONS, 1] = small[0] * shape.LIMIT
        jac[:, shape.STATIONS :, 2] = small[1] * shape.LIMIT
        a, b, c = threatened.T
        du, dv = jac[b] - jac[a], jac[c] - jac[a]
        project = old[active] / norm[active, None]

        def gradient(
            x, src=samples, weights=small, faces=threatened, us=du, vs=dv, axis=project
        ):
            pts = shape.warp(src, weights, x * shape.LIMIT)
            i, j, k = faces.T
            u, v = (pts[j] - pts[i])[:, None, :], (pts[k] - pts[i])[:, None, :]
            return np.einsum("ijk,ik->ij", np.cross(us, v) + np.cross(u, vs), axis)

        def area(x, src=samples, weights=small, faces=threatened, ids=active):
            updated = shape.warp(src, weights, x * shape.LIMIT)
            return np.sum(old[ids] * cross(updated, faces), axis=1) / norm[ids] - 0.25

        solution = minimize(
            lambda x: np.sum((x - wanted) ** 2),
            np.zeros_like(wanted),
            jac=lambda x: 2 * (x - wanted),
            bounds=[(-1, 1)] * len(wanted),
            constraints={"type": "ineq", "fun": area, "jac": gradient},
            method="SLSQP",
            options={"maxiter": 80, "ftol": 1e-10},
        )
        if not solution.success:
            break
        candidate = solution.x
    raise ValueError("Cannot preserve face orientation")


def solve(photo, run, row, out):
    key = row["id"]
    if not re.fullmatch(r"[a-z0-9_-]+", key):
        raise ValueError("Unsafe model ID")
    meta, p, f = visibility.read(run / "rigs", key)
    if (
        any(row[k] != meta[k] for k in ("hash", "geometryHash"))
        or meta["car"]["id"] != key
    ):
        raise ValueError("Re-exported rig")
    sources = row["sources"]
    if len(sources) not in (1, 2) or any(src["id"] != key for src in sources):
        raise ValueError("Mismatched sources")
    if len({s["capture"] for s in sources}) != len(sources):
        raise ValueError("Repeated capture")
    space = shape.controls(meta["car"])
    center = np.array([0, space["height"] * 0.5, 0])
    original = p + center
    for node in meta["nodes"]:
        if node["parent"].startswith("wheel_"):
            end = node["start"] + node["count"]
            space["floor"] = max(
                space["floor"], float(original[node["start"] : end, 1].max()) + 0.001
            )
    if space["height"] - space["floor"] < 0.2:
        raise ValueError("Insufficient unlocked body")
    train, test, measurements = collect(photo, run, sources[0], p, f)
    views = []
    planes = []
    for v in train:
        if v.number not in measurements:
            continue
        value = constraints(p, f, space, measurements[v.number])
        if value is None:
            continue
        planes.append(value)
        views.append(v)
    if len(planes) < 5 or len(sectors(views)) < 4:
        raise ValueError("Insufficient registered directions")
    system = tuple(np.concatenate(group) for group in zip(*planes, strict=True))
    # Identical regularisation and camera split, with and without depth.
    _, base = shape.regression(original, space, train)
    silhouette, _, _ = safe_warp(original, f, space, base)
    _, offsets = shape.regression(original, space, train, system)
    new, offsets, reductions = safe_warp(original, f, space, offsets)
    fixed = original[:, 1] <= space["floor"]
    if not np.array_equal(original[fixed], new[fixed]):
        raise ValueError("Locked vertices moved")
    folds = shape.fold_count(original, new, f)
    training = shape.evaluate(p, new - center, train)
    held = scores(p, silhouette - center, new - center, f, test, measurements)
    accepted = qualifies(held, folds) and training["after"] < training["before"]
    independent = None
    if len(sources) > 1:
        first, last, other = collect(photo, run, sources[1], p, f)
        independent = scores(
            p, silhouette - center, new - center, f, first + last, other
        )
        accepted = accepted and qualifies(independent, folds)
    change = np.linalg.norm(new - original, axis=1)
    result = {
        "id": key,
        "hash": meta["hash"],
        "geometryHash": meta["geometryHash"],
        "space": space,
        "offsets": offsets.tolist(),
        "folds": folds,
        "reductions": reductions,
        "training": training,
        "test": held,
        "independent": independent,
        "accepted": bool(accepted),
        "captures": [s["capture"] for s in sources],
        "licenses": [s["license"] for s in sources],
        "registered": len(views),
        "points": len(system[1]),
        "vertices": len(p),
        "faces": len(f),
        "locked": int(fixed.sum()),
        "moved": int((change > 0.0001).sum()),
        "peak": float(change.max()),
        "deltaFromSilhouette": float(np.max(np.linalg.norm(new - silhouette, axis=1))),
    }
    if accepted:
        fit.save_mesh(out / (key + ".fit.obj"), new, f, meta)
    return result


def batch(photo, run, manifest, out):
    rows = json.loads(manifest.read_text())
    if len({row["id"] for row in rows}) != len(rows):
        raise ValueError("Duplicate base")
    out.mkdir(exist_ok=False)
    results = []
    for row in rows:
        try:
            result = solve(photo, run, row, out)
        except (ValueError, KeyError, OSError) as e:
            result = {"id": row["id"], "accepted": False, "error": str(e)}
        results.append(result)
        print(
            row["id"],
            result["accepted"],
            result.get("error", result.get("moved")),
            flush=True,
        )
    with (out / "report.json").open("x") as stream:
        json.dump(
            {"version": 1, "researchOnly": True, "method": "depth", "results": results},
            stream,
            indent=2,
            allow_nan=False,
        )
    if any("error" in row for row in results):
        raise SystemExit("Check failed sources")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("photo", "run", "manifest", "out"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    batch(args.photo, args.run, args.manifest, args.out)
