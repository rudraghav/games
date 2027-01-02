"""Plan fleet-wide coverage and collect bounded, resumable walkarounds privately."""

import argparse
import concurrent.futures
import hashlib
import json
import re
import time
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import local

if __package__:
    from . import frames, index
else:
    import frames
    import index


def plan(photo):
    catalogue = json.loads((photo / "catalogue.json").read_text())
    records = json.loads((photo / "captures.json").read_text())
    from collections import Counter

    queue = index.review_queue(catalogue["cars"], records, Counter())
    reviews = photo / "review.json"
    prior = (
        {r["id"]: r for r in json.loads(reviews.read_text())}
        if reviews.exists()
        else {}
    )
    rows = []
    for car, match in zip(catalogue["cars"], queue, strict=True):
        key = car["id"]
        choices = [key] + [v["id"] for v in catalogue["variants"] if v["base"] == key]
        review = prior.get(key, {})
        known = [
            v["capture"]
            for v in (review, review.get("confirmation", {}))
            if "capture" in v
            and str(v["capture"]) in records
            and index.matches(car, records[str(v["capture"])])
        ]
        leads = [x for x in match["candidates"] if x not in known]
        rows.append(
            {
                "id": key,
                "body": [car["make"], car["name"], car["edition"], car["year"]],
                "choices": choices,
                "available": match["count"],
                "reviewed": known,
                "candidates": leads,
                "needsPhotos": not (leads or known),
            }
        )
    return rows


def select(rows, models, limit, include, previous=()):
    bases = {r["id"] for r in rows}
    if models and not set(models) <= bases:
        raise ValueError("Unknown base ID")
    rows = sorted(
        (r for r in rows if not models or r["id"] in models),
        key=lambda r: (not r["reviewed"], -len(r["choices"]), r["id"]),
    )
    # Round robin by rank. Two generations of the same family may share a lead.
    order = [
        r["candidates"][i] for i in range(3) for r in rows if i < len(r["candidates"])
    ]
    if include:
        order = [c for r in rows for c in r["reviewed"]] + order
    return [k for k in dict.fromkeys(order) if k not in previous][:limit]


def sample(views, n):
    # Stratify before the first download. Reserve shots near the largest
    # remaining gaps when refining an incomplete orbit.
    remaining = set(views)
    if not remaining or min(remaining) < 0 or max(remaining) > 99 or not 12 <= n <= 48:
        raise ValueError("Invalid sampled views")
    selected = []
    for i in range(min(n, len(remaining))):
        v = min(remaining, key=lambda x: (abs(x - i * 100 / n), x))
        remaining.remove(v)
        selected.append(v)
    return sorted(selected)


def save(path, raw):
    with NamedTemporaryFile(dir=path.parent) as tmp:
        tmp.write(raw)
        tmp.flush()
        path.hardlink_to(tmp.name)


def fetch(root, capture, view, thread):
    import requests

    path = root / str(capture) / f"{view:02}.jpg"
    if path.is_file():
        data = path.read_bytes()
    else:
        if not hasattr(thread, "http"):
            thread.http = requests.Session()
        for attempt in range(2):
            try:
                with thread.http.get(
                    f"{frames.BASE}/{capture}/{view}.jpg",
                    stream=True,
                    allow_redirects=False,
                    timeout=(8, 18),
                ) as response:
                    if response.status_code == 404:
                        return None
                    if (
                        response.status_code != 200
                        or response.headers.get("Content-Type", "").split(";")[0]
                        != "image/jpeg"
                    ):
                        raise RuntimeError(
                            f"Photo source returned {response.status_code}"
                        )
                    data = response.raw.read(8000001)
                break
            except (requests.ConnectionError, requests.Timeout, OSError):
                if attempt:
                    return None
                time.sleep(1)
    if (
        not data.startswith(b"\xff\xd8")
        or not data.endswith(b"\xff\xd9")
        or len(data) > 8000000
    ):
        raise ValueError("Invalid or oversized photo")
    if not path.exists():
        save(path, data)
    return {"view": view, "file": path.name, "sha256": hashlib.sha256(data).hexdigest()}


def collect(photo, out, ids, count):
    records = json.loads((photo / "captures.json").read_text())
    thread = local()
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for capture in ids:
            views = sample(records[str(capture)]["views"], count)
            dest = out / str(capture)
            dest.mkdir(parents=True, exist_ok=True)
            futures = [pool.submit(fetch, out, capture, n, thread) for n in views]
            rows = [row for f in futures if (row := f.result()) is not None]
            result = {
                "capture": capture,
                "source": frames.SOURCE,
                "license": frames.LICENSE,
                "frames": rows,
            }
            path = dest / "views.json"
            if path.exists():
                if json.loads(path.read_text()) != result:
                    raise ValueError("Changed capture, use a fresh output")
            elif len(rows) == len(views):
                save(path, json.dumps(result, indent=2).encode())
            print(capture, len(rows), "/", len(views), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("photo", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--bases", nargs="+")
    parser.add_argument("--captures", type=int, default=0)
    parser.add_argument("--views", type=int, default=24)
    parser.add_argument("--include-reviewed", action="store_true")
    parser.add_argument("--supplement", help="New manifest name for a follow-up batch")
    args = parser.parse_args()
    if args.captures < 0 or not 12 <= args.views <= 48:
        parser.error("Invalid batch size")
    args.out.mkdir(exist_ok=True, parents=True)
    rows = plan(args.photo)
    previous = set()
    path = args.out / "plan.json"
    if args.supplement:
        if not path.is_file() or not re.fullmatch("[a-z0-9_-]{1,48}", args.supplement):
            parser.error("A supplement requires an existing plan and a simple name")
        path = args.out / ("plan-" + args.supplement + ".json")
        for other in sorted(args.out.glob("plan*.json")):
            if other == path:
                continue
            data = json.loads(other.read_text())
            if data["catalogue"] != rows:
                raise ValueError("Catalogue changed")
            previous.update(data["pull"])
    ids = select(rows, args.bases, args.captures, args.include_reviewed, previous)
    data = {"catalogue": rows, "pull": ids, "views": args.views}
    if path.exists():
        if json.loads(path.read_text()) != data:
            raise ValueError("Changed plan, use a fresh output")
    else:
        save(path, json.dumps(data, indent=2).encode())
    print(
        len(rows),
        "bodies",
        sum(len(r["choices"]) for r in rows),
        "choices",
        len(ids),
        "walkarounds",
        flush=True,
    )
    if ids:
        collect(args.photo, args.out, ids, args.views)
