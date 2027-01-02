"""Build a local comparison of held-out photos and the actual projected mesh."""

import argparse
import csv
import json
import os
import re
from html import escape
from pathlib import Path
from urllib.parse import quote

import cv2
import numpy as np

if __package__:
    from . import depth, estimate, inspect_fit, orbits, shape, visibility
else:
    import depth
    import estimate
    import inspect_fit
    import orbits
    import shape
    import visibility

STYLE = (
    inspect_fit.CSS
    + """
a{color:#8df6e9;text-underline-offset:.15em}h2{margin-top:1.8em;letter-spacing:-.025em}
path{fill:none;stroke-width:1.25;stroke-linejoin:round;vector-effect:non-scaling-stroke}
#parts{accent-color:#eab5ff}label[for=parts]{color:#eab5ff}
#parts:not(:checked)~section .parts{display:none}
#parts:checked~section .parts{fill:#df98fa55;stroke:#f1b2ff}
#detector{accent-color:#ffdf74}label[for=detector]{color:#ffdf74}
#detector:not(:checked)~section .detector{display:none}
.detector{fill:#ffe37330;stroke:#ffdf74;stroke-dasharray:4 2}
table{border-collapse:collapse;width:100%;font-size:.9rem}
td,th{border-bottom:1px solid #39414b;text-align:left;padding:.8em .5em}
td:last-child{font-variant-numeric:tabular-nums}th{color:#b7c2cd;font-weight:500}
nav{display:flex;flex-wrap:wrap;gap:1.4em;margin:1.2em 0}strong{color:white}
div{overflow:auto}h1{max-width:23ch}summary{cursor:pointer}
"""
)


def page(title, body):
    return f"""<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>{title} · Bay 06</title><style>{STYLE}</style><body>
    <small>BAY 06 &nbsp; / &nbsp; PRIVATE RESEARCH</small><h1>{title}</h1>
    {body}</body></html>"""


def path(mask, name):
    contours, _ = cv2.findContours(
        mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )
    sections = []
    for c in contours:
        if cv2.contourArea(c) < 5:
            continue
        p = cv2.approxPolyDP(c, 0.55, True)[:, 0, :]
        sections.append("M" + " ".join(f"{x},{y}" for x, y in p) + "Z")
    return f'<path class="{name}" d="{" ".join(sections)}"/>' if sections else ""


def overlap(owner, roles, expected, code):
    hit = (owner >= 0) & (roles[owner] == code)
    return (
        float(np.sum(hit & expected) / np.sum(hit | expected))
        if hit.sum() >= 20
        else None
    )


def figure(folder, photo, view, p, q, f, lamps, summary, labels, confidence, rows):
    pose = np.array(view["pose"])
    number = view["view"]
    raw = photo / f"{number:02}.jpg"
    info = cv2.imread(str(raw))
    h, w = info.shape[:2]
    scale = min(640 / w, 480 / h)
    nw, nh = round(w * scale), round(h * scale)
    filename = quote(os.path.relpath(raw, folder))
    projected = visibility.project(p, pose)
    old = visibility.raster(projected, f)[1]
    new = visibility.raster(visibility.project(q, pose), f)[1]
    detected = np.zeros_like(labels, bool)
    for part in ("frontLight", "rearLight"):
        code = estimate.NAMES.index(part)
        mask = (labels == code) & (confidence >= 128)
        if mask.sum() < 80:
            continue
        detected |= mask
        rows.append(
            {
                "view": number,
                "part": part,
                "pixels": int(mask.sum()),
                "before": overlap(old, lamps, mask, code),
                "after": overlap(new, lamps, mask, code),
            }
        )
    outlines = (
        path(old >= 0, "old")
        + path(new >= 0, "new")
        + path((new >= 0) & (lamps[new] > 0), "parts")
        + path(detected, "detector")
    )
    x, y = (projected[:, :2].min(axis=0) + projected[:, :2].max(axis=0)) / 2
    width = max(np.ptp(projected[:, 0]) * 1.18, np.ptp(projected[:, 1]) * 1.92)
    frame = (
        f"{x - width / 2:.2f} {y - width * 0.3125:.2f} {width:.2f} {width * 0.625:.2f}"
    )
    score = next((r for r in summary["depth"] if r["view"] == number), None)
    change = f"Depth error {delta(score)}" if score else "No reliable depth"
    return f"""<figure><svg viewBox="{frame}" role="img" aria-label="View {number}">
    <image href="{filename}" width="{nw}" height="{nh}" x="{(640 - nw) // 2}" y="{(480 - nh) // 2}" preserveAspectRatio="none"/>
    {outlines}</svg><figcaption>View {number:02}<span>{change}</span></figcaption></figure>"""


def delta(row, suffix=""):
    a, b = row["before" + suffix], row["after" + suffix]
    return f"{100 * (b - a) / a:+.1f}%" if a > 0 else "—"


def verdict(row):
    if row["accepted"]:
        return "Two captures passed" if row["independent"] else "One capture passed"
    if "error" in row:
        return escape(row["error"])
    if row["folds"] or row["training"]["after"] >= row["training"]["before"]:
        return "Unsafe fit or training loss"
    for label, metrics in [
        ("Held out", row["test"]),
        ("Second capture", row["independent"]),
    ]:
        if not metrics:
            continue
        if not shape.passes(metrics, 0):
            return label + " · outline failed"
        if len(metrics["depth"]) < 3:
            return label + " · too few depth maps"
        if metrics["afterDepth"] >= metrics["beforeDepth"]:
            return label + " · stock depth better or equal"
        if metrics["afterDepth"] >= metrics["silhouetteDepth"]:
            return label + " · outline-only fit as good or better"
    return "Keep stock"


def model_page(photo, run, folder, job, row, title):
    meta, p, f = visibility.read(run / "rigs", job["id"])
    if (
        row["geometryHash"] != meta["geometryHash"]
        or job["geometryHash"] != meta["geometryHash"]
    ):
        raise ValueError("Changed model")
    center = [0, row["space"]["height"] / 2, 0]
    q = (
        shape.warp(
            p + center,
            shape.weights(p + center, row["space"]),
            np.array(row["offsets"]),
        ).astype(np.float32)
        - center
    )
    lamps = np.zeros(len(f), np.uint8)
    checks = []
    for n in meta["nodes"]:
        if n.get("lens") in ("front", "rear"):
            lamps[n["first"] : n["end"]] = estimate.NAMES.index(n["lens"] + "Light")
    body = f"""<nav><a href="index.html">All models</a> <strong>{verdict(row)}</strong></nav>
    <p>{row["registered"]} registered training views · {row["points"]:,} depth samples · {row["moved"]:,} vertices moved more than 0.1 mm.
    Both outlines use the same camera. Purple shows visible lamp triangles on the candidate. Yellow shows a detector’s estimate from the photo. Missing labels and camera errors can also cause disagreement.</p>
    <input type="checkbox" id="old" checked><label for="old">Stock</label>
    <input type="checkbox" id="new" checked><label for="new">Candidate</label>
    <input type="checkbox" id="parts"><label for="parts">Model lamps</label>
    <input type="checkbox" id="detector"><label for="detector">Photo lamps</label>"""
    for i, source in enumerate(job["sources"]):
        if row["captures"][i] != source["capture"]:
            raise ValueError("Capture does not match report")
        directory = orbits.get_source(photo, run, source) / str(source["capture"])
        rows = []
        metrics = row["independent" if i else "test"]
        heading = "Independent walkaround" if i else "Held-out angles"
        body += f"""<h2>{heading}</h2><p>Outline {metrics["before"]:.2f} → {metrics["after"]:.2f} px at 640 × 480.
        Depth error {delta(metrics, "Depth") if metrics["depth"] else "unavailable"} across {len(metrics["depth"])} registered views. Lower is better.</p><section>"""
        for view in source["poses"]:
            if i or view["split"] == "test":
                _, _, labels, confidence = depth.read_frame(
                    directory.parent, run / "predictions", source, view["view"]
                )
                body += figure(
                    folder,
                    directory,
                    view,
                    p,
                    q,
                    f,
                    lamps,
                    metrics,
                    labels,
                    confidence,
                    rows,
                )
        checks.extend(
            {"id": row["id"], "capture": source["capture"], **r} for r in rows
        )
        usable = [r["after"] for r in rows if r["after"] is not None]
        body += "</section>"
        if usable:
            body += f"<p>Median lamp overlap {np.median(usable):.0%} across {len(usable)} of {len(rows)} detections with visible model tags.</p>"
        body += f"<footer>{escape(source['source'])} · capture {int(source['capture'])} · {escape(source['license'])}</footer>"
    (folder / (job["id"] + ".html")).write_text(page(title, body))
    return checks


def queue(rows, out):
    with out.open("x", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(
            [
                "choice",
                "body",
                "shared",
                "vehicle",
                "indexed_orbits",
                "first_candidates",
                "commons_category",
                "category_scope",
                "reference_pages",
            ]
        )
        for r in rows:
            leads = r.get("commons", [])
            best = leads[0] if leads else {}
            refs = [v["file"] for c in leads for v in c.get("references", [])]
            for choice in r["choices"]:
                writer.writerow(
                    [
                        choice,
                        r["id"],
                        int(choice != r["id"]),
                        " ".join(map(str, r["body"])),
                        r["available"],
                        " ".join(map(str, r["candidates"])),
                        best.get("url", ""),
                        best.get("level", ""),
                        " ".join(refs),
                    ]
                )


def write(photo, run, poses, report, folder):
    cv2.setNumThreads(1)
    folder.mkdir(exist_ok=False)
    jobs = {r["id"]: r for r in json.loads(poses.read_text())}
    study = json.loads(report.read_text())
    if study.get("method") != "depth" or study.get("researchOnly") is not True:
        raise ValueError("Expected a private depth study")
    source = run / "commons/sources.json"
    rows = (
        json.loads(source.read_text())
        if source.exists()
        else json.loads((run / "raw/plan.json").read_text())["catalogue"]
    )
    queue(rows, folder / "sources.csv")
    menu = ""
    checks = []
    for r in sorted(
        study["results"],
        key=lambda r: (not r["accepted"], not r.get("independent"), r["id"]),
    ):
        model = r["id"]
        if not re.fullmatch(r"[a-z0-9_-]+", model):
            raise ValueError("Invalid model")
        title = escape(
            " ".join(map(str, next(v["body"] for v in rows if v["id"] == model)))
        )
        outline = depth = "—"
        if "error" not in r:
            checks.extend(model_page(photo, run, folder, jobs[model], r, title))
            title = f'<a href="{model}.html">{title}</a>'
            outline = delta(r["test"])
            if r["test"]["depth"]:
                depth = delta(r["test"], "Depth")
        menu += f"<tr><td>{title}</td><td>{verdict(r)}</td><td>{outline}</td><td>{depth}</td></tr>"
    with (folder / "lamps.csv").open("x", newline="") as stream:
        writer = csv.DictWriter(
            stream,
            fieldnames=["id", "capture", "view", "part", "pixels", "before", "after"],
        )
        writer.writeheader()
        writer.writerows(checks)
    body = f"""<p>Choose a car to inspect the photographs with its stock and fitted outlines.
    Negative percentages mean less error on reserved views. Depth comes from a model calibrated to the original car. It cannot certify physical dimensions.</p>
    <div><table><thead><tr><th>Body</th><th>Decision</th><th>Outline</th><th>Depth</th></tr></thead>
    <tbody>{menu}</tbody></table></div>
    <nav><a href="sources.csv">Photo leads for {sum(len(r["choices"]) for r in rows):,} choices ↓</a>
    <a href="lamps.csv">Lamp measurements ↓</a></nav>
    <p>Shared trims reuse the base shape. Category matches and filenames still need a generation and body-style check. Only a reviewed walkaround enters the solver.</p>"""
    (folder / "index.html").write_text(page("Body fit review", body))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("photo", "run", "poses", "report", "folder"):
        parser.add_argument(arg, type=Path)
    a = parser.parse_args()
    write(a.photo, a.run, a.poses, a.report, a.folder)
