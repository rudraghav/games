"""Private, offline side-by-side review. No dataset files in the game bundle."""

import argparse
import base64
import json
import os
from pathlib import Path
from urllib.parse import quote

import numpy as np

if __package__:
    from . import depth, estimate, visibility
else:
    import depth
    import estimate
    import visibility


def surface(path, height):
    vertices, faces = [], []
    with path.open() as obj:
        for line in obj:
            if line.startswith("v "):
                vertices.append(line[2:].split())
            elif line.startswith("f "):
                faces.append(line[2:].split())
    p = np.array(vertices, float)
    p[:, 1] -= height / 2
    return p, np.array(faces, np.uint32) - 1


def shade(mesh, pose):
    p, f = mesh
    _, owner = visibility.raster(visibility.project(p, pose), f)
    visible = owner >= 0
    ids = f[owner[visible]]
    a, b, c = p[ids[:, 0]], p[ids[:, 1]], p[ids[:, 2]]
    n = np.cross(b - a, c - a)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    screen, toward = visibility.axes(pose)
    n[n @ toward < 0] *= -1
    light = toward * 0.55 - screen[:, 1] * 0.75 - screen[:, 0] * 0.36
    values = np.zeros(owner.shape, np.uint8)
    values[visible] = np.clip(71 + 176 * (n @ light), 30, 255)
    return values, owner


def inspect(photo, work, folder, report):
    compiled = json.loads((folder / "depth.json").read_text())
    jobs = {r["id"]: r for r in json.loads(report.read_text())["results"]}
    cars = {
        r["id"]: r for r in json.loads((photo / "catalogue.json").read_text())["cars"]
    }
    output = []
    for row in compiled["results"]:
        if not row.get("depthChecks"):
            continue
        model = row["id"]
        job = jobs[model]
        meta, p, f = visibility.read(photo, model)
        if (
            row["hash"] != job["hash"]
            or meta["hash"] != job["hash"]
            or row["capture"] != job["capture"]
        ):
            raise ValueError("Reconstruction belongs to another input")
        with np.load(folder / (model + ".labels.npz"), allow_pickle=False) as data:
            if str(data["geometryHash"]) != meta["geometryHash"]:
                raise ValueError("Face order changed")
            parts = data["label"]
            suggested = data["suggested"]
        shell = surface(folder / (model + ".depth.obj"), job["space"]["height"])
        shots = []
        car = cars[model]
        for check in row["depthChecks"]:
            number = check["view"]
            pose = next(
                v["pose"]
                for v in job["calibration"]
                if v["view"] == number and v["split"] == "test"
            )
            mask, disp, labels, confidence = depth.read_frame(
                photo, work / "photos", job, number
            )
            labels[confidence < 128] = 0
            lo, hi = np.percentile(disp[mask != 0], [2, 98])
            relative = np.where(
                mask != 0,
                np.clip(1 + 254 * (disp - lo) / max(hi - lo, 1e-6), 1, 255),
                0,
            )
            donor, owner = shade((p, f), pose)
            consensus = np.where(owner >= 0, parts[owner.clip(0)], 0)
            extended = np.where(owner >= 0, suggested[owner.clip(0)], 0)
            clay, _ = shade(shell, pose)
            y, x = np.nonzero((mask != 0) | (clay != 0) | (donor != 0))
            left, top = max(0, int(x.min()) - 10), max(0, int(y.min()) - 10)
            box = np.s_[top : y.max() + 11, left : x.max() + 11]
            packed = np.stack(
                [a[box] for a in (labels, relative, clay, donor, consensus, extended)],
                axis=-1,
            ).astype("uint8")
            path = photo / str(int(row["capture"])) / f"{number:02}.jpg"
            shots.append(
                {
                    **check,
                    "file": quote(os.path.relpath(path, folder)),
                    "left": left,
                    "top": top,
                    "w": packed.shape[1],
                    "h": packed.shape[0],
                    "raw": base64.b64encode(packed.tobytes()).decode("ascii"),
                }
            )
        output.append(
            {
                "id": model,
                "name": car["make"] + " " + car["name"],
                "shots": shots,
                "capture": row["capture"],
                "license": row["license"],
                "fraction": row["labelAreaFraction"],
                "extended": row["extended"]["areaFraction"],
            }
        )
    template = Path(__file__).with_name("review-depth.html").read_text()
    payload = json.dumps(
        {"cars": output, "parts": estimate.NAMES}, allow_nan=False
    ).replace("<", r"\u003c")
    with (folder / "inspect.html").open("x") as page:
        page.write(template.replace("<!--PAYLOAD-->", payload))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("photo", "work", "folder", "report"):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    inspect(args.photo, args.work, args.folder, args.report)
