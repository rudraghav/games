"""Mine native part close-ups and score 3D detail fits on unseen frames."""

import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

import cv2
import numpy as np

if __package__:
    from . import boundaries, details, orbits, rings, shells, surface, visibility
    from . import detail_fit as fit
else:
    import boundaries
    import detail_fit as fit
    import details
    import orbits
    import rings
    import shells
    import surface
    import visibility


def regions(cam, image):
    for code, part in (
        (8, "headlamp"),
        (4, "tail lamp"),
        (5, "front bumper"),
        (1, "rear bumper"),
        (2, "rear door"),
        (6, "front door"),
    ):
        binary = (cam.labels == code) & cam.valid
        count, labels, stats, _ = cv2.connectedComponentsWithStats(
            binary.astype(np.uint8)
        )
        for i in sorted(range(1, count), key=lambda i: -stats[i, 4])[:2]:
            x, y, w, h, area = map(int, stats[i])
            if area < 60 or area < w * h * 0.19:
                continue
            origin, end = (
                fit.native(np.array([[x, y], [x + w, y + h]], float) - 0.5, image) + 0.5
            )
            a, b, c, d = np.rint([*origin, *end]).astype(int)
            if (
                min(c - a, d - b) < 30
                or max(c - a, d - b) < 100
                or a < 1
                or b < 1
                or c >= image.shape[1]
                or d >= image.shape[0]
            ):
                continue
            patch = image[b:d, a:c]
            mask = cv2.resize(
                (labels[y : y + h, x : x + w] == i).astype(np.uint8),
                (c - a, d - b),
                interpolation=cv2.INTER_NEAREST,
            )
            grey = cv2.cvtColor(patch, cv2.COLOR_BGR2GRAY)
            usable = mask.astype(bool)
            clipped = float(np.mean((grey[usable] < 5) | (grey[usable] > 250)))
            sharp = float(
                cv2.Laplacian(cv2.GaussianBlur(grey, (3, 3), 0.6), cv2.CV_32F)[
                    usable
                ].std()
            )
            if clipped > 0.4 or sharp < 2:
                continue
            support = int((cam.trusted & (labels == i)).sum()) / area
            rank = (
                np.sqrt(usable.sum())
                * (1 - clipped)
                * min(1, sharp / 11)
                * (0.5 + 0.5 * support)
            )
            yield {
                "part": part,
                "code": code,
                "box": [int(v) for v in (a, b, c, d)],
                "pixels": int(usable.sum()),
                "rank": round(float(rank), 2),
                "clipped": round(clipped, 3),
                "sharpness": round(sharp, 2),
                "trusted": round(support, 3),
            }


def choose(items, count=3):
    selected = []
    for item in sorted(items, key=lambda a: -a["rank"]):
        if any(
            row["capture"] == item["capture"]
            and np.cos(row["yaw"] - item["yaw"]) > np.cos(np.deg2rad(14))
            for row in selected
        ):
            continue
        selected.append(item)
        if len(selected) >= count:
            break
    return selected


def reserve(photo, base, job, record, fresh):
    original = job["sources"]
    sources = []
    seen = set()
    for i, s in enumerate(original):
        path = orbits.get_source(photo, base, s) / str(s["capture"])
        seen.update(
            frame["sha256"]
            for frame in json.loads((path / "views.json").read_text())["frames"]
        )
        sources.append(("confirmation" if i else "reserve", base, s))
    if fresh:
        row = json.loads((fresh / (job["id"] + ".json")).read_text())
        extra = row["source"]
        if (
            row["previous"] != original[0]["viewsHash"]
            or row["geometryHash"] != record["geometryHash"]
            or any(
                extra[k] != original[0][k]
                for k in ("id", "capture", "source", "license")
            )
        ):
            raise ValueError("New camera test belongs to another study")
        folder = orbits.get_source(photo, fresh, extra) / str(extra["capture"])
        manifest = json.loads((folder / "views.json").read_text())
        if row["id"] != job["id"] or any(
            extra[k] != manifest[k] for k in ("source", "license", "capture")
        ):
            raise ValueError("Changed source")
        frames = manifest["frames"]
        numbers = {f["view"] for f in frames}
        if (
            len(numbers) != len(frames)
            or len({f["sha256"] for f in frames}) != len(frames)
            or len({v["view"] for v in extra["poses"]}) != len(extra["poses"])
            or any(f["sha256"] in seen for f in frames)
            or any(
                v["split"] != "test" or v["view"] not in numbers for v in extra["poses"]
            )
        ):
            raise ValueError("Reused fresh observation")
        sources.append(("fresh", fresh, extra))
    return sources


def one(photo, base, job, bound, fresh, out):
    key = job["id"]
    if not re.fullmatch("[a-z0-9_-]+", key):
        raise ValueError("Bad model")
    boundaries.verify_sources(
        photo, base, job, json.loads((base / "rigs" / (key + ".json")).read_text())
    )
    record = json.loads((bound / (key + ".json")).read_text())
    meta, p, f = visibility.read(bound / "rigs", key)
    if (
        any(record[k] != meta[k] for k in ("hash", "geometryHash"))
        or record["sources"]
        != [
            {k: s[k] for k in ("capture", "viewsHash", "source", "license")}
            for s in job["sources"]
        ]
        or record["cameraGeometryHash"] != job["geometryHash"]
    ):
        raise ValueError("Rebuild boundary study")
    roles = surface.roles(meta)
    strips = [
        fit.sample(i, c, meta, p, f, roles)
        for i, c in enumerate(record["curves"])
        if c["kind"] in fit.KINDS
    ]
    items = []
    sources = reserve(photo, base, job, record, fresh)

    def view(label, run, s, v):
        frame = surface.frame(photo, run, s, v, p, f)
        image = cv2.imread(str(frame.path))
        for box in regions(frame, image):
            items.append(
                dict(
                    **box,
                    split=label,
                    view=frame.number,
                    capture=s["capture"],
                    pose=v["pose"],
                    yaw=v["pose"][0],
                    image=[image.shape[1], image.shape[0]],
                    path=str(frame.path),
                )
            )
        return frame, cv2.GaussianBlur(image, (3, 3), 0.7)

    data = [[] for _ in strips]
    seeds = []
    targets = []
    primary = job["sources"][0]
    for v in primary["poses"]:
        if v["split"] != "train":
            continue
        frame, img = view("train", base, primary, v)
        seeds.extend(rings.propose(frame, img))
        if visibility.axes(frame.pose)[1][0] < -0.46:
            frame.field = None
            frame.owners = None
            targets.append(frame)
        for rows, q in zip(data, strips, strict=True):
            obs = fit.evidence(q, frame, img, True)
            if obs is not None:
                rows.append((obs[0], obs[1], frame.pose[0]))
    tasks = []
    for q, rows in zip(strips, data, strict=True):
        if proposal := fit.fit(q, rows):
            indices, gain = proposal
            tasks.append(
                (
                    q,
                    indices,
                    {
                        "index": q.index,
                        "kind": q.kind,
                        "side": q.side,
                        "code": q.code,
                        "gain": gain,
                        "checks": {},
                        **fit.addresses(q, indices, p, f),
                    },
                )
            )
    del data
    optics = np.empty((0, 5))
    if seeds and len(targets) > 1:
        trial = np.array(seeds)
        signals, valid = map(
            np.stack,
            zip(
                *(
                    rings.evidence(
                        trial,
                        cam,
                        cv2.GaussianBlur(cv2.imread(str(cam.path)), (3, 3), 0.7),
                    )
                    for cam in targets
                ),
                strict=True,
            ),
        )
        chosen = rings.select(trial, signals, valid, [cam.pose[0] for cam in targets])
        optics = trial[chosen]
    del targets
    lenses = [
        {
            "centre": list(map(float, r[:3])),
            "radius": float(r[3]),
            "inset": float(r[4]),
            "checks": {},
        }
        for r in optics
    ]
    parts, owners = shells.groups(meta, p, f)
    pairs = [{**pair, "probes": []} for pair in record["pairs"] if pair["checked"]]
    for pair in pairs:
        pair["groups"] = [
            next(
                i
                for i, t in enumerate(parts)
                if t["node"] == pair["node"] and t["seed"] == seed
            )
            for seed in pair["seeds"]
        ]
    baseline = []
    confirmed = [q for q in strips if record["curves"][q.index]["checked"]]
    for label, run, s in sources:
        details_by_curve = [[] for _ in tasks]
        votes = [[] for _ in tasks]
        ring_views = []
        proposals = [fit.trace(q, indices) for q, indices, _ in tasks]
        if label == "fresh":
            proposals.extend(
                fit.trace(q, np.full(len(q.points), fit.CENTRE)) for q in confirmed
            )
            votes.extend([] for q in confirmed)
        for v in s["poses"]:
            if label == "reserve" and v["split"] != "test":
                continue
            frame, img = view(label, run, s, v)
            if len(optics):
                ring_views.append(rings.evidence(optics, frame, img, controls=True))
            if label == "fresh":
                for pair in pairs:
                    pair["probes"].extend(
                        shells.probes(
                            frame, owners, pair, meta["car"]["height"], s["capture"]
                        )
                    )
            for row in boundaries.test_view(proposals, frame):
                votes[row["trace"]].append(row)
            for i, (q, indices, _) in enumerate(tasks):
                obs = fit.evidence(q, frame, img, False)
                if obs is not None and (match := fit.check(obs, indices)):
                    details_by_curve[i].append(match)
        if ring_views:
            values, visible, locked = map(np.stack, zip(*ring_views, strict=True))
            for lens, test, control in zip(
                lenses,
                rings.reserve(values, visible),
                rings.reserve(values * locked, visible),
                strict=True,
            ):
                test["controls"] = control
                lens["checks"][label] = test
        for i, (_, _, t) in enumerate(tasks):
            t["checks"][label] = {
                "native": fit.verdict(details_by_curve[i]),
                "part": boundaries.check_bundle(votes[i], t["kind"]),
            }
        if label == "fresh":
            baseline = [
                dict(
                    index=q.index, kind=q.kind, **boundaries.check_bundle(rows, q.kind)
                )
                for q, rows in zip(confirmed, votes[len(tasks) :], strict=True)
            ]
    for q, indices, t in tasks:
        t["checked"] = all(
            v["native"]["passed"] and v["part"]["pass"] for v in t["checks"].values()
        )
        t["length"] = float(
            np.linalg.norm(np.diff(fit.restore(t, p, f), axis=0), axis=1).sum()
        )
    for pair in pairs:
        pair.pop("groups")
    for lens in lenses:
        lens["candidate"] = (
            len(lens["checks"]) == len(sources)
            and all(t["passed"] for t in lens["checks"].values())
            and sum(t["supported"] for t in lens["checks"].values()) >= 2
        )
        lens["checked"] = (
            lens["candidate"]
            and all(t["controls"]["passed"] for t in lens["checks"].values())
            and sum(t["controls"]["supported"] for t in lens["checks"].values()) >= 2
        )
    groups = sorted({v["part"] for v in items})
    picks = [b for g in groups for b in choose([v for v in items if v["part"] == g])]
    doc = {k: record[k] for k in ("id", "car", "geometryHash", "hash")}
    doc.update(
        {
            "sources": [
                {k: primary[k] for k in ("capture", "viewsHash", "license", "source")}
            ],
            "attribution": [
                {
                    "batch": label,
                    **{k: s[k] for k in ("capture", "viewsHash", "license", "source")},
                }
                for label, _, s in sources
            ],
            "curves": [t for _, _, t in tasks],
            "pairs": pairs,
            "details": picks,
            "candidates": len(items),
            "rings": lenses,
            "baseline": baseline,
        }
    )
    boundaries.export_lines(out, doc, p, f)
    with (out / (key + ".json")).open("x") as file:
        json.dump(doc, file, allow_nan=False, separators=(",", ":"))
    result = {
        "id": key,
        "proposed": len(tasks),
        "checked": sum(t["checked"] for t in doc["curves"]),
        "candidates": len(items),
        "details": len(picks),
        "pairs": len(pairs),
        "fresh": sum(len(q["poses"]) for label, _, q in sources if label == "fresh"),
    }
    print(
        key,
        result["checked"],
        "/",
        len(tasks),
        "fits",
        len(picks),
        "close-ups",
        flush=True,
    )
    return result


def replay(folder, results):
    ids = [r["id"] for r in results if r["pairs"] and r["fresh"]]
    if not ids:
        return {}
    check = subprocess.run(
        [
            "node",
            str(Path(__file__).with_name("rig.mjs")),
            str(folder / "rigs"),
            "--replay",
            *ids,
        ],
        check=True,
        stdout=subprocess.PIPE,
        text=True,
        timeout=900,
    )
    observed = [json.loads(line) for line in check.stdout.splitlines()]
    if [x["id"] for x in observed] != ids:
        raise ValueError("Incomplete replay")
    return {row["id"]: row["rows"] for row in observed}


def run(photo, bound, batches, only, fresh, out):
    details.private(out)
    cv2.setNumThreads(1)
    jobs = [(root, j) for root, path in batches for j in json.loads(path.read_text())]
    keys = [j["id"] for _, j in jobs]
    if not jobs or len(set(keys)) != len(keys) or set(only) - set(keys):
        raise ValueError("Bad batch")
    # Check the original camera lists as well as the manifest of each car.
    report = json.loads((bound / "report.json").read_text())
    if not {
        hashlib.sha256(path.read_bytes()).hexdigest() for _, path in batches
    } <= set(report["posesHash"]):
        raise ValueError("Camera list changed")
    out.mkdir(exist_ok=False, parents=True)
    results = [
        one(photo, root, j, bound, fresh, out)
        for root, j in jobs
        if not only or j["id"] in only
    ]
    trials = {"researchOnly": True, "results": results, "swaps": replay(out, results)}
    with (out / "report.json").open("x") as file:
        json.dump(trials, file, indent=2, allow_nan=False)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for k in ["photo", "bound", "out"]:
        parser.add_argument(k, type=Path)
    parser.add_argument("--batch", type=Path, nargs=2, action="append", required=True)
    parser.add_argument("--only", nargs="+", default=[])
    parser.add_argument("--fresh", type=Path)
    a = parser.parse_args()
    run(a.photo, a.bound, a.batch, a.only, a.fresh, a.out)
