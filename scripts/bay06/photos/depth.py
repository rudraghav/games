"""Combine silhouette constraints and registered monocular inverse depths, offline."""

import argparse
import hashlib
import json
import re
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage

if __package__:
    from . import estimate, hull, shape, visibility
else:
    import estimate
    import hull
    import shape
    import visibility


def registration(relative, depth, mask):
    """Fit an affine inverse-depth camera on eroded common foreground only."""
    common = (
        (mask != 0)
        & np.isfinite(depth)
        & (depth > 0)
        & np.isfinite(relative)
        & (relative > 0)
    )
    valid = cv2.erode(common.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
    if valid.sum() < 500:
        return None
    x, y = relative[valid].astype(float), depth[valid]
    if np.std(x) < 1e-5 or np.std(y) < 1e-7:
        return None
    design = np.column_stack((x, np.ones_like(x)))
    weights = np.ones(len(y))
    for _ in range(5):
        a, b = np.linalg.lstsq(design * weights[:, None], y * weights, rcond=None)[0]
        err = np.abs(x * a + b - y)
        weights = np.sqrt(
            np.minimum(1, 2 * np.median(err) / np.maximum(1e-10, err) + 1e-5)
        )
    if a <= 0:
        return None
    disparity = relative.astype(float) * a + b
    keep = valid & (disparity > 0)
    if keep.sum() < 500:
        return None
    quality = float(np.corrcoef(x, y)[0, 1])
    noise = float(np.median(np.abs(1 / disparity[keep] - 1 / depth[keep])))
    if quality < 0.55 or noise > 0.24:
        return None
    return disparity, keep, quality, noise


def fuse(field, origin, pitch, views):
    """Require corroborating depth from multiple cameras before carving a recess."""
    if len(views) < 2:
        return field.copy()
    out = field.copy(order="C")
    # Work only near the silhouette boundary. No filling or extrapolating
    # behind the vehicle and no uncapped cut through an occlusion.
    candidates = np.flatnonzero((field.ravel() > -1.5) & (field.ravel() < 2.75))
    for start in range(0, len(candidates), 32768):
        ids = candidates[start : start + 32768]
        p = origin + pitch * np.stack(np.unravel_index(ids, field.shape), axis=1)
        field_est = []
        for v, disp, valid, _, noise in views:
            samples = visibility.project(p, v.pose)
            x, y = np.rint(samples[:, :2]).astype(int).T
            inside = (x >= 0) & (x < 640) & (y >= 0) & (y < 480)
            x, y = np.clip(x, 0, 639), np.clip(y, 0, 479)
            reliable = inside & valid[y, x]
            d = np.full(len(ids), np.inf)
            d[reliable] = 1 / samples[reliable, 2] - 1 / disp[y[reliable], x[reliable]]
            field_est.append((d + noise * 0.65) / pitch)
        depths = np.partition(np.stack(field_est), 1, axis=0)
        old = out.ravel()[ids]
        # Second closest constraint excludes a single overconfident depth map.
        out.ravel()[ids] = np.minimum(old, np.maximum(old - 1.8, depths[1]))
    return ndimage.gaussian_filter(out, 0.45)


def read_frame(root, cache, job, number):
    raw = (root / str(job["capture"]) / f"{number:02}.jpg").read_bytes()
    views = (root / str(job["capture"]) / "views.json").read_bytes()
    if hashlib.sha256(views).hexdigest() != job["viewsHash"]:
        raise ValueError("Frame list changed")
    frame = next(f for f in json.loads(views)["frames"] if f["view"] == number)
    if hashlib.sha256(raw).hexdigest() != frame["sha256"]:
        raise ValueError("Frame bytes changed")
    with np.load(cache / f"{job['capture']}-{number}.npz", allow_pickle=False) as data:
        if estimate.identity(raw, "photo") != str(data["key"]):
            raise ValueError("Stale predictions")
        if "relative" not in data:
            raise ValueError("No detected vehicle for calibrated view")
        return (
            data["mask"],
            data["relative"].astype(float),
            data["labels"],
            data["confidence"],
        )


def evaluate(original, carved, test):
    results = []
    for view, disp, valid, _, _ in test:

        def project(pair, pose=view.pose):
            return visibility.raster(visibility.project(pair[0], pose), pair[1])[0]

        before, after = project(original), project(carved)
        common = valid & np.isfinite(before) & np.isfinite(after)
        if common.sum() < 500:
            continue
        truth = 1 / disp[common]
        results.append(
            {
                "view": view.number,
                "before": float(np.mean(np.abs(truth - 1 / before[common]))),
                "after": float(np.mean(np.abs(truth - 1 / after[common]))),
                "coverage": float(common.sum() / valid.sum()),
            }
        )
    return results


def ballots(owner, labels, confidence, faces):
    # One vote per visible triangle per image, including an abstention for an
    # unknown assignment. Large near-camera faces must not outvote other views.
    mask = owner >= 0
    ids = owner[mask]
    count = np.bincount(ids, minlength=faces)
    winners = np.zeros(faces, np.uint8)
    for label in np.unique(labels[mask]):
        if not label:
            continue
        selected = (labels[mask] == label) & (confidence[mask] >= 128)
        support = np.bincount(ids[selected], minlength=faces)
        winners[(support > 0.6 * count) & (support >= 2)] = label
    return winners, count > 0


def consensus(votes, seen):
    count = votes.max(axis=0)
    labels = votes.argmax(axis=0).astype(np.uint8)
    labels[(count < 2) | (count < 0.6 * seen)] = 0
    return labels


def adjacent(p, f, votes, seen, strict):
    """Separate review layer. Never propagate through a hole, split index or hard bend."""
    # An unassigned face must itself have evidence. Allow a single camera
    # vote only when it matches a neighbouring face with multiple votes.
    own = votes.max(axis=0)
    maybe = (strict == 0) & (own > 0) & (2 * own >= seen) & (votes.sum(axis=0) == own)
    edges = np.concatenate([f[:, [i, (i + 1) % 3]] for i in range(3)])
    edges.sort(axis=1)
    keys = edges[:, 0].astype(np.int64) * len(p) + edges[:, 1]
    order = keys.argsort()
    _, first, count = np.unique(keys[order], return_index=True, return_counts=True)
    start = first[count == 2]
    a = order[start] % len(f)
    b = order[start + 1] % len(f)
    normal = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    flat = np.sum(normal[a] * normal[b], axis=1) > 0.94
    src = np.r_[a[flat], b[flat]]
    dst = np.r_[b[flat], a[flat]]
    supported = maybe[dst] & (strict[src] > 0)
    src, dst = src[supported], dst[supported]
    own_label = votes.argmax(axis=0)
    agree = strict[src] == own_label[dst]
    suggested = strict.copy()
    suggested[dst[agree]] = strict[src[agree]]
    suggested[dst[~agree]] = 0
    return suggested


def score_labels(membership, held):
    overlap, correct, eligible = 0, 0, 0
    for owner, labels, confidence in held:
        ids = owner.clip(0)
        detected = (owner >= 0) & (confidence >= 128) & (labels > 0)
        eligible += int(detected.sum())
        common = detected & (membership[ids] != 0)
        overlap += int(common.sum())
        correct += int(np.sum(common & (membership[ids] == labels)))
    return {
        "jointTestPixels": overlap,
        "eligibleTestPixels": eligible,
        "matchingPixels": correct,
        "agreement": correct / overlap if overlap else None,
    }


def write_mesh(path, p, f, labels):
    with path.open("x") as stream:
        np.savetxt(stream, p, "v %.7f %.7f %.7f")
        for n in np.unique(labels):
            stream.write("g " + estimate.NAMES[n] + "\n")
            np.savetxt(stream, f[labels == n] + 1, "f %d %d %d")


def reconstruct(root, cache, job, out):
    model = job["id"]
    if not re.fullmatch(r"[a-z0-9_-]+", model):
        raise ValueError("Invalid model")
    if "calibration" not in job:
        return {"id": model, "skip": "insufficient directions"}
    meta, p, f = visibility.read(root, model)
    if meta["hash"] != job["hash"] or meta["car"]["id"] != model:
        raise ValueError("Source mismatch")
    if job.get("geometryHash", meta["geometryHash"]) != meta["geometryHash"]:
        raise ValueError("Refit camera poses against the current rig")
    if len({v["view"] for v in job["calibration"]}) != len(job["calibration"]):
        raise ValueError("Duplicate camera view")
    votes = np.zeros((len(estimate.NAMES), len(f)), np.uint16)
    seen = np.zeros(len(f), np.uint16)
    train, test, contours, measured, held = [], [], {}, [], []
    for view in job["calibration"]:
        if view["split"] == "unused":
            continue
        if view["split"] not in ("train", "test"):
            raise ValueError("Unknown camera split")
        v = shape.View(
            view["view"], np.array(view["pose"]), np.array([]), view["error"]
        )
        mask, relative, labels, confidence = read_frame(root, cache, job, v.number)
        depth, owner = visibility.raster(visibility.project(p, v.pose), f)
        aligned = registration(relative, depth, mask)
        if view["split"] == "test":
            if aligned:
                test.append((v, *aligned))
            held.append((owner, labels, confidence))
            continue
        train.append(v)
        contours[v.number] = max(
            cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0],
            key=cv2.contourArea,
        )[:, 0, :]
        if aligned:
            measured.append((v, *aligned))
        winner, visible = ballots(owner, labels, confidence, len(f))
        seen += visible
        indices = np.flatnonzero(winner)
        votes[winner[indices], indices] += 1
    membership = consensus(votes, seen)
    area = (
        np.linalg.norm(
            np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1
        )
        * 0.5
    )
    parts = {
        estimate.NAMES[n]: int(np.sum(membership == n))
        for n in np.unique(membership)
        if n
    }
    suggested = adjacent(p, f, votes, seen, membership)
    result = {
        "id": model,
        "hash": job["hash"],
        "capture": job["capture"],
        "license": job["license"],
        "source": job["source"],
        "labelFaces": parts,
        "labelAreaFraction": float(area[membership > 0].sum() / area.sum()),
        **score_labels(membership, held),
        "extended": {
            "areaFraction": float(area[suggested > 0].sum() / area.sum()),
            **score_labels(suggested, held),
        },
        "train": len(train),
        "registeredTrain": len(measured),
        "registeredTest": len(test),
    }
    np.savez_compressed(
        out / (model + ".labels.npz"),
        label=membership,
        suggested=suggested,
        seen=seen,
        votes=votes.max(axis=0),
        geometryHash=meta["geometryHash"],
    )
    size = np.array([job["space"][i] for i in ("length", "height", "width")])
    center = np.array([0, size[1] / 2, 0])
    if (
        len(measured) < 4
        or len({round(row[0].pose[0] * 4 / np.pi) % 8 for row in measured}) < 3
    ):
        return {**result, "skip": "weak depth registration"}
    pitch = float(size.max() / 144)
    half = np.ceil(0.55 * size / pitch).astype(int) + 1
    origin = -half * pitch
    field = hull._field(
        tuple(2 * half + 1), origin, np.zeros(3), pitch, train, contours
    )
    a, b = hull._surface(field.copy())
    refined = fuse(field, origin, pitch, measured)
    vertices, faces = hull._surface(refined)
    vertices = vertices * pitch + origin
    scores = evaluate((a * pitch + origin, b), (vertices, faces), test)
    # Label only observed faces on the depth surface, using the same
    # visibility test. An unknown surface stays explicitly unassigned.
    seen = np.zeros(len(faces), np.uint16)
    votes = np.zeros((len(estimate.NAMES), len(faces)), np.uint16)
    for v in train:
        _, _, labels, confidence = read_frame(root, cache, job, v.number)
        _, owner = visibility.raster(visibility.project(vertices, v.pose), faces)
        winner, visible = ballots(owner, labels, confidence, len(faces))
        seen += visible
        indices = np.flatnonzero(winner)
        votes[winner[indices], indices] += 1
    write_mesh(
        out / (model + ".depth.obj"), vertices + center, faces, consensus(votes, seen)
    )
    result.update(
        depthChecks=scores, vertices=len(vertices), triangles=len(faces), pitch=pitch
    )
    return result


def main(root, work, report, out):
    cv2.setNumThreads(1)
    jobs = json.loads(report.read_text())["results"]
    for job in jobs:
        for view in job.get("calibration", []):
            if view["split"] == "unused":
                continue
            file = work / "photos" / f"{int(job['capture'])}-{int(view['view'])}.npz"
            if not file.is_file():
                raise ValueError("Complete photo inference before reconstructing")
    out.mkdir(exist_ok=False)
    rows = []
    for job in jobs:
        row = reconstruct(root, work / "photos", job, out)
        rows.append(row)
        print(
            job["id"],
            row.get("registeredTrain"),
            row.get("registeredTest"),
            row.get("agreement"),
            row.get("skip", ""),
            flush=True,
        )
    (out / "depth.json").write_text(
        json.dumps(
            {"researchOnly": True, "parts": estimate.NAMES, "results": rows},
            indent=2,
            allow_nan=False,
        )
        + "\n"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ["photo", "work", "report", "output"]:
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    main(args.photo, args.work, args.report, args.output)
