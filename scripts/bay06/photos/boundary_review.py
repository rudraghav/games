"""Local, script-free contact sheets of projected 3D traces on unseen views."""

import csv
import json
import os
from html import escape
from urllib.parse import quote

import cv2
import numpy as np

if __package__:
    from . import inspect_depth, inspect_refine
else:
    import inspect_depth
    import inspect_refine

LABELS = {
    "lamp": ("Lamps", "#ffd15a"),
    "reflector": ("Reflector cues", "#ff80bc"),
    "window": ("Window edges", "#63edff"),
    "door": ("Door seams", "#a4ff91"),
    "bumper": ("Bumper joins", "#b9a1ff"),
}


def name(car):
    return escape(f"{car['make']} {car['name']} · {car['year']}")


def controls():
    css = """
    path{stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 1px #000)}
    path.pending{stroke-dasharray:4 3;opacity:.8}
    #pending:not(:checked)~section .pending{display:none}
    #geometry:not(:checked)~section .geometry{display:none}
    #geometry:checked~section .photo{display:none}
    #wide:checked~section{grid-template-columns:1fr}
    label{white-space:nowrap;font-size:14px}figcaption{color:#c5ced9}
    section{margin-bottom:30px}footer{margin-top:10px}input{margin:8px 3px}
    """
    buttons = ""
    for key, (label, color) in LABELS.items():
        css += f".{key}{{stroke:{color}}}#{key}:not(:checked)~section .{key}{{display:none}}#{key}{{accent-color:{color}}}label[for={key}]{{color:{color}}}"
        buttons += f'<input type="checkbox" id="{key}" checked><label for="{key}">{label}</label>'
    return f"""<style>{css}</style>{buttons}<br>
    <input type="checkbox" id="geometry"><label for="geometry">Switch photos to shaded mesh</label>
    <input type="checkbox" id="pending"><label for="pending">Show unconfirmed traces</label>
    <input type="checkbox" id="wide"><label for="wide">Enlarge photos</label>"""


def diagnostic(out, key, mesh, pose, roles):
    """Use the same camera and original triangles. No game shaders or textures."""
    values, owner = inspect_depth.shade(mesh, pose)
    colors = np.array(
        [
            [0.93, 0.81, 0.72],
            [0.62, 0.43, 0.28],
            [1, 0.97, 0.91],
            [0.39, 0.34, 0.31],
            [0.51, 0.60, 0.78],
        ]
    )
    canvas = np.full((*owner.shape, 3), [32, 26, 21], np.uint8)
    visible = owner >= 0
    canvas[visible] = (values[visible, None] * colors[roles[owner[visible]]]).astype(
        np.uint8
    )
    name = key + ".png"
    if not cv2.imwrite(str(out / name), canvas):
        raise OSError("Cannot write geometry check")
    return name


def figure(out, path, number, items, curves, geometry):
    h, w = cv2.imread(str(path)).shape[:2]
    scale = min(640 / w, 480 / h)
    nw, nh = round(w * scale), round(h * scale)
    x, y = (640 - nw) // 2, (480 - nh) // 2
    links = []
    visible = 0
    for entry in items:
        curve = curves[entry["trace"]]
        lines = entry["lines"]
        if not lines:
            continue
        visible += int(curve["checked"])
        data = "".join(
            "M" + " ".join(f"{u:g},{v:g}" for u, v in line) for line in lines
        )
        cls = curve["kind"] + ("" if curve["checked"] else " pending")
        links.append(
            f'<path class="{cls}" d="{data}"><title>{LABELS[curve["kind"]][0]} · {entry["score"]:.0%} supported in this view</title></path>'
        )
    href = quote(os.path.relpath(path, out))
    # Match the exact letterboxing used by the camera solver.
    return f"""<figure><svg viewBox="{x} {y} {nw} {nh}" role="img" aria-label="Reserved view {number}">
    <image class="photo" href="{href}" width="{nw}" height="{nh}" x="{x}" y="{y}" preserveAspectRatio="none"/>
    <image class="geometry" href="{geometry}" x="0" y="0" width="640" height="480"/>
    {"".join(links)}</svg><figcaption><a href="{href}">Original {number:02}</a><span>{visible} checked traces in view</span></figcaption></figure>"""


def model_page(out, record, pictures, meta, mesh):
    curves = record["curves"]
    roles = np.zeros(meta["triangles"], np.uint8)
    for node in meta["nodes"]:
        key = node["name"]
        if node.get("lens") or key.startswith(("headlight", "taillight")):
            role = 4
        elif key.startswith(("glass", "window")):
            role = 1
        elif key.startswith(("body", "door", "bumper", "paint")):
            role = 2
        elif key.startswith(("tire", "trim", "tyre", "rubber")):
            role = 3
        else:
            continue
        roles[node["first"] : node["end"]] = role
    count = sum(t["checked"] for t in curves)
    body = f"""<nav><a href="index.html">All cars</a><strong>{count} of {len(curves)} traces passed</strong></nav>
    <p>Each line follows the visible mesh. Solid lines passed the reserved photo checks.
    Dashed proposals lack support. A trace can cover only part of a lens, panel or seam.
    Reflector cues mark persistent bright or coloured patches. The photos cannot reveal their internal shape.
    Switch to the shaded mesh for a geometry check under the same camera. It uses flat materials without game lighting.</p>"""
    if count:
        body += f'<p><a href="{record["id"]}.obj" download>Download checked 3D curves</a> · Garage coordinates in metres</p>'
    if record["pairs"]:
        body += "<details><summary>Matched lamp shells</summary><p>Each pair is a candidate from the existing mesh. Both sides need support in every reserved set. Keep all stock faces until an independent fit test passes.</p><div><table><thead><tr><th>Primitive</th><th>End</th><th>Seed faces</th><th>Triangles</th><th>Training views per side</th><th>Holdout</th></tr></thead><tbody>"
        for pair in record["pairs"]:
            status = "Both sides" if pair["checked"] else "Unconfirmed"
            body += f"<tr><td>{escape(pair['node'])}</td><td>{pair['end']}</td><td>{pair['seeds'][0]} / {pair['seeds'][1]}</td><td>{pair['triangles']}</td><td>{pair['views'][0]} / {pair['views'][1]}</td><td>{status}</td></tr>"
        body += "</tbody></table></div></details>"
    body += controls()
    for i, s in enumerate(record["sources"]):
        items = [
            figure(
                out,
                path,
                n,
                lines,
                curves,
                diagnostic(out, f"{record['id']}-{j}-{n:02}", mesh, pose, roles),
            )
            for j, path, n, lines, pose in pictures
            if j == i
        ]
        title = "Second walkaround" if i else "Reserved angles"
        body += f"<h2>{title}</h2><section>{''.join(items)}</section><footer>{escape(s['source'])} · {s['capture']} · {escape(s['license'])}</footer>"
    (out / (record["id"] + ".html")).write_text(
        inspect_refine.page(name(record["car"]), body)
    )


def index(out, report, run, kinds):
    rows = report["results"]
    results = {row["id"]: row for row in rows}
    catalogue = json.loads((out / "rigs/catalogue.json").read_text())
    cars = {r["id"]: r for r in catalogue["cars"]}
    sources = run / "commons/sources.json"
    leads = (
        json.loads(sources.read_text())
        if sources.is_file()
        else json.loads((run / "raw/plan.json").read_text())["catalogue"]
    )
    by_id = {r["id"]: r for r in leads}
    with (out / "queue.csv").open("x", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(
            [
                "choice",
                "base",
                "shared",
                "body",
                "next_action",
                "captures",
                "checked_pairs",
                *kinds,
            ]
        )
        for row in catalogue["cars"] + catalogue["variants"]:
            key = row.get("base", row["id"])
            record = results.get(key)
            source = by_id[key]
            if record:
                action = (
                    "check geometry"
                    if record["captures"] == 2
                    else "obtain second walkaround"
                )
            elif source["available"]:
                action = "review model generation"
            elif source.get("commons"):
                action = "inspect category leads"
            else:
                action = "source photographs"
            writer.writerow(
                [
                    row["id"],
                    key,
                    int("base" in row),
                    " ".join(map(str, source["body"])),
                    action,
                    record["captures"] if record else 0,
                    record["checkedPairs"] if record else "",
                    *[record[k]["checked"] if record else "" for k in kinds],
                ]
            )
    menu = ""
    for row in sorted(rows, key=lambda r: -sum(r[k]["checked"] for k in kinds)):
        cells = "".join(
            f"<td>{row[k]['checked']} / {row[k]['proposed']}</td>" for k in kinds
        )
        menu += f'<tr><td><a href="{row["id"]}.html">{name(cars[row["id"]])}</a></td><td>{row["captures"]}</td><td>{row["checkedPairs"]} / {row["candidatePairs"]}</td>{cells}</tr>'
    captions = "".join(f"<th>{LABELS[k][0]}</th>" for k in kinds)
    content = f"""<p>Choose a car to compare its recovered edges with photos kept out of training.
    Each cell shows traces that passed / traces proposed. The counts describe fragments. They cannot establish that a whole panel fits.</p>
    <div><table><thead><tr><th>Body</th><th>Captures</th><th>Lamp pairs</th>{captions}</tr></thead><tbody>{menu}</tbody></table></div>
    <nav><a href="queue.csv">All {len(cars) + len(catalogue["variants"]):,} catalogue choices ↓</a></nav>
    <p>A passing trace needs image evidence along most of its visible length and a majority of usable reserved views. When another walkaround is available, it must pass there too. Reflector cues require two supporting views per set.</p>"""
    if report.get("swaps"):
        content += """<h2>Replacement checks</h2>
        <p>From the reserved cameras, the stock ray must land on the expected lens within 3 mm.
        The next ray must reach a measured Matrix LED or Edge line assembly within 30 mm of that point, with Circuit and GT bumpers installed.
        A complete sample requires the original mesh to be gone and all rays to pass, with at least three on each side per capture. Inspect the remaining gaps by hand.</p>
        <div><table><thead><tr><th>Body</th><th>End</th><th>Source</th><th>Stock removed</th><th>Rays</th><th>On stock</th><th>On replacement</th><th>Result</th></tr></thead><tbody>"""
        for key, tests in report["swaps"].items():
            for t in tests:
                removed = "Yes" if t["removed"] else "No"
                result = "Complete sample" if t["complete"] else "Check fit"
                content += f'<tr><td><a href="{key}.html">{name(cars[key])}</a></td><td>{t["end"]}</td><td>{escape(t["node"])}</td><td>{removed}</td><td>{t["attempts"]}</td><td>{t["seen"]}</td><td>{t["seated"]}</td><td>{result}</td></tr>'
        content += "</tbody></table></div>"
    (out / "index.html").write_text(
        inspect_refine.page("Surface detail review", content)
    )
