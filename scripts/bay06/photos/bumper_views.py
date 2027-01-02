"""Cast calibrated bumper-mask samples into stock and combined custom assemblies."""

import argparse
import json
import re
import subprocess
from pathlib import Path

import cv2
import numpy as np

if __package__:
    from . import details, surface, visibility
else:
    import details
    import surface
    import visibility


def targets(meta, trim):
    if not trim:
        return surface.roles(meta) == surface.PAINT
    selected = np.zeros(meta["triangles"], bool)
    for node in meta["nodes"]:
        if node.get("lens") in ("front", "rear"):
            continue
        if node["name"].startswith(("trim_", "chrome_", "grille", "grill_")):
            selected[node["first"] : node["end"]] = True
    return selected


def probes(cam, selected, car):
    screen, toward = visibility.axes(cam.pose)
    scale, tx, ty, focal = cam.pose[2:6]
    shift = np.array([0, car["height"] / 2, 0])
    eye = toward * focal / scale - screen @ np.array([tx, ty]) / scale + shift
    for end, code, sign in [("front", 5, -1), ("rear", 1, 1)]:
        if toward[0] * sign < 0.5:
            continue
        mask = cam.trusted & cam.valid & selected[cam.owners] & (cam.labels == code)
        clearance = cv2.distanceTransform(mask.astype(np.uint8), cv2.DIST_L2, 5)
        y, x = np.nonzero(clearance >= 2.5)
        if not len(x):
            continue
        points = (
            visibility.backproject(
                np.column_stack((x, y)), cam.disparity[y, x], cam.pose
            )
            + shift
        )
        # Divide each mask in car coordinates. Body-colour overhangs above
        # most bumpers and tyres or shadow below them would bias the sample.
        valid = (
            (points[:, 0] * sign > car["length"] * 0.32)
            & (points[:, 1] > 0.12)
            & (points[:, 1] < car["height"] * 0.52)
        )
        bands = np.digitize(points[:, 2] / car["width"], [-0.28, -0.1, 0.1, 0.28])
        samples = []
        for band in range(5):
            ranks = clearance[y, x] * (valid & (bands == band))
            for _ in range(3):
                i = int(ranks.argmax())
                if ranks[i] < 2.5:
                    break
                samples.append(
                    {
                        "point": points[i].tolist(),
                        "band": band,
                        "xy": [int(x[i]), int(y[i])],
                    }
                )
                ranks = np.minimum(ranks, np.hypot(x - x[i], y - y[i]) * 0.45)
        if samples:
            yield {
                "end": end,
                "frame": cam.number,
                "eye": eye.tolist(),
                "samples": samples,
            }


def run(photo, bound, fresh, results, out, trim=False):
    details.private(out)
    cv2.setNumThreads(1)
    out.mkdir(exist_ok=False, parents=True)
    keys = []
    for row in json.loads((fresh / "angles.json").read_text()):
        key = row["id"]
        if not re.fullmatch("[a-z0-9_-]+", key) or key in keys:
            raise ValueError("Bad body")
        keys.append(key)
        source = row["source"]
        record = json.loads((results / (key + ".json")).read_text())
        meta, p, f = visibility.read(bound / "rigs", key)
        if (
            row != json.loads((fresh / (key + ".json")).read_text())
            or row["geometryHash"] != meta["geometryHash"]
            or not any(
                a["batch"] == "fresh" and a["viewsHash"] == source["viewsHash"]
                for a in record["attribution"]
            )
        ):
            raise ValueError("Different camera study")
        selected = targets(meta, trim)
        views = []
        for v in source["poses"]:
            if v["split"] != "test":
                raise ValueError("Reserve views only")
            cam = surface.frame(photo, fresh, source, v, p, f)
            for view in probes(cam, selected, meta["car"]):
                h, w = cv2.imread(str(cam.path)).shape[:2]
                views.append({**view, "path": str(cam.path), "image": [w, h]})
        doc = {k: record[k] for k in ["id", "geometryHash", "hash", "attribution"]}
        doc["views"] = views
        doc["surface"] = "trim" if trim else "paint"
        (out / (key + ".json")).write_text(json.dumps(doc, allow_nan=False))
    result = subprocess.run(
        [
            "node",
            str(Path(__file__).with_name("rig.mjs")),
            str(out / "rigs"),
            "--bumpers",
            *keys,
        ],
        check=True,
        stdout=subprocess.PIPE,
        text=True,
        timeout=900,
    )
    rows = [json.loads(s) for s in result.stdout.splitlines()]
    if [r["id"] for r in rows] != keys:
        raise ValueError("Incomplete bumper checks")
    (out / "report.json").write_text(json.dumps(rows, allow_nan=False))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    for k in ["photo", "bound", "fresh", "results", "out"]:
        p.add_argument(k, type=Path)
    p.add_argument(
        "--trim", action="store_true", help="Sample imported trim and chrome separately"
    )
    a = p.parse_args()
    run(a.photo, a.bound, a.fresh, a.results, a.out, a.trim)
