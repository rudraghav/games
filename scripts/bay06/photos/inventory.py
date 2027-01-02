"""Project part estimates onto the actual visible triangles of every decoded rig."""

import argparse
import csv
import json
import re
from pathlib import Path

import cv2
import numpy as np

if __package__:
    from . import depth, estimate, visibility
else:
    import depth
    import estimate
    import visibility


def align(p, f, mask, alpha):
    def attempt(m):
        pose, error = visibility.align_preview(p, m)
        projected = visibility.project(p, pose)
        _, owner = visibility.raster(projected, f)
        hit = owner >= 0
        iou = float(np.logical_and(m, hit).sum() / np.logical_or(m, hit).sum())
        return iou, error, pose, owner

    result = attempt(mask)
    # Some early previews include a semi-transparent shadow on the floor.
    if result[0] < 0.94:
        other = attempt((alpha > 245).astype(np.uint8))
        if other[0] > result[0]:
            result = other
    return result


def review(model, folder, rigs):
    if not re.fullmatch(r"[a-z0-9_-]+", model):
        raise ValueError("Invalid model")
    data, p, f = visibility.read(rigs, model)
    if data["car"]["id"] != model:
        raise ValueError("Mismatched body")
    source = Path("apps/bay06/public/cars") / (model + ".png")
    raw = source.read_bytes()
    with np.load(folder / "stock" / (model + ".npz"), allow_pickle=False) as d:
        if str(d["key"]) != estimate.identity(raw, "rig"):
            raise ValueError("Wrong stock image")
        labels, confidence, mask = d["labels"], d["confidence"], d["mask"]
    rgba = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_UNCHANGED)
    if rgba.shape != (270, 480, 4):
        raise ValueError("Unexpected catalogue dimensions")
    alpha = np.zeros_like(mask)
    alpha[60:420] = cv2.resize(rgba[:, :, 3], (640, 360), interpolation=cv2.INTER_AREA)
    iou, error, pose, owner = align(p, f, mask, alpha)
    row = {
        "id": model,
        "geometryHash": data["geometryHash"],
        "pose": pose.tolist(),
        "iou": iou,
        "error": error,
        "parts": {},
    }
    if iou < 0.94 or error > 2.5:
        row["status"] = "alignment"
        return row, None
    lab, visible = depth.ballots(owner, labels, confidence, len(f))
    grouped = np.zeros(len(f), np.uint32)
    for j, node in enumerate(data["nodes"]):
        grouped[node["first"] : node["end"]] = j
    # Record the source node with the most visible support, even for a
    # merged paint buffer. A detector vote can never authorise a mesh cut.
    for idx in np.unique(lab):
        if not idx:
            continue
        tri = np.flatnonzero(lab == idx)
        selected = (labels == idx) & (owner >= 0) & (confidence >= 128)
        y, x = np.nonzero(selected)
        if len(y) < 65 or len(tri) < 2:
            continue
        votes = np.bincount(grouped[owner[selected]])
        winner = votes.argmax()
        name = estimate.NAMES[idx]
        row["parts"][name] = {
            "triangles": len(tri),
            "pixels": len(y),
            "node": data["nodes"][winner]["name"],
            "fraction": float(votes[winner] / len(y)),
            "center": [float(np.mean(x)), float(np.mean(y))],
        }
    row["status"] = "candidate" if row["parts"] else "no-votes"
    row["visibleTriangles"] = int(visible.sum())
    return row, lab


def coverage(catalogue, rows, path):
    by_id = {r["id"]: r for r in rows}
    fields = [
        "choice",
        "base",
        "type",
        "status",
        "silhouetteIoU",
        "supportErrorPx",
        "parts",
        *estimate.NAMES[1:],
    ]
    if len(by_id) != len(catalogue["cars"]):
        raise ValueError("Partial inventory")
    with path.open("x", newline="") as out:
        w = csv.writer(out, lineterminator="\n")
        w.writerow(fields)
        for c in catalogue["cars"] + catalogue["variants"]:
            model = c.get("base", c["id"])
            row = by_id[model]
            w.writerow(
                [
                    c["id"],
                    model,
                    "trim" if "base" in c else "body",
                    row["status"],
                    round(row["iou"], 4),
                    round(row["error"], 3),
                    len(row["parts"]),
                    *(
                        row["parts"].get(key, {}).get("triangles", 0)
                        for key in estimate.NAMES[1:]
                    ),
                ]
            )


def audit(work, output, rigs=None):
    cv2.setNumThreads(1)
    rigs = rigs or work / "rigs"
    catalogue = json.loads((rigs / "catalogue.json").read_text())
    output.mkdir(exist_ok=False)
    rows = []
    for i, car in enumerate(catalogue["cars"]):
        record, faces = review(car["id"], work, rigs)
        rows.append(record)
        if faces is not None:
            np.savez_compressed(
                output / (car["id"] + ".npz"),
                label=faces,
                geometryHash=record["geometryHash"],
            )
        if (i + 1) % 50 == 0:
            print(i + 1, flush=True)
    (output / "inventory.json").write_text(json.dumps(rows, allow_nan=False))
    coverage(catalogue, rows, output / "coverage.csv")
    print(
        len(rows), "bodies", sum(bool(r["parts"]) for r in rows), "with part candidates"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    audit(args.work, args.output)
