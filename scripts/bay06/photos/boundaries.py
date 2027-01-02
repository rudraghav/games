"""Offline photo-to-mesh boundary reconstruction with reserved camera checks."""

import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

import cv2
import numpy as np

if __package__:
    from . import (
        boundary_review,
        orbits,
        shells,
        surface,
        traces,
        visibility,
        workbench,
    )
else:
    import boundary_review
    import orbits
    import shells
    import surface
    import traces
    import visibility
    import workbench

KINDS = ("lamp", "reflector", "window", "door", "bumper")


def verify_sources(photo, run, job, meta):
    sources = job["sources"]
    if (
        len(sources) not in (1, 2)
        or job["id"] != meta["car"]["id"]
        or any(job[k] != meta[k] for k in ("hash", "geometryHash"))
    ):
        raise ValueError("Rig/camera mismatch")
    exposures = set()
    captures = set()
    for i, source in enumerate(sources):
        key = source["capture"]
        if (
            type(key) is not int
            or key < 0
            or key in captures
            or source["id"] != job["id"]
        ):
            raise ValueError("Invalid source")
        captures.add(key)
        manifest = json.loads(
            (
                orbits.get_source(photo, run, source) / str(key) / "views.json"
            ).read_text()
        )
        if any(source[k] != manifest[k] for k in ("capture", "source", "license")):
            raise ValueError("Changed provenance")
        frames = {r["view"]: r["sha256"] for r in manifest["frames"]}
        items = source["poses"]
        for r in items:
            if (
                r["split"] not in ("train", "test")
                or r["view"] not in frames
                or frames[r["view"]] in exposures
            ):
                raise ValueError("Duplicate or invalid observation")
            exposures.add(frames[r["view"]])
        train = sum(r["split"] == "train" for r in items)
        if (i == 0 and (train < 9 or len(items) - train < 3)) or len(items) < 12:
            raise ValueError("Insufficient reserve")


def anchors(curve, p, f):
    # Cartesian position is diagnostic. The persistent address is a triangle
    # and three barycentric weights that follow the actual editable rig.
    a, b, c = p[f[curve.faces]].transpose(1, 0, 2)
    u, v, w = b - a, c - a, curve.points - a
    normal = np.cross(u, v)
    n2 = np.sum(normal**2, axis=1)
    if np.any(n2 <= 0):
        raise ValueError("Degenerate anchor")
    y = np.sum(np.cross(w, v) * normal, axis=1) / n2
    z = np.sum(np.cross(u, w) * normal, axis=1) / n2
    bary = np.column_stack((1 - y - z, y, z))
    if (
        bary.min() < -1e-6
        or not np.isfinite(bary).all()
        or not np.allclose(
            a + y[:, None] * u + z[:, None] * v, curve.points, atol=1e-7, rtol=0
        )
    ):
        raise ValueError("Off-surface anchor")
    return np.round(bary[:, 1:], 8).tolist()


def distance(mask):
    return cv2.distanceTransform((~mask).astype(np.uint8), cv2.DIST_L2, 5)


def test_view(proposals, cam):
    edges = distance(cam.field[:, :, 0] > 0.12)
    dark = distance(cam.field[:, :, 1] > 0.22)
    bright = distance(cam.field[:, :, 2] > 0.25)
    maps = {}

    def boundary(code):
        if code not in maps:
            mask = cam.labels == code
            outline = cv2.morphologyEx(
                mask.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)
            )
            maps[code] = distance(outline > 0)
        return maps[code]

    results = []
    for i, t in enumerate(proposals):
        axis, sign = surface.SIDES[t.side]
        if sign * visibility.axes(cam.pose)[1][axis] < 0.18:
            continue
        ids, y, x = surface.visible(t.points, cam)
        if len(ids) < max(6, 0.35 * len(t.points)):
            continue
        # Count each pixel once regardless of tessellation or foreshortening.
        unique = np.unique(y * 640 + x, return_index=True)[1]
        if len(unique) < 6:
            continue
        u, v = x[unique], y[unique]
        support = edges[v, u] <= 2.5
        if t.kind == "reflector":
            support &= (bright[v, u] <= 3) & (cam.labels[v, u] == t.code)
        elif t.kind == "door":
            support &= (dark[v, u] <= 2.5) & (boundary(t.code)[v, u] <= 5)
        elif t.code:
            support &= boundary(t.code)[v, u] <= 5
        score = float(np.mean(support))
        # Break the diagnostic polyline at hidden samples as well.
        lines = []
        for chunk in np.split(ids, np.where(np.diff(ids) > 1)[0] + 1):
            if len(chunk) < 2:
                continue
            xy = visibility.project(t.points[chunk], cam.pose)[:, :2]
            lines.append(np.round(xy, 2).tolist())
        results.append(
            {
                "trace": i,
                "pixels": len(unique),
                "score": round(score, 5),
                "lines": lines,
            }
        )
    return results


def check_bundle(rows, kind):
    out = {"visible": len(rows), "supported": sum(v["score"] >= 0.60 for v in rows)}
    count = sum(v["pixels"] for v in rows)
    score = sum(v["score"] * v["pixels"] for v in rows) / count if count else None
    out["mean"] = score
    # Bright features can move with view/light, so require repeated evidence.
    out["pass"] = bool(
        score is not None
        and score >= 0.60
        and out["supported"] >= (2 if kind == "reflector" else 1)
        and 2 * out["supported"] > len(rows)
    )
    return out


def triangle_set(points, faces):
    # Rebinding trim may partition and reorder triangles without moving
    # them. Compare ordered corners, including duplicates and winding.
    packed = np.ascontiguousarray(points[faces], dtype="<f8")
    return np.sort(packed.reshape(-1, 9).view("V72").ravel())


def current_geometry(archive, live, model):
    data, p, f = visibility.read(archive, model)
    bound, q, g = visibility.read(live, model)
    if data["hash"] != bound["hash"] or data["car"]["height"] != bound["car"]["height"]:
        raise ValueError("Recalibrate changed body")
    if data["geometryHash"] != bound["geometryHash"] and not np.array_equal(
        triangle_set(p, f), triangle_set(q, g)
    ):
        raise ValueError("Geometry changed beyond role binding")
    return bound, q, g


def export_lines(output, record, points, faces):
    # Re-evaluate the persisted addresses. OBJ uses the garage's Y-up metres.
    checked = [c for c in record["curves"] if c["checked"]]
    if not checked:
        return
    with (output / (record["id"] + ".obj")).open("x") as file:
        print(
            "# Private study, confirmed fragments only. See companion JSON for attribution.",
            file=file,
        )
        offset = 1
        for i, c in enumerate(checked):
            uv = np.asarray(c["weights"])
            w = np.column_stack((1 - uv.sum(axis=1), uv))
            xyz = np.einsum("ij,ijk->ik", w, points[faces[c["faces"]]])
            if not np.isclose(
                np.linalg.norm(np.diff(xyz, axis=0), axis=1).sum(),
                c["length"],
                rtol=0,
                atol=1e-5,
            ):
                raise ValueError("Anchor drift")
            xyz[:, 1] += record["car"]["height"] * 0.5
            print("g", f"{c['kind']}_{c['side']}_{i}", file=file)
            for x, y, z in xyz:
                print(f"v {x:.8f} {y:.8f} {z:.8f}", file=file)
            print("l", *range(offset, offset + len(xyz)), file=file)
            offset += len(xyz)


def reconstruct(photo, run, job, output):
    model = job["id"]
    if not re.fullmatch(r"[a-z0-9_-]+", model):
        raise ValueError("Invalid model ID")
    archive = run / "rigs"
    verify_sources(
        photo, run, job, json.loads((archive / (model + ".json")).read_text())
    )
    meta, p, f = current_geometry(archive, output / "rigs", model)
    sources = job["sources"]
    first = sources[0]
    train = [
        surface.frame(photo, run, first, v, p, f)
        for v in first["poses"]
        if v["split"] == "train"
    ]
    proposals = []
    parts, owners = shells.groups(meta, p, f)
    pairs = shells.match(parts, owners, train)
    for side in surface.SIDES:
        chart = surface.fuse(p, f, meta, side, train)
        proposals += traces.extract(chart, meta["car"])
        del chart
    del train
    evidence = [[[] for _ in sources] for _ in proposals]
    pictures = []
    for i, s in enumerate(sources):
        hits = []
        for v in s["poses"]:
            if not i and v["split"] != "test":
                continue
            cam = surface.frame(photo, run, s, v, p, f)
            hits.append(shells.measure(cam, parts, owners))
            for pair in pairs:
                pair.setdefault("probes", []).extend(
                    shells.probes(
                        cam, owners, pair, meta["car"]["height"], s["capture"]
                    )
                )
            checks = test_view(proposals, cam)
            for hit in checks:
                evidence[hit["trace"]][i].append(hit)
            pictures.append((i, cam.path, cam.number, checks, cam.pose))
        for pair in pairs:
            pair.setdefault("checks", []).append(shells.compare(pair, hits))
    for pair in pairs:
        pair.pop("groups")
        pair["checked"] = all(item["both"] for item in pair["checks"])
        if not pair["checked"]:
            pair.pop("probes")
    curves = []
    for t, observed in zip(proposals, evidence, strict=True):
        checks = [check_bundle(group, t.kind) for group in observed]
        curves.append(
            {
                "kind": t.kind,
                "side": t.side,
                "code": t.code,
                "trainingStrength": t.strength,
                "checked": all(s["pass"] for s in checks),
                "checks": checks,
                "faces": t.faces.tolist(),
                "weights": anchors(t, p, f),
                "length": float(
                    np.linalg.norm(np.diff(t.points, axis=0), axis=1).sum()
                ),
            }
        )
    record = {k: job[k] for k in ("id", "hash", "geometryHash")}
    record["cameraGeometryHash"] = record["geometryHash"]
    record["geometryHash"] = meta["geometryHash"]
    record.update(
        {
            "car": meta["car"],
            "sources": [
                {k: s[k] for k in ("capture", "viewsHash", "source", "license")}
                for s in sources
            ],
            "training": len(first["poses"]) - sum(i == 0 for i, *_ in pictures),
            "reserve": len(pictures),
            "curves": curves,
            "pairs": pairs,
        }
    )
    export_lines(output, record, p, f)
    with (output / (model + ".json")).open("x") as stream:
        json.dump(record, stream, separators=(",", ":"), allow_nan=False)
    boundary_review.model_page(output, record, pictures, meta, (p, f))
    return summarize(record)


def summarize(record):
    rows = record["curves"]
    summary = {
        "id": record["id"],
        "captures": len(record["sources"]),
        "training": record["training"],
        "reserve": record["reserve"],
        "candidatePairs": len(record["pairs"]),
        "checkedPairs": sum(pair["checked"] for pair in record["pairs"]),
    }
    for kind in KINDS:
        group = [r for r in rows if r["kind"] == kind]
        summary[kind] = {
            "proposed": len(group),
            "checked": sum(r["checked"] for r in group),
            "held": sum(r["checks"][0]["pass"] for r in group),
            "visible": sum(r["checks"][0]["visible"] > 0 for r in group),
            "samples": sum(len(t["faces"]) for t in group if t["checked"]),
        }
    return summary


def run_batch(photo, run, poses, output, only=None, extra=()):
    cv2.setNumThreads(1)
    if not output.resolve().is_relative_to(Path(".vercel").resolve()):
        raise ValueError("Keep photo evidence private")
    batches = [(run, poses), *extra]
    jobs = [(base, j) for base, file in batches for j in json.loads(file.read_text())]
    ids = {j["id"] for _, j in jobs}
    if len(ids) != len(jobs) or not ids or (only and not set(only) <= ids):
        raise ValueError("Ambiguous batch")
    output.mkdir(parents=True, exist_ok=False)
    workbench.export(output, set(only) if only else ids)
    report = {
        "version": 1,
        "researchOnly": True,
        "posesHash": [
            hashlib.sha256(file.read_bytes()).hexdigest() for _, file in batches
        ],
        "results": [],
    }
    for base, job in jobs:
        if only and job["id"] not in only:
            continue
        summary = reconstruct(photo, base, job, output)
        report["results"].append(summary)
        print(
            job["id"],
            " ".join(
                f"{k} {summary[k]['checked']}/{summary[k]['proposed']}" for k in KINDS
            ),
            flush=True,
        )
    selected = [s["id"] for s in report["results"] if s["checkedPairs"]]
    if selected:
        replay = subprocess.run(
            [
                "node",
                str(Path(__file__).with_name("rig.mjs")),
                str(output / "rigs"),
                "--replay",
                *selected,
            ],
            check=True,
            stdout=subprocess.PIPE,
            text=True,
            timeout=900,
        )
        rows = [json.loads(line) for line in replay.stdout.splitlines()]
        if [r["id"] for r in rows] != selected:
            raise ValueError("Incomplete swap audit")
        report["swaps"] = {r["id"]: r["rows"] for r in rows}
    with (output / "report.json").open("x") as stream:
        json.dump(report, stream, indent=2, allow_nan=False)
    boundary_review.index(output, report, run, KINDS)


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    for key in ("photo", "run", "poses", "out"):
        args.add_argument(key, type=Path)
    args.add_argument("--only", nargs="+")
    args.add_argument(
        "--extra",
        type=Path,
        nargs=2,
        action="append",
        default=[],
        metavar=("RUN", "POSES"),
    )
    a = args.parse_args()
    run_batch(a.photo, a.run, a.poses, a.out, a.only, a.extra)
