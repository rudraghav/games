"""Collect previously unused angles of a reviewed orbit for a new camera test."""

import argparse
import hashlib
import json
from pathlib import Path
from threading import local

import cv2
import numpy as np

if __package__:
    from . import (
        boundaries,
        details,
        estimate,
        frames,
        harvest,
        orbits,
        screen,
        shape,
        vision,
    )
else:
    import boundaries
    import details
    import estimate
    import frames
    import harvest
    import orbits
    import screen
    import shape
    import vision

# Both flanks, quarter views and near head-on views of each lamp pair.
HEADINGS = (65, 115, 245, 295, 83, 97, 263, 277, 8, 172, 352, 188)


def select(poses, available, used, n):
    ordered = sorted(poses, key=lambda q: q["view"])
    ids = np.array([q["view"] for q in ordered])
    yaw = np.unwrap([q["pose"][0] for q in ordered])
    if len(ids) < 2 or np.min(np.diff(ids)) <= 0 or not np.isfinite(yaw).all():
        raise ValueError("Bad camera order")
    options = {}
    for j in sorted(set(available) - set(used)):
        k = int(np.searchsorted(ids, j))
        if (
            k == 0
            or k == len(ids)
            or ids[k] - ids[k - 1] > 16
            or abs(yaw[k] - yaw[k - 1]) > 1.4
        ):
            continue
        options[j] = float(np.interp(j, ids, yaw))
    picked = {}
    for target in HEADINGS[:n]:
        near = sorted(options, key=lambda j: -np.cos(options[j] - np.deg2rad(target)))
        for j in near:
            if np.cos(options[j] - np.deg2rad(target)) < np.cos(np.deg2rad(17)):
                break
            if any(
                np.cos(options[j] - a) > np.cos(np.deg2rad(7)) for a in picked.values()
            ):
                continue
            picked[j] = options.pop(j)
            break
    return picked


def lock(path, data):
    if path.exists():
        if json.loads(path.read_text()) != data:
            raise ValueError("Changed acquisition. Choose an unused directory.")
    else:
        harvest.save(path, json.dumps(data, allow_nan=False).encode())


def run(photo, weights, bound, output, batches, only, n):
    details.private(output)
    cv2.setNumThreads(1)
    alljobs = [
        (path, j) for path, file in batches for j in json.loads(file.read_text())
    ]
    if len({j["id"] for _, j in alljobs}) != len(alljobs) or set(only) - {
        j["id"] for _, j in alljobs
    }:
        raise ValueError("Ambiguous model")
    records = json.loads((photo / "captures.json").read_text())
    results = []
    detector, depth = estimate.photo_models(photo, weights)
    parts = cv2.dnn.readNetFromONNX(
        estimate.check(weights / "parts.onnx", estimate.PARTS)
    )
    cache = output / "predictions"
    cache.mkdir(exist_ok=True, parents=True)
    thread = local()
    for base, job in sorted(
        alljobs,
        key=lambda t: (t[1]["id"] not in ("toyc-hr", "kiasportagesl"), t[1]["id"]),
    ):
        key = job["id"]
        if only and key not in only:
            continue
        boundaries.verify_sources(
            photo, base, job, json.loads((base / "rigs" / (key + ".json")).read_text())
        )
        meta, p, _ = boundaries.current_geometry(base / "rigs", bound / "rigs", key)
        source = job["sources"][0]
        if source["source"] != frames.SOURCE or source["license"] != frames.LICENSE:
            continue
        capture = source["capture"]
        old = orbits.get_source(photo, base, source) / str(capture)
        before = json.loads((old / "views.json").read_text())["frames"]
        digests = {r["sha256"] for r in before}
        wanted = select(
            source["poses"],
            records[str(capture)]["views"],
            [r["view"] for r in before],
            n,
        )
        folder = output / "raw" / str(capture)
        folder.mkdir(exist_ok=True, parents=True)
        rows = []
        for number in sorted(wanted):
            item = harvest.fetch(output / "raw", capture, number, thread)
            if item and item["sha256"] not in digests:
                digests.add(item["sha256"])
                rows.append(item)
        manifest = folder / "views.json"
        lock(
            manifest,
            {
                "capture": capture,
                "frames": rows,
                "source": frames.SOURCE,
                "license": frames.LICENSE,
            },
        )
        new = {k: source[k] for k in ["source", "id", "capture", "license"]}
        new["viewsHash"] = hashlib.sha256(manifest.read_bytes()).hexdigest()
        poses = []
        hull = shape.surface(p)
        for i, _, c in vision.observations(detector, folder, None) if rows else []:
            quality = screen.quality(cv2.imread(str(folder / f"{i:02}.jpg")), c)
            if quality is None:
                continue
            v = shape.calibrate(hull, i, wanted[i], c)
            if v.error <= 4 and abs(v.pose[0] - wanted[i]) < 0.32:
                poses.append(
                    {
                        "view": i,
                        "split": "test",
                        "pose": v.pose.tolist(),
                        "error": float(v.error),
                    }
                )
        new["poses"] = poses
        estimate.predict_capture(
            output / "raw",
            cache,
            parts,
            depth,
            detector,
            new,
            {v["view"] for v in poses},
        )
        result = {
            "id": key,
            "source": new,
            "geometryHash": meta["geometryHash"],
            "previous": source["viewsHash"],
            "requested": len(wanted),
            "distinct": len(rows),
        }
        lock(output / (key + ".json"), result)
        results.append(result)
        print(key, len(rows), len(poses), flush=True)
    lock(output / "angles.json", results)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for k in ["photo", "weights", "bound", "out"]:
        parser.add_argument(k, type=Path)
    parser.add_argument("--batch", type=Path, nargs=2, action="append", required=True)
    parser.add_argument("--only", nargs="+", default=[])
    parser.add_argument("--views", type=int, choices=range(1, 13), default=8)
    a = parser.parse_args()
    run(a.photo, a.weights, a.bound, a.out, a.batch, a.only, a.views)
