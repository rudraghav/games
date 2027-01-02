"""Two offline stages. Stop for model identity review before using any depth."""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

if __package__:
    from . import inspect_refine, intake, orbits, refine, screen, shortlist
else:
    import inspect_refine
    import intake
    import orbits
    import refine
    import screen
    import shortlist


def required(plan):
    selected = set(plan["pull"])
    return {
        row["id"]
        for row in plan["catalogue"]
        if selected.intersection(row["candidates"] + row["reviewed"])
    }


def export(run, models):
    rigs = run / "rigs"
    rigs.mkdir(exist_ok=True)
    if not models or not all(re.fullmatch("[a-z0-9_-]+", m) for m in models):
        raise ValueError("Missing or invalid rig list")
    # Decode only the required bodies, even for a full-catalogue source search.
    # A changed binding invalidates a pose just as a changed GLB does.
    with TemporaryDirectory(dir=run) as tmp:
        script = Path(__file__).with_name("rig.mjs")
        subprocess.run(
            ["node", str(script), tmp, *sorted(models)],
            check=True,
            timeout=900,
            stdout=subprocess.DEVNULL,
        )
        for path in Path(tmp).iterdir():
            dest = rigs / path.name
            if dest.exists():
                if dest.read_bytes() != path.read_bytes():
                    raise ValueError(
                        f"Changed rig {dest.name}. Re-screen in a new study."
                    )
            else:
                dest.hardlink_to(path)


def scan(photo, run, out):
    plans = sorted((run / "raw").glob("plan*.json"))
    if not plans:
        raise ValueError("Run harvest first")
    models = set().union(*(required(json.loads(p.read_text())) for p in plans))
    export(run, models)
    for plan in plans:
        screen.screen(
            run / "raw", run / "rigs", photo / "car.onnx", run / "screen", plan
        )
    shortlist.write(run, out, Path("apps/bay06/public/cars"))


def study(photo, run, out, weights, selection):
    jobs = json.loads(selection.read_text())
    export(run, {r["id"] for r in jobs})
    out.mkdir(exist_ok=False)
    matches = out / "matches.json"
    poses = out / "poses.json"
    intake.prepare(run / "raw", selection, matches, photo)
    orbits.prepare(photo, weights, run, matches, poses)
    refine.batch(photo, run, poses, out / "fit")
    report = out / "fit/report.json"
    inspect_refine.write(photo, run, poses, report, out / "gallery")
    if any(row["accepted"] for row in json.loads(report.read_text())["results"]):
        script = Path(__file__).with_name("review.mjs")
        subprocess.run(
            ["node", str(script), str(report), "--check"], check=True, timeout=900
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("photo", type=Path)
    parser.add_argument("run", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--reviewed", type=Path)
    parser.add_argument("--weights", type=Path)
    args = parser.parse_args()
    if args.output.exists():
        parser.error("Choose a fresh destination")
    if not args.output.resolve().is_relative_to(Path(".vercel").resolve()):
        parser.error("Keep results in the private .vercel directory")
    if bool(args.reviewed) != bool(args.weights):
        parser.error("Specify both --reviewed and --weights for depth fitting")
    if args.reviewed:
        study(args.photo, args.run, args.output, args.weights, args.reviewed)
        subprocess.run(
            [
                sys.executable,
                "-B",
                str(Path(__file__).with_name("boundaries.py")),
                str(args.photo),
                str(args.run),
                str(args.output / "poses.json"),
                str(args.output / "boundaries"),
            ],
            check=True,
        )
    else:
        scan(args.photo, args.run, args.output)
