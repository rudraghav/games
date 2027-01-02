"""Offline batch reconstruction. Only explicitly reviewed matches may enter a batch."""

import argparse
import hashlib
import json
import re
from pathlib import Path

import numpy as np

if __package__:
    from . import shape, vision
    from .index import matches
else:
    import shape
    import vision
    from index import matches


def validate(job, meta, captures, directory):
    car = meta["car"]
    capture = job["capture"]
    views = directory / "views.json"
    data = json.loads(views.read_text())
    if capture > 10_000_000:
        local = job["local"]
        if data["source"] != local["source"] or data["license"] != local["license"]:
            raise ValueError("Local provenance mismatch")
        record = {**local, "views": range(100)}
    else:
        record = captures[str(capture)]
    if (
        job["id"] != car["id"]
        or not matches(car, record)
        or job.get("reviewedBody") != [car["name"], car["edition"], car["year"]]
        or job.get("viewsHash") != hashlib.sha256(views.read_bytes()).hexdigest()
        or not job.get("evidence", "").strip()
        or data["capture"] != capture
        or not data["source"]
        or not data["license"]
        or not {v["view"] for v in data["frames"]} <= set(record["views"])
    ):
        raise ValueError("Unconfirmed body, source or frame selection")
    return data


def save_mesh(path, points, faces, meta):
    # Retain the individual labelled submeshes and their exact triangle order.
    # This diagnostic OBJ is not an alternative to the textured rig.
    with path.open("x") as f:
        np.savetxt(f, points, "v %.8f %.8f %.8f")
        for node in meta["nodes"]:
            name = re.sub(r"[^a-zA-Z0-9_-]", "_", node["name"])
            f.write("g " + name + "\n")
            np.savetxt(f, faces[node["first"] : node["end"]] + 1, "f %d %d %d")


def cameras(session, directory, job, prior):
    observations = list(vision.observations(session, directory, job.get("anchors")))
    if len(observations) < 12:
        raise ValueError("Fewer than 12 unique segmented frames")
    angles = (
        [a for _, a, _ in observations]
        if job.get("anchors")
        else shape.initial_angles(prior, observations)
    )
    return observations, [
        shape.calibrate(prior, n, a, c)
        for (n, _, c), a in zip(observations, angles, strict=True)
    ]


def fit(job, session, root, captures, out, carve):
    model = job["id"]
    capture = job["capture"]
    if not re.fullmatch(r"[a-z0-9_-]+", model) or type(capture) is not int:
        raise ValueError("Invalid job identifier")
    directory = root / str(capture)
    meta = json.loads((root / (model + ".json")).read_text())
    data = validate(job, meta, captures, directory)
    space = shape.controls(meta["car"])
    center = [0, space["height"] / 2, 0]
    raw = (root / (model + ".bin")).read_bytes()
    if (
        len(raw) != 12 * (meta["vertices"] + meta["triangles"])
        or hashlib.sha256(raw).hexdigest() != meta["geometryHash"]
    ):
        raise ValueError("Decoded geometry changed")
    points = (
        np.frombuffer(raw, dtype="<f4", count=meta["vertices"] * 3)
        .reshape(-1, 3)
        .astype(float)
    )
    faces = np.frombuffer(raw, dtype="<u4", offset=points.size * 4).reshape(-1, 3)
    prior = shape.surface(points - center)
    observations, poses = cameras(session, directory, job, prior)
    try:
        train, test = shape.split(poses)
    except ValueError as exc:
        print(model, "skipped", exc, flush=True)
        return dict(
            **job,
            accepted=False,
            reason=str(exc),
            source=data["source"],
            license=data["license"],
            frames=len(data["frames"]),
        )
    new, offsets = shape.regression(points, space, train)
    new = new.astype(np.float32).astype(float)
    # Back off using topology only. Test images cannot tune the deformation.
    folds = shape.fold_count(points, new, faces)
    initial_folds = folds
    for _ in range(3):
        if not folds:
            break
        offsets *= 0.5
        new = (
            shape.warp(points, shape.weights(points, space), offsets)
            .astype(np.float32)
            .astype(float)
        )
        folds = shape.fold_count(points, new, faces)
    for node in meta["nodes"]:
        if node["parent"].startswith("wheel_"):
            axis = slice(node["start"], node["start"] + node["count"])
            if not np.array_equal(new[axis], points[axis]):
                raise ValueError("Wheel moved")
    training = shape.evaluate(points - center, new - center, train)
    test_result = shape.evaluate(points - center, new - center, test)
    accepted = (
        shape.passes(test_result, folds) and training["after"] < training["before"]
    )
    report = dict(
        **job,
        hash=meta["hash"],
        geometryHash=meta["geometryHash"],
        space=space,
        source=data["source"],
        license=data["license"],
        frames=len(data["frames"]),
        calibration=[
            {
                "view": v.number,
                "pose": v.pose.tolist(),
                "error": v.error,
                "split": "train" if v in train else "test" if v in test else "unused",
            }
            for v in poses
        ],
        training=training,
        test=test_result,
        initialFolds=initial_folds,
        folds=folds,
        accepted=bool(accepted),
    )
    if "confirmation" in job:
        other = job["confirmation"]
        if type(other["capture"]) is not int or other["capture"] == capture:
            raise ValueError("Use a different confirmation capture")
        directory = root / str(other["capture"])
        check = validate(other, meta, captures, directory)
        if {f["sha256"] for f in check["frames"]} & {
            f["sha256"] for f in data["frames"]
        }:
            raise ValueError("Repeated confirmation images")
        _, views = cameras(session, directory, other, prior)
        shape.split(views)
        independent = shape.evaluate(points - center, new - center, views)
        report["independent"] = dict(
            **independent, source=check["source"], license=check["license"]
        )
        accepted = accepted and shape.passes(independent, folds)
        report["accepted"] = bool(accepted)
    if carve:
        if __package__:
            from . import hull
        else:
            import hull
        report["hull"] = hull.carve(
            space,
            train,
            {n: c for n, a, c in observations},
            out / (model + ".hull.obj"),
        )
    if accepted:
        report["offsets"] = offsets.tolist()
        save_mesh(out / (model + ".fit.obj"), new, faces, meta)
    print(
        model,
        "review" if accepted else "rejected",
        "holdout {:.3f} → {:.3f} px".format(
            test_result["before"], test_result["after"]
        ),
        "folds",
        folds,
        flush=True,
    )
    return report


def batch(root, review, out, carve):
    jobs = json.loads(review.read_text())
    if (
        not jobs
        or len({j["id"] for j in jobs}) != len(jobs)
        or len({j["capture"] for j in jobs}) != len(jobs)
    ):
        raise ValueError("Expect one distinct capture per reviewed base model")
    index = root / "captures.json"
    captures = json.loads(index.read_text()) if index.exists() else {}
    session = vision.detector(root / "car.onnx")
    out.mkdir(parents=True, exist_ok=False)
    results = []
    for job in jobs:
        try:
            results.append(fit(job, session, root, captures, out, carve))
        except (KeyError, ValueError, OSError) as exc:
            results.append({"id": job["id"], "accepted": False, "error": str(exc)})
            print(job["id"], str(exc), flush=True)
    report = {
        "version": 1,
        "researchOnly": True,
        "detector": vision.ONNX_SHA256,
        "results": results,
    }
    (out / "report.json").write_text(
        json.dumps(report, indent=2, allow_nan=False) + "\n"
    )
    if any("error" in r for r in results):
        raise SystemExit("Some jobs could not be evaluated")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("review", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--hull", action="store_true")
    args = parser.parse_args()
    batch(args.root, args.review, args.output, args.hull)
