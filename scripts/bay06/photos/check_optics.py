"""Check a predicted light mask against the actual separated stock glass."""

import argparse
import json
from pathlib import Path

import cv2
import numpy as np

if __package__:
    from . import estimate, visibility
else:
    import estimate
    import visibility


def compare(labels, confidence, owner, ids, part):
    # The detector tends to outline the whole housing. Measure support for
    # the smaller separated glass, not just agreement between centroids.
    seen = (owner >= 0) & ids[owner.clip(0)]
    predicted = (
        (labels == estimate.NAMES.index(part)) & (confidence >= 128) & (owner >= 0)
    )
    a, b = int(seen.sum()), int(predicted.sum())
    shared = int((seen & predicted).sum())
    if a < 40:
        status = "not-visible"
    elif b < 40:
        status = "no-mask"
    elif shared / a >= 0.55 and shared / b >= 0.25:
        status = "corroborated"
    else:
        status = "review"
    return {
        "status": status,
        "visiblePixels": a,
        "maskPixels": b,
        "intersection": shared,
    }


def check(work, inventory, rigs, out):
    cv2.setNumThreads(1)
    rows = {r["id"]: r for r in json.loads(inventory.read_text())}
    results = []
    for file in sorted(rigs.glob("*.bin")):
        key = file.stem
        row = rows[key]
        data, p, f = visibility.read(rigs, key)
        if data["car"]["id"] != key or row["geometryHash"] != data["geometryHash"]:
            raise ValueError("Wrong vehicle")
        image = (Path("apps/bay06/public/cars") / (key + ".png")).read_bytes()
        with np.load(work / "stock" / (key + ".npz"), allow_pickle=False) as pred:
            if str(pred["key"]) != estimate.identity(image, "rig"):
                raise ValueError("Stale mask")
            labels, confidence, mask = pred["labels"], pred["confidence"], pred["mask"]
        _, owner = visibility.raster(visibility.project(p, row["pose"]), f)
        iou = float(
            np.logical_and(mask, owner >= 0).sum()
            / np.logical_or(mask, owner >= 0).sum()
        )
        for name, part in (
            ("headlight_recovered", "frontLight"),
            ("taillight_recovered", "rearLight"),
        ):
            ids = np.zeros(len(f), bool)
            for node in data["nodes"]:
                if node["name"] == name:
                    ids[node["first"] : node["end"]] = True
            if not ids.any():
                continue
            result = (
                {"status": "alignment"}
                if row["status"] == "alignment" or iou < 0.94
                else compare(labels, confidence, owner, ids, part)
            )
            results.append(
                {
                    "id": key,
                    "part": part,
                    "geometryHash": data["geometryHash"],
                    **result,
                }
            )
    if not results:
        raise ValueError("No recovered lamps in input")
    with out.open("x") as stream:
        json.dump(results, stream, indent=2, allow_nan=False)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("work", "inventory", "rigs", "out"):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    check(args.work, args.inventory, args.rigs, args.out)
