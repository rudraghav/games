"""Index local MAD-Cars metadata for manual body and generation review.

Family matches are leads only. A human must check year, generation and body
against the rig before using any of these views for fitting.
"""

import argparse
import csv
import json
import unicodedata
from collections import Counter, defaultdict
from functools import lru_cache
from pathlib import Path

if __package__:
    from .frames import BASE
else:
    from frames import BASE

SOURCE_BYTES = 557_799_277
HEADER = ["color", "model", "brand", "car_id", "view_id", "url"]
MIN_VIEWS = 12


def token(text):
    return "".join(
        c for c in unicodedata.normalize("NFKD", text.casefold()) if c.isalnum()
    )


@lru_cache(maxsize=8192)
def family(make, name):
    brand, model = token(make), token(name)
    brand = {"vaz": "lada", "mercedesbenz": "mercedes"}.get(brand, brand)
    if brand == "toyota" and model == "grsupra":
        model = "supra"
    return (brand, model) if brand and model else None


def matches(car, record):
    """Exact family eligibility only. Never infers an individual generation."""
    key = family(car["make"], car["name"])
    return key is not None and key == family(record["brand"], record["model"])


def read_captures(source, stats):
    # Interleaved rows are allowed. A bit per view keeps the full source index
    # bounded without retaining millions of rows, URLs or per-capture sets.
    labels, masks, rejected = {}, {}, set()
    with source.open(encoding="utf-8-sig", newline="") as stream:
        rows = csv.reader(stream, strict=True)
        if next(rows, None) != HEADER:
            raise ValueError("Unexpected MAD-Cars header")
        for row in rows:
            stats["rows"] += 1
            if len(row) != len(HEADER):
                stats["malformed_rows"] += 1
                continue
            _, model, brand, raw_id, raw_view, url = row
            if not (
                raw_id.isascii()
                and raw_id.isdecimal()
                and len(raw_id) <= 8
                and int(raw_id) <= 10_000_000
            ):
                stats["invalid_capture_rows"] += 1
                continue
            capture = int(raw_id)
            if not family(brand, model):
                rejected.add(capture)
                stats["unlabelled_rows"] += 1
                continue
            if labels.setdefault(capture, (brand, model)) != (brand, model):
                rejected.add(capture)
                stats["conflicting_rows"] += 1
                continue
            if not (raw_view.isascii() and raw_view.isdecimal() and len(raw_view) <= 2):
                stats["invalid_view_rows"] += 1
                continue
            view = int(raw_view)
            if url != f"{BASE}/{capture}/{view}.jpg":
                stats["unexpected_url_rows"] += 1
                continue
            bit = 1 << view
            mask = masks.get(capture, 0)
            if mask & bit:
                stats["duplicate_views"] += 1
            masks[capture] = mask | bit
    stats["rejected_label_captures"] = len(rejected)
    stats["valid_views_in_rejected_captures"] = sum(
        masks.get(capture, 0).bit_count() for capture in rejected
    )
    records = {}
    for capture in sorted(masks.keys() - rejected):
        brand, model = labels[capture]
        mask = masks[capture]
        views = [view for view in range(100) if mask & (1 << view)]
        records[str(capture)] = {"brand": brand, "model": model, "views": views}
        stats["unique_views"] += len(views)
    stats["captures"] = len(records)
    return records


def review_queue(cars, records, stats):
    buckets = defaultdict(list)
    for capture, record in records.items():
        views = record["views"]
        if len(views) < MIN_VIEWS:
            continue
        stats["eligible_captures"] += 1
        # Prefer coverage around the car, then density, then stable numeric ID.
        sectors = len({view * 16 // 100 for view in views})
        key = family(record["brand"], record["model"])
        buckets[key].append((-sectors, -len(views), int(capture)))
    used, queue = set(), []
    for car in cars:
        key = family(car["make"], car["name"])
        ranked = sorted(buckets.get(key, ()))
        if ranked:
            used.add(key)
            stats["matched_bases"] += 1
        queue.append(
            {
                "id": car["id"],
                "candidates": [item[2] for item in ranked[:3]],
                "count": len(ranked),
            }
        )
    stats["matched_families"] = len(used)
    stats["distinct_matched_captures"] = sum(len(buckets[key]) for key in used)
    return queue


def write_coverage(path, bases, variants, queue, stats):
    by_id = {item["id"]: item for item in queue}
    with path.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(
            [
                "id",
                "base_id",
                "shared_body",
                "make",
                "model",
                "year",
                "edition_or_generation",
                "engine",
                "base_make",
                "base_model",
                "base_year",
                "base_edition",
                "count",
                "candidate_1",
                "candidate_2",
                "candidate_3",
                "review",
            ]
        )
        for choice in [*bases.values(), *variants]:
            base = bases[choice.get("base", choice["id"])]
            item = by_id[base["id"]]
            if item["count"]:
                stats["matched_choices"] += 1
            candidates = item["candidates"]
            writer.writerow(
                [
                    choice["id"],
                    base["id"],
                    "yes" if "base" in choice else "no",
                    choice["make"],
                    choice.get("name") or choice["model"],
                    choice["year"],
                    choice.get("edition") or choice.get("generation"),
                    choice.get("engine"),
                    base["make"],
                    base["name"],
                    base["year"],
                    base.get("edition"),
                    item["count"],
                    *candidates,
                    *([""] * (3 - len(candidates))),
                    "Confirm year, generation and body manually"
                    if candidates
                    else "No eligible family match",
                ]
            )


def build(root, expected_bytes=SOURCE_BYTES):
    source = root / "mad.csv"
    if source.stat().st_size != expected_bytes:
        raise ValueError(f"Expected the {expected_bytes}-byte MAD-Cars metadata file")
    catalogue = json.loads((root / "catalogue.json").read_text(encoding="utf-8"))
    cars, variants = catalogue["cars"], catalogue["variants"]
    bases = {car["id"]: car for car in cars}
    if len({c["id"] for c in cars + variants}) != len(cars) + len(variants):
        raise ValueError("Duplicate catalogue ID")
    if any(v["base"] not in bases for v in variants):
        raise ValueError("Unknown base rig in catalogue")
    stats = Counter(
        bases=len(bases),
        variants=len(variants),
        choices=len(cars) + len(variants),
        min_views=MIN_VIEWS,
        malformed_rows=0,
        invalid_capture_rows=0,
        invalid_view_rows=0,
        unexpected_url_rows=0,
        conflicting_rows=0,
        unlabelled_rows=0,
        duplicate_views=0,
        eligible_captures=0,
        matched_bases=0,
        matched_choices=0,
    )
    records = read_captures(source, stats)
    queue = review_queue(cars, records, stats)
    with (root / "captures.json").open("w", encoding="utf-8") as stream:
        json.dump(records, stream, separators=(",", ":"))
    (root / "queue.json").write_text(
        json.dumps(queue, indent=2) + "\n", encoding="utf-8"
    )
    write_coverage(root / "coverage.csv", bases, variants, queue, stats)
    stats["matched_variants"] = stats["matched_choices"] - stats["matched_bases"]
    return stats


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    print(json.dumps(build(parser.parse_args().root), sort_keys=True, indent=2))
