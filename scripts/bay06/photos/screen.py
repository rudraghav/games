"""Rank image sets using actual segmentation, angular coverage and sharpness."""

import argparse
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np

if __package__:
    from . import frames, shape, visibility, vision
    from .harvest import save
else:
    import frames
    import shape
    import visibility
    import vision
    from harvest import save


def quality(image, contour):
    h, w = image.shape[:2]
    scale = min(640 / w, 480 / h)
    nw, nh = round(w * scale), round(h * scale)
    pts = np.rint((contour - [(640 - nw) // 2, (480 - nh) // 2]) / scale).astype(
        np.int32
    )
    x, y, bw, bh = cv2.boundingRect(pts)
    if min(x, y, w - x - bw, h - y - bh) < 2 or bw < 230 or bh < 115:
        return None
    # Compare high-frequency detail at a common apparent car width.
    grey = cv2.cvtColor(image[y : y + bh, x : x + bw], cv2.COLOR_BGR2GRAY)
    grey = cv2.resize(
        grey, (320, max(1, round(320 * bh / bw))), interpolation=cv2.INTER_AREA
    )
    mask = np.zeros(grey.shape, np.uint8)
    cv2.fillPoly(mask, [np.rint((pts - [x, y]) * 320 / bw).astype(np.int32)], 1)
    mask = cv2.erode(mask, np.ones((7, 7), np.uint8), borderValue=0).astype(bool)
    if mask.sum() < 600:
        return None
    clipped = float(np.mean((grey[mask] < 5) | (grey[mask] > 250)))
    sharp = float(np.std(cv2.Laplacian(grey, cv2.CV_32F)[mask]))
    if clipped > 0.40 or sharp < 2:
        return None
    return {"carPixels": bw, "sharpness": round(sharp, 3), "clipped": round(clipped, 4)}


def pick(candidates, limit=18):
    selected = []

    def score(v):
        a = v["pose"][0]
        gap = min(
            (abs((a - r["pose"][0] + np.pi) % (2 * np.pi) - np.pi) for r in selected),
            default=np.pi,
        )
        quality = (
            0.35 * min(1, v["sharpness"] / 25)
            + 0.3 * min(1, v["carPixels"] / 900)
            + 0.35 * (1 - v["error"] / 4)
            - v["clipped"]
        )
        return (gap >= np.deg2rad(6), min(gap, 0.95) + 0.21 * quality, quality)

    rows = [r for r in candidates if r["error"] <= 4]
    while rows and len(selected) < limit:
        best = max(rows, key=score)
        if not score(best)[0]:
            break
        selected.append(best)
        rows.remove(best)
    return sorted(selected, key=lambda r: r["view"])


def inspect(capture, folder, session):
    manifest = folder / "views.json"
    meta = json.loads(manifest.read_text())
    if (
        meta["capture"] != capture
        or meta["source"] != frames.SOURCE
        or meta["license"] != frames.LICENSE
        or len(meta["frames"]) > 48
    ):
        raise ValueError("Unexpected source")
    observed = []
    info = {}
    for n, angle, c in vision.observations(session, folder, None):
        im = cv2.imread(str(folder / f"{n:02}.jpg"))
        q = quality(im, c)
        if q is None:
            continue
        info[n] = q
        observed.append((n, angle, c))
    return observed, info


def rate(model, rigs, observed, info):
    meta, points, _ = visibility.read(rigs, model)
    result = {
        "id": model,
        "geometryHash": meta["geometryHash"],
        "usable": len(observed),
        "ready": False,
        "selected": [],
    }
    if len(observed) < 12:
        return {**result, "reason": "too few clear frames"}
    hull = shape.surface(points)
    angles = shape.initial_angles(hull, observed)
    poses = [
        shape.calibrate(hull, n, a, c)
        for (n, _, c), a in zip(observed, angles, strict=True)
    ]
    rows = [
        {**info[v.number], "view": v.number, "pose": v.pose.tolist(), "error": v.error}
        for v in poses
    ]
    chosen = pick(rows)
    result["selected"] = [r["view"] for r in chosen]
    result["sectors"] = len({round(r["pose"][0] * 4 / np.pi) % 8 for r in chosen})
    result["cameras"] = rows
    result["meanError"] = float(np.mean([v.error for v in poses]))
    try:
        train, test = shape.split([v for v in poses if v.number in result["selected"]])
    except ValueError as e:
        return {**result, "reason": str(e)}
    return {
        **result,
        "ready": True,
        "train": [v.number for v in train],
        "test": [v.number for v in test],
    }


def screen(raw, rigs, detector, out, plan_path=None):
    out.mkdir(exist_ok=True)
    session = vision.detector(detector)
    plan = json.loads((plan_path or raw / "plan.json").read_text())
    for capture in plan["pull"]:
        path = raw / str(capture)
        if not (path / "views.json").exists():
            continue
        digest = hashlib.sha256((path / "views.json").read_bytes()).hexdigest()
        candidates = [
            r["id"]
            for r in plan["catalogue"]
            if capture in r["candidates"] + r["reviewed"]
            and (rigs / (r["id"] + ".bin")).exists()
        ]
        if not candidates:
            raise ValueError("Export candidate base rigs before screening")
        report = out / (str(capture) + ".json")
        if report.exists():
            data = json.loads(report.read_text())
            if (
                data["hash"] != digest
                or data["models"] != candidates
                or [(r["id"], r["geometryHash"]) for r in data["results"]]
                != [
                    (model, visibility.read(rigs, model)[0]["geometryHash"])
                    for model in candidates
                ]
            ):
                raise ValueError("Stale screen")
            continue
        observed, info = inspect(capture, path, session)
        results = []
        for model in candidates:
            row = rate(model, rigs, observed, info)
            print(
                model,
                capture,
                row["usable"],
                len(row["selected"]),
                row.get("sectors"),
                row["ready"],
                flush=True,
            )
            results.append(row)
        save(
            report,
            json.dumps(
                {
                    "hash": digest,
                    "capture": capture,
                    "models": candidates,
                    "results": results,
                },
                allow_nan=False,
            ).encode(),
        )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    for key in ["raw", "rigs", "detector", "out"]:
        p.add_argument(key, type=Path)
    p.add_argument("--plan", type=Path, help="Supplemental manifest from harvest")
    args = p.parse_args()
    screen(args.raw, args.rigs, args.detector, args.out, args.plan)
