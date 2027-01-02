"""Bind reviewed walkarounds to immutable image lists and reuse pinned predictions."""

import argparse
import hashlib
import json
import re
from pathlib import Path

import cv2

if __package__:
    from . import estimate, fit, shape, visibility
    from .harvest import save
else:
    import estimate
    import fit
    import shape
    import visibility
    from harvest import save


def get_source(photo, run, job):
    key = str(job["capture"])
    source = run / "raw" if (run / "raw" / key / "views.json").exists() else photo
    file = source / key / "views.json"
    if hashlib.sha256(file.read_bytes()).hexdigest() != job["viewsHash"]:
        raise ValueError("Changed image list")
    return source


def poses_for(job, meta, points, source, screen, detector):
    key = str(job["capture"])
    if (screen / (key + ".json")).exists():
        record = json.loads((screen / (key + ".json")).read_text())
        if record["hash"] != job["viewsHash"] or record["capture"] != job["capture"]:
            raise ValueError("Screen belongs to another walkaround")
        r = next((r for r in record["results"] if r["id"] == job["id"]), None)
        if not r or r["geometryHash"] != meta["geometryHash"] or not r["ready"]:
            raise ValueError("Re-screen the correct rig or choose another capture")
        if set(r["train"]) & set(r["test"]) or set(r["train"] + r["test"]) != set(
            r["selected"]
        ):
            raise ValueError("Invalid frame split")
        return [
            {**v, "split": "train" if v["view"] in r["train"] else "test"}
            for v in r["cameras"]
            if v["view"] in r["selected"]
        ]
    _, views = fit.cameras(detector, source / key, job, shape.surface(points))
    train, test = shape.split(views)
    return [
        {
            "view": v.number,
            "pose": v.pose.tolist(),
            "error": v.error,
            "split": "train" if v in train else "test",
        }
        for v in train + test
    ]


def prepare(photo, weights, run, selection, out):
    jobs = json.loads(selection.read_text())
    captures = (
        json.loads((photo / "captures.json").read_text())
        if (photo / "captures.json").exists()
        else {}
    )
    if len({j["id"] for j in jobs}) != len(jobs):
        raise ValueError("Duplicate base")
    detector, depth = estimate.photo_models(photo, weights)
    parts = cv2.dnn.readNetFromONNX(
        estimate.check(weights / "parts.onnx", estimate.PARTS)
    )
    cache = run / "predictions"
    cache.mkdir(exist_ok=True)
    rows = []
    for job in jobs:
        key = job["id"]
        if not re.fullmatch(r"[a-z0-9_-]+", key):
            raise ValueError("Bad vehicle ID")
        meta, points, _ = visibility.read(run / "rigs", key)
        used = set()
        sources = []
        for item in [job] + ([job["confirmation"]] if "confirmation" in job else []):
            if type(item["capture"]) is not int or item["capture"] < 0:
                raise ValueError("Bad capture")
            capture = item["capture"]
            source = get_source(photo, run, item)
            manifest = fit.validate(item, meta, captures, source / str(capture))
            hashes = {f["sha256"] for f in manifest["frames"]}
            if used & hashes:
                raise ValueError("Confirmation repeats the same photographs")
            used.update(hashes)
            poses = poses_for(item, meta, points, source, run / "screen", detector)
            selected = {p["view"] for p in poses}
            if len(selected) != len(poses) or not selected <= {
                r["view"] for r in manifest["frames"]
            }:
                raise ValueError("Unknown or duplicate view")
            estimate.predict_capture(
                source, cache, parts, depth, detector, item, selected
            )
            sources.append(
                {
                    "id": key,
                    "capture": capture,
                    "viewsHash": item["viewsHash"],
                    "license": manifest["license"],
                    "source": manifest["source"],
                    "evidence": item["evidence"],
                    "poses": poses,
                }
            )
        rows.append(
            {
                "id": key,
                "hash": meta["hash"],
                "geometryHash": meta["geometryHash"],
                "sources": sources,
            }
        )
        print(key, [v["capture"] for v in sources], flush=True)
    save(out, json.dumps(rows, allow_nan=False).encode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("photo", "weights", "run", "selection", "out"):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    prepare(args.photo, args.weights, args.run, args.selection, args.out)
