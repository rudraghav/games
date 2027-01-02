"""Private native-resolution crops and reprojected 3D fits. No external embeds."""

import argparse
import csv
import json
import os
import re
from html import escape
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import quote

import cv2
import numpy as np

if __package__:
    from . import detail_fit, details, inspect_refine, rings, surface, visibility
else:
    import detail_fit
    import details
    import inspect_refine
    import rings
    import surface
    import visibility

STYLE = """<style>
section{grid-template-columns:repeat(auto-fit,minmax(min(100%,315px),1fr))}
figure{display:flex;flex-direction:column;justify-content:space-between}
figure>a{margin:auto 0}figure svg{max-height:370px}
figcaption{gap:12px;color:#c4cdd9;flex-wrap:wrap}
#maybe:not(:checked)~section .maybe{display:none}
#ring:not(:checked)~section .ring{display:none}
.maybe{stroke:#df92ce;stroke-dasharray:4 3}
.ring{stroke:#b6ed71;stroke-dasharray:5 2}
label[for=maybe]{color:#df92ce}label[for=ring]{color:#b6ed71}
</style>"""


def link(path, out):
    details.private(path)
    if not path.is_file():
        raise ValueError("Missing photograph")
    return quote(os.path.relpath(path, out))


def strokes(points, cam, image, style):
    ids, _, _ = surface.visible(points, cam, tol=0.125 if style == "ring" else 0.025)
    if len(ids) < 3:
        return ""
    coords = detail_fit.native(visibility.project(points, cam.pose)[:, :2], image)
    pieces = np.split(ids, np.flatnonzero(np.diff(ids) > 1) + 1)
    lines = []
    for piece in pieces:
        if len(piece) < 3:
            continue
        path = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in coords[piece])
        lines.append(f'<path class="{style}" d="{path}"/>')
    return "".join(lines)


def panel(out, c, mesh, paths, cache):
    w, h = c["image"]
    a, b, u, v = c["box"]
    dx, dy = max(18, round((u - a) * 0.10)), max(18, round((v - b) * 0.16))
    x, y = max(0, a - dx), max(0, b - dy)
    width, height = min(u + dx, w) - x, min(v + dy, h) - y
    if width < 1 or height < 1:
        raise ValueError("Empty crop")
    href = link(Path(c["path"]), out)
    pose = np.array(c["pose"])
    key = tuple(pose), w, h
    if key not in cache:
        p, f = mesh
        disp, owner = visibility.raster(visibility.project(p, pose), f)
        cam = SimpleNamespace(pose=pose, valid=owner >= 0, disparity=disp)
        image = SimpleNamespace(shape=(h, w))
        cache[key] = "".join(strokes(pts, cam, image, style) for pts, style in paths)
    return f"""<figure><a href="{href}"><svg viewBox="{x} {y} {width} {height}" xmlns="http://www.w3.org/2000/svg">
    <image href="{href}" width="{w}" height="{h}"/>{cache[key]}</svg></a>
    <figcaption><b>{escape(c["split"])} · {c["capture"]} / {c["view"]}</b>
    <span>{u - a} × {v - b} px</span></figcaption></figure>"""


def review(bound, out, item):
    key = item["id"]
    meta, p, f = visibility.read(bound / "rigs", key)
    if meta["geometryHash"] != item["geometryHash"]:
        raise ValueError("Outdated rig")
    original = json.loads((bound / (key + ".json")).read_text())["curves"]
    paths = [
        (detail_fit.restore(original[b["index"]], p, f), "old")
        for b in item["baseline"]
        if b["pass"]
    ]
    for t in item["curves"]:
        paths.append((detail_fit.restore(t, p, f), "new" if t["checked"] else "maybe"))
    for r in item["rings"]:
        if r["candidate"]:
            circle = rings.circle(np.array([[*r["centre"], r["radius"]]]), 72)[0]
            paths.append(
                (np.vstack([circle, circle[0]]), "ring" if r["checked"] else "maybe")
            )
    body = (
        STYLE
        + """<a href="index.html">All bodies</a>
    <p>Native camera crops. Click a photo to see its full frame. The lines show visible fragments attached to the study mesh.
    A circle is a possible optical edge seen through the lamp cover. Its physical depth remains uncertain.</p>
    <input id="old" type="checkbox" checked><label for="old">Original fit supported again</label>
    <input id="new" type="checkbox" checked><label for="new">Refined fit</label>
    <input id="ring" type="checkbox" checked><label for="ring">Circular cue</label>
    <input id="maybe" type="checkbox"><label for="maybe">Rejected lines and circles</label>"""
    )
    cache = {}
    for part in [
        "headlamp",
        "tail lamp",
        "front door",
        "rear door",
        "front bumper",
        "rear bumper",
    ]:
        cards = [
            panel(out, c, (p, f), paths, cache)
            for c in item["details"]
            if c["part"] == part
        ]
        if cards:
            body += f"<h2>{part.capitalize()}</h2><section>{''.join(cards)}</section>"
    body += "<footer>Images from Yandex MAD-Cars · CC BY-NC-SA 4.0 · Local analysis only.</footer>"
    car = item["car"]
    title = escape(f"{car['year']} {car['make']} {car['name']} {car['edition']}")
    (out / (key + ".html")).write_text(inspect_refine.page(title, body))
    return f'<a href="{key}.html">{title}</a>'


def leads(commons, out, photos):
    cards = []
    for row in photos:
        if not row["page"].startswith("https://commons.wikimedia.org/wiki/File:"):
            raise ValueError("Unexpected photo page")
        path = commons / (row["sha1"] + ".jpg")
        if not path.exists():
            continue
        details.fetch(None, row, commons)
        href = link(path, out)
        name = escape(row["title"].removeprefix("File:"))
        cards.append(f"""<figure><a href="{href}"><img loading="lazy" src="{href}" alt="{name}"></a>
        <figcaption><a rel="noreferrer" href="{escape(row["page"])}">{name}</a>
        <span>{escape(row["artist"])} · {escape(row["license"])}</span></figcaption></figure>""")
    (out / "leads.html").write_text(
        inspect_refine.page(
            "Unregistered references",
            STYLE
            + '<a href="index.html">All bodies</a><p>Matched by name only. Check the generation, trim and direction. These images have no camera fit.</p><section>'
            + "".join(cards)
            + "</section>",
        )
    )
    return len(cards)


def queue(rows, results, commons):
    seen = set()
    for row in rows:
        key = row["id"]
        match = results.get(key, {})
        originals = sum(
            (commons / (p["sha1"] + ".jpg")).is_file() for p in row["leads"]
        )
        for choice in row["choices"]:
            if choice in seen or not re.fullmatch(r"[a-z0-9_-]+", choice):
                raise ValueError("Bad catalogue key")
            seen.add(choice)
            yield {
                "choice": choice,
                "body": key,
                "familyLeads": len(row["leads"]),
                "unregisteredFiles": originals,
                "reviewedBody": int(bool(match)),
                "freshAngles": match.get("fresh", 0),
                "closeups": match.get("details", 0),
                "refinedFragments": match.get("checked", 0),
            }


def score(rows):
    return (
        f"{sum(r['seated'] for r in rows)} / {sum(r['attempts'] for r in rows)}"
        if rows
        else "—"
    )


def panel_checks(folder, out, item, rows, kind="paint"):
    key = item["id"]
    doc = json.loads((folder / (key + ".json")).read_text())
    if doc.get("surface", "paint") != kind:
        raise ValueError("Wrong bumper study")
    if any(item[k] != doc[k] for k in ["id", "hash", "geometryHash", "attribution"]):
        raise ValueError("Bumper inputs changed")
    colors = {
        "replacement": "#34f7cf",
        "retained": "#ffb045",
        "overlap": "#ff6198",
        "other": "#a4baff",
        "open": "#ffffff",
        "unresolved": "#999999",
    }
    labels = {
        "replacement": "New skin",
        "retained": "Original depth",
        "overlap": "Possible overlap",
        "other": "Other surface",
        "open": "Open",
        "unresolved": "Unresolved",
    }
    cards = []
    total = hits = 0
    for frame, result in zip(doc["views"], rows, strict=True):
        if frame["frame"] != result["frame"] or frame["end"] != result["end"]:
            raise ValueError("Mismatched view")
        href = link(Path(frame["path"]), out)
        w, h = frame["image"]
        xy = detail_fit.native(
            np.array([s["xy"] for s in frame["samples"]]), SimpleNamespace(shape=(h, w))
        )
        x, y = np.maximum(0, xy.min(0) - [w * 0.1, h * 0.21])
        a, b = np.minimum([w, h], xy.max(0) + [w * 0.1, h * 0.21])
        marks = []
        for (u, v), hit in zip(xy, result["hits"], strict=True):
            status = hit["status"]
            total += 1
            hits += status == "replacement"
            marks.append(
                f'<circle cx="{u:.1f}" cy="{v:.1f}" r="{w / 160}" fill="{colors[status]}" stroke="#121821" stroke-width="{w / 800}"><title>{labels[status]}</title></circle>'
            )
        cards.append(f"""<figure><a href="{href}"><svg viewBox="{x} {y} {a - x} {b - y}">
        <image href="{href}" width="{w}" height="{h}"/>{"".join(marks)}</svg></a>
        <figcaption>{frame["end"].capitalize()} · Frame {frame["frame"]}</figcaption></figure>""")
    if not total:
        return "—"
    legend = " &nbsp; ".join(
        f'<span style="color:{v}">● {labels[k]}</span>' for k, v in colors.items()
    )
    page = f"""<a href="{key}.html">Details</a> · <a href="index.html">All bodies</a>
    <p>Dots show the first surface encountered on the modified geometry along a ray from each real photo. Original depth may include trim, badges or a retained tailgate. A masked region can span several parts.</p>
    {legend}<section style="margin-top:22px">{"".join(cards)}</section>
    <footer>Yandex MAD-Cars · CC BY-NC-SA 4.0 · Local diagnostics</footer>"""
    file = f"{key}-{kind}.html"
    (out / file).write_text(
        inspect_refine.page(escape(item["car"]["name"]) + " bumper " + kind, page)
    )
    return f'<a href="{file}">{hits} / {total}</a>'


def run(bound, results, commons, replay, bumpers, trim, out):
    details.private(out)
    cv2.setNumThreads(1)
    report = json.loads((results / "report.json").read_text())
    rows = json.loads((commons / "index.json").read_text())
    earlier = {
        i["id"]: i["rows"] for i in map(json.loads, replay.read_text().splitlines())
    }
    items = {r["id"]: r for r in report["results"]}
    panels = {
        r["id"]: r["rows"] for r in json.loads((bumpers / "report.json").read_text())
    }
    hardware = {
        r["id"]: r["rows"] for r in json.loads((trim / "report.json").read_text())
    }
    if not items.keys() <= {r["id"] for r in rows}:
        raise ValueError("Missing vehicle in queue")
    work = list(queue(rows, items, commons))
    out.mkdir(parents=True, exist_ok=False)
    with (out / "queue.csv").open("x", newline="") as file:
        table = csv.DictWriter(file, fieldnames=list(work[0]), lineterminator="\n")
        table.writeheader()
        table.writerows(work)
    photos = list(details.shortlist(rows, items))
    cached = leads(commons, out, photos)
    body = f"""<p>{len(rows)} bodies · {len(work):,} choices. Open a reviewed body to inspect its projected lines.
    Ray counts show the measured lamp insert reached within 30 mm. They do not measure complete coverage or visual quality.</p>
    <nav><a href="queue.csv">Catalogue queue</a><a href="leads.html">{cached} unregistered photos from {len(photos)} leads</a></nav>
    <div><table><thead><tr><th>Body</th><th>Close-ups</th><th>Prior lines supported again</th><th>Adjustments passed</th>
    <th>Optic cues passed</th><th>Earlier lamp rays</th><th>New lamp rays</th><th>Bumper paint</th><th>Bumper trim</th></tr></thead><tbody>"""
    for key, r in sorted(items.items()):
        if not re.fullmatch("[a-z0-9_-]+", key):
            raise ValueError("Bad model ID")
        item = json.loads((results / (key + ".json")).read_text())
        if item["id"] != key:
            raise ValueError("Mismatched study")
        live = review(bound, out, item)
        check = panel_checks(bumpers, out, item, panels[key])
        fittings = panel_checks(trim, out, item, hardware[key], "trim")
        old = item["baseline"]
        lens = item["rings"]
        body += f"""<tr><td>{live}</td><td>{r["details"]}</td><td>{sum(x["pass"] for x in old)} / {len(old)}</td>
        <td>{r["checked"]} / {r["proposed"]}</td><td>{sum(x["checked"] for x in lens)} / {len(lens)}</td>
        <td>{score(earlier.get(key))}</td><td>{score(report["swaps"].get(key))}</td><td>{check}</td><td>{fittings}</td></tr>"""
    (out / "index.html").write_text(
        inspect_refine.page("Close-up review", body + "</tbody></table></div>")
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    for name in ["bound", "results", "commons", "replay", "bumpers", "trim", "out"]:
        p.add_argument(name, type=Path)
    a = p.parse_args()
    run(a.bound, a.results, a.commons, a.replay, a.bumpers, a.trim, a.out)
