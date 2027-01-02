"""Create a local-only visual check with no remote images or JavaScript."""

import argparse
import html
import json
import re
from pathlib import Path

import cv2
import numpy as np

if __package__:
    from . import shape
else:
    import shape

CSS = """
*{box-sizing:border-box}body{margin:0 auto;max-width:1280px;background:#111419;color:#f5f6f7;font:16px/1.45 system-ui;padding:3vw}
h1{font-size:clamp(30px,4vw,52px);letter-spacing:-.04em;line-height:1.05;margin:.25em 0} p,footer{color:#b7c2cd;max-width:72ch}
small{color:#94a5b8;letter-spacing:.12em;font-weight:600}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr));gap:16px}
figure{margin:0;background:#20252c;border-radius:8px;overflow:hidden}svg,img{display:block;width:100%}
figcaption{padding:8px 14px;display:flex;justify-content:space-between;font-size:14px}
polygon{fill:none;stroke-width:1;stroke-linejoin:round}.old{stroke:#ffad52}.new{stroke:#25fedd}
#old:not(:checked)~section .old,#new:not(:checked)~section .new{display:none}
#old{accent-color:#ffad52}#new{accent-color:#25fedd}label{cursor:pointer;margin-right:20px;font-weight:550}
input{margin:18px 6px 22px 0}label[for=old]{color:#ffad52}label[for=new]{color:#25fedd}
img{border-radius:8px;margin:12px 0}footer{margin-top:28px;font-size:13px}
"""


def write(folder, model):
    if not re.fullmatch(r"[a-z0-9_-]+", model):
        raise ValueError("Unknown model")
    report = json.loads((folder / "report.json").read_text())
    row = next(r for r in report["results"] if r["id"] == model and r["accepted"])
    meta = json.loads((folder.parent / (model + ".json")).read_text())
    car = meta["car"]
    title = html.escape(f"{car['make']} {car['name']} · {car['year']}")
    points = (
        np.fromfile(
            folder.parent / (model + ".bin"), dtype="<f4", count=meta["vertices"] * 3
        )
        .reshape(-1, 3)
        .astype(float)
    )
    new = shape.warp(
        points, shape.weights(points, row["space"]), np.array(row["offsets"])
    )
    center = [0, car["height"] / 2, 0]
    views = []
    for item in row["calibration"]:
        if item["split"] != "test":
            continue
        view = int(item["view"])

        def outline(x, pose=item["pose"]):
            uv = shape.project(x - center, pose)
            polygon = cv2.convexHull(uv.astype(np.float32))[:, 0, :]
            return " ".join(f"{a:.2f},{b:.2f}" for a, b in polygon), polygon

        old, hull = outline(points)
        fitted, _ = outline(new)
        x, y = (hull.min(axis=0) + hull.max(axis=0)) / 2
        w = max(np.ptp(hull[:, 0]) * 1.27, np.ptp(hull[:, 1]) * 1.93)
        frame = f"{x - w / 2:.2f} {y - w * 0.3125:.2f} {w:.2f} {w * 0.625:.2f}"
        views.append(f"""<figure><svg viewBox="{frame}" role="img" aria-label="View {view}">
        <image href="../{int(row["capture"])}/{view:02}.jpg" width="640" height="480" preserveAspectRatio="xMidYMid meet"/>
        <polygon class="old" points="{old}"/><polygon class="new" points="{fitted}"/></svg>
        <figcaption>View {view:02}<span>Held out</span></figcaption></figure>""")
    test = row["test"]
    content = f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>{title} | Bay 06</title><style>{CSS}</style><body>
    <small>BAY 06 &nbsp; / &nbsp; PRIVATE RESEARCH</small><h1>{title}</h1>
    <p>The estimated outer contour error fell from {test["before"]:.2f} to {test["after"]:.2f} pixels on a 640 × 480 canvas.
    These lines follow the convex envelope, so they bridge recesses between the wheels. Toggle each outline to inspect the roof and glass.</p>
    <input id="old" type="checkbox" checked><label for="old">Original</label>
    <input id="new" type="checkbox" checked><label for="new">Photo fit</label>
    <section>{"".join(views)}</section>"""
    if (folder / (model + ".jpg")).exists():
        content += f'<h2>In the garage</h2><p>Original shape on the left, fitted shape on the right. Both use the updated parts.</p><img src="{model}.jpg" alt="Stock and modified builds in Chrome">'
    content += f"<footer>Images from {html.escape(row['source'])} · capture {int(row['capture'])} · {html.escape(row['license'])}. Local projections and fitted meshes for review only.</footer></body></html>"
    with (folder / (model + ".html")).open("x") as out:
        out.write(content)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("model")
    args = parser.parse_args()
    write(args.folder, args.model)
