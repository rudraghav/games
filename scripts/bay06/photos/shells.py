"""Rank existing disconnected shells by visible photo support before considering a cut."""

import numpy as np
from scipy import sparse

if __package__:
    from . import surface, visibility
else:
    import surface
    import visibility


def connected(points, triangles):
    # Mirror LampIslands.connected: coincident positions weld for discovery
    # only. Keep all separate UV corner indices in the editor geometry.
    _, ids = np.unique(points, axis=0, return_inverse=True)
    mapped = ids[triangles]
    graph = sparse.coo_matrix(
        (
            np.ones(mapped.size, np.uint8),
            (mapped.ravel(), mapped[:, [1, 2, 0]].ravel()),
        ),
        shape=(len(ids), len(ids)),
    )
    _, groups = sparse.csgraph.connected_components(graph, directed=False)
    return groups[mapped[:, 0]]


def groups(meta, p, f):
    records = []
    owners = np.zeros(len(f), np.int32)
    for node in meta["nodes"]:
        name = node["name"]
        if not name.startswith(
            ("headlight", "taillight", "glass_", "trim_", "lamp", "rear_lamp", "led_")
        ):
            continue
        first, end = node["first"], node["end"]
        vertices = p[node["start"] : node["start"] + node["count"]]
        tris = f[first:end] - node["start"]
        if len(tris) < 4 or len(vertices) > 60000:
            continue
        islands = connected(vertices, tris)
        order = islands.argsort(kind="stable")
        for tri in np.split(order, np.where(np.diff(islands[order]))[0] + 1):
            if not 2 <= len(tri) <= 10000:
                continue
            positions = vertices[tris[tri]].reshape(-1, 3)
            low, high = positions.min(axis=0), positions.max(axis=0)
            center = (low + high) * 0.5
            ext = high - low
            if (
                abs(center[0]) < 0.29 * meta["car"]["length"]
                or abs(center[2]) < 0.13 * meta["car"]["width"]
                or ext[1] < 0.024
                or ext[2] < 0.028
                or ext[0] > 0.79
                or ext[1] > 0.6
                or ext[2] > 0.74
            ):
                continue
            records.append(
                {
                    "node": name,
                    "seed": int(tri[0]),
                    "triangles": len(tri),
                    "end": "front" if center[0] < 0 else "rear",
                    "tagged": node.get("lens") in ("front", "rear"),
                    "center": center.tolist(),
                    "size": ext.tolist(),
                }
            )
            owners[first + tri] = len(records)
    return records, owners


def measure(cam, records, owners):
    valid = (cam.owners >= 0) & cam.valid
    ids = owners[cam.owners[valid]]
    codes = cam.labels[valid]
    n = len(records) + 1
    hits = np.bincount(ids, minlength=n)
    light = np.zeros(n, int)
    for end, code in [("front", 8), ("rear", 4)]:
        mask = codes == code
        support = np.bincount(ids[mask], minlength=n)
        which = [i for i, r in enumerate(records, 1) if r["end"] == end]
        light[which] = support[which]
    return hits[1:], light[1:]


def match(records, owners, frames):
    """Rank pairs with two independent camera votes on EACH side."""
    seen, hit = map(
        np.stack, zip(*(measure(v, records, owners) for v in frames), strict=True)
    )
    per_view = (hit >= 12) & (hit >= 0.42 * seen)
    independent = surface.angular_support(per_view, [v.pose[0] for v in frames])
    index = np.where(independent)[0]

    def candidates(a):
        mirrored = np.array(a["center"]) * [1, 1, -1]
        return [
            j
            for j in index
            if records[j]["node"] == a["node"]
            and records[j]["end"] == a["end"]
            and np.linalg.norm(mirrored - records[j]["center"]) < 0.045
            and np.linalg.norm(np.subtract(a["size"], records[j]["size"])) < 0.03
        ]

    result = []
    for i in index:
        a = records[i]
        if a["center"][2] <= 0:
            continue
        possible = candidates(a)
        if len(possible) != 1 or candidates(records[possible[0]]) != [i]:
            continue
        j = possible[0]
        pair = [int(i), int(j)]
        score = float(np.min(hit[:, pair].sum(axis=0) / seen[:, pair].sum(axis=0)))
        if score < 0.30:
            continue
        result.append(
            {
                "node": a["node"],
                "end": a["end"],
                "tagged": a["tagged"],
                "seeds": [r["seed"] for r in (a, records[j])],
                "triangles": a["triangles"] + records[j]["triangles"],
                "views": per_view[:, pair].sum(axis=0).tolist(),
                "score": score,
                "pixels": int(hit[:, pair].sum()),
                "groups": pair,
            }
        )
    return sorted(result, key=lambda r: r["pixels"] * r["score"], reverse=True)


def compare(record, hits):
    pair = record["groups"]
    visible, light = map(np.stack, zip(*hits, strict=True))
    count = visible[:, pair].sum(axis=0)
    support = light[:, pair].sum(axis=0)
    return {
        "visible": count.tolist(),
        "support": support.tolist(),
        "both": bool(np.all((support >= 12) & (support >= 0.42 * count))),
    }


def probes(cam, owners, pair, height, capture):
    """Reserve interior pixels across each lens for independent ray tests."""
    import cv2

    screen, toward = visibility.axes(cam.pose)
    scale, tx, ty, focal = cam.pose[2:6]
    shift = np.array([0, height / 2, 0])
    eye = toward * focal / scale - screen @ np.array([tx, ty]) / scale + shift
    code = 8 if pair["end"] == "front" else 4
    mask = cam.valid & (cam.owners >= 0) & (cam.labels == code)
    rows, cols = np.nonzero(mask)
    hits = owners[cam.owners[rows, cols]]
    for side, group in enumerate(pair["groups"]):
        seen = hits == group + 1
        if seen.sum() < 12:
            continue
        patch = np.zeros_like(mask, dtype=np.uint8)
        patch[rows[seen], cols[seen]] = 1
        clearance = cv2.distanceTransform(patch, cv2.DIST_L2, 5)
        y, x = np.nonzero(clearance >= 1.4)
        if len(x) < 3:
            continue
        # Choose spread-out rays before looking at the edited mesh. Avoid
        # points on a one-pixel outline shared with the neighbouring paint.
        ranks = clearance[y, x]
        selected = []
        for _ in range(6):
            i = int(ranks.argmax())
            if ranks[i] <= 0:
                break
            selected.append(i)
            ranks = np.minimum(ranks, np.hypot(x - x[i], y - y[i]))
        xy = np.column_stack((x[selected], y[selected]))
        z = cam.disparity[y[selected], x[selected]]
        xyz = visibility.backproject(xy, z, cam.pose) + shift
        yield {
            "capture": capture,
            "frame": cam.number,
            "side": side,
            "eye": eye.tolist(),
            "samples": xyz.tolist(),
        }
