"""Bind human-reviewed body IDs to a batch of walkarounds without copying photos."""

import argparse
import hashlib
import json
import re
from pathlib import Path


def prepare(root, selection, output, archive=None):
    jobs = json.loads(selection.read_text())

    def seal(job):
        number = job["capture"]
        if type(number) is not int or number < 0:
            raise ValueError("Invalid capture")
        folder = root / str(number)
        if (
            archive is not None
            and not (folder / "views.json").exists()
            and (archive / str(number) / "views.json").is_file()
        ):
            folder = archive / str(number)
        manifest = folder / "views.json"
        if number > 10_000_000:
            # Supplied photos live outside the dataset's numeric namespace.
            record = job["local"]
            paths = sorted(folder.glob("[0-9][0-9].jpg"))
            if not 12 <= len(paths) <= 48 or any(
                p.is_symlink() or p.stat().st_size > 8_000_000 for p in paths
            ):
                raise ValueError(
                    "Expected 12 to 48 numbered local JPEGs up to 8 MB each"
                )
            if not all(
                record.get(k, "").strip()
                for k in ("source", "license", "brand", "model")
            ):
                raise ValueError("Missing vehicle or photo provenance")
            frames = [
                {
                    "file": p.name,
                    "view": int(p.stem),
                    "sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
                }
                for p in paths
            ]
            payload = {
                "source": record["source"],
                "license": record["license"],
                "capture": number,
                "frames": frames,
            }
            if manifest.exists():
                if json.loads(manifest.read_text()) != payload:
                    raise ValueError("Changed local capture. Use a fresh capture ID")
            else:
                with manifest.open("x") as f:
                    json.dump(payload, f, indent=2)
        elif "local" in job:
            raise ValueError("Use an ID above 10000000 for local photos")
        digest = hashlib.sha256(manifest.read_bytes()).hexdigest()
        if job.get("viewsHash", digest) != digest:
            raise ValueError("Previously reviewed views changed")
        job["viewsHash"] = digest

    for job in jobs:
        if not re.fullmatch(r"[a-z0-9_-]+", job["id"]):
            raise ValueError("Invalid model ID")
        seal(job)
        if "confirmation" in job:
            seal(job["confirmation"])
    with output.open("x") as f:
        json.dump(jobs, f, indent=2)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("selection", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    prepare(args.root, args.selection, args.output)
