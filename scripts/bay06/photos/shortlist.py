"""Show the best front, rear and two side frames next to the actual catalogue rig."""

import argparse
import hashlib
import json
import os
import re
from html import escape
from math import cos, pi
from pathlib import Path
from urllib.parse import quote

if __package__:
    from .inspect_refine import page
else:
    from inspect_refine import page


def keyframes(row):
    # The camera angle is inferred, so do not label the resulting views as fact.
    poses = [p for p in row.get("cameras", []) if p["view"] in row["selected"]]
    views = []
    for angle in (-pi / 2, 0, pi / 2, pi):
        if not poses:
            break
        item = max(
            poses, key=lambda p, a=angle: cos(p["pose"][0] - a) - 0.015 * p["error"]
        )
        views.append(item["view"])
        poses.remove(item)
    return views


def rank(row):
    return (
        not row["ready"],
        -row.get("sectors", 0),
        -len(row["selected"]),
        row.get("meanError", 999),
        row["capture"],
    )


def write(run, output, assets):
    plan = json.loads((run / "raw/plan.json").read_text())
    by_id = {r["id"]: r for r in plan["catalogue"]}
    groups = {}
    for p in sorted((run / "screen").glob("*.json")):
        item = json.loads(p.read_text())
        capture = int(item["capture"])
        directory = run / "raw" / str(capture)
        payload = (directory / "views.json").read_bytes()
        if item["hash"] != hashlib.sha256(payload).hexdigest():
            raise ValueError("Screened photos changed")
        manifest = json.loads(payload)
        for r in item["results"]:
            model = r["id"]
            if model not in by_id or not re.fullmatch(r"[a-z0-9_-]+", model):
                raise ValueError("Invalid body")
            car = by_id[model]
            if capture not in car["reviewed"] + car["candidates"]:
                raise ValueError("Wrong model family")
            views = keyframes(r)
            if not views:
                frames = manifest["frames"]
                views = [frames[i * len(frames) // 4]["view"] for i in range(4)]
            photos = [directory / f"{int(n):02}.jpg" for n in views]
            groups.setdefault(model, []).append(
                {**r, "photos": photos, "capture": capture}
            )

    def image(file, alt):
        if not file.is_file():
            raise ValueError("Missing local image")
        href = quote(os.path.relpath(file, output.parent))
        return f'<a href="{href}"><img loading="lazy" src="{href}" alt="{alt}"></a>'

    body = """<p>Inspect the catalogue model beside the clearest available angles. Check the generation, roof, door count, lights and accessories. Camera coverage cannot establish identity. Select a photo to see the original.</p>
    <style>.angles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:8px}
    .angles img{object-fit:contain;background:#222932;aspect-ratio:1.65;margin:3px 0}
    .angles a:first-child img{background:#d2d8de}h3{font-size:1rem;font-weight:500;color:#b7c2cd}</style>"""
    for model, rows in sorted(groups.items()):
        car = by_id[model]
        title = escape(" ".join(map(str, car["body"])))
        body += f"<h2>{title}</h2><small>{model}</small>"
        for r in sorted(rows, key=rank):
            state = "Check identity" if r["ready"] else "Skip · " + escape(r["reason"])
            body += f'<h3>{r["capture"]} &nbsp; / &nbsp; {state} · {len(r["selected"])} selected angles</h3><div class="angles">'
            body += image(assets / (model + ".png"), title)
            body += (
                "".join(image(src, "Angle " + src.stem) for src in r["photos"])
                + "</div>"
            )
    body += "<footer>Yandex MAD-Cars · CC BY-NC-SA 4.0 · for private review</footer>"
    with output.open("x") as stream:
        stream.write(page("Walkaround review", body))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--cars", type=Path, default=Path("apps/bay06/public/cars"))
    args = parser.parse_args()
    write(args.run, args.out, args.cars)
