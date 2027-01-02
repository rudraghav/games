"""Find actual component photos on Commons. Family leads never become camera poses."""

import argparse
import hashlib
import html
import json
import re
import time
import unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlparse

import cv2
import numpy as np
import requests

if __package__:
    from .harvest import save
else:
    from harvest import save

CATEGORIES = {
    "Automobile headlamps": "headlamp",
    "Automobile rear lights": "tail lamp",
    "Automobile doors": "door",
    "Bumpers": "bumper",
    "Automobile brake lights": "tail lamp",
    "Automobile reversing lights": "tail lamp",
    "LED headlamps of automobiles": "headlamp",
    "Racing automobile headlamps": "headlamp",
    "Hidden automobile headlamps": "headlamp",
    "Sealed beam headlamps": "headlamp",
}
TERMS = {
    "headlamp": r"head ?(?:light|lamp)|front (?:light|lamp)|scheinwerfer|phare|faro anteriore",
    "tail lamp": r"tail ?(?:light|lamp)|rear ?(?:light|lamp)|ruckleuchte|rucklicht|heckleuchte|feu arriere",
    "reflector": r"reflector|ruckstrahler|reflektor",
    "bumper": r"bumper|stossfanger|stossstange|pare choc",
    "door": r"doors?\b|turgriff|autotur|portiere|doorhandle",
    "detail": r"detail|close ?up|macro",
}
MAX_BYTES = 12_000_000


def normal(text):
    text = unicodedata.normalize("NFKD", text.casefold())
    return " ".join(
        re.findall(
            r"[a-z0-9]+", "".join(x for x in text if not unicodedata.combining(x))
        )
    )


def family(body):
    make, name, _, _ = body
    model = normal(name)
    make = normal(make)
    if not make or not model:
        return None
    if make == "mercedes benz":
        make = r"mercedes(?: *benz)?"
    else:
        make = make.replace(" ", " *")
    aliases = {model.replace(" ", " *")}
    if make == "toyota" and model == "gt86":
        aliases.add(r"(?:gt *)?86")
    if make == "toyota" and model == "gr supra":
        aliases.add("supra")
    if make == "nissan" and model == "skyline gt r":
        aliases.add(r"skyline *gt *r")
    return re.compile(r"\b" + make + r" *(?:" + "|".join(sorted(aliases)) + r")\b")


def classify(title, fallback=None):
    words = normal(title)
    return next(
        (
            k
            for k, pattern in TERMS.items()
            if re.search(r"\b(?:" + pattern + ")", words)
            and (not fallback or k != "detail")
        ),
        fallback,
    )


def private(out):
    root = Path(".vercel")
    if (
        root.is_symlink()
        or out.resolve() == root.resolve()
        or not out.resolve().is_relative_to(root.resolve())
    ):
        raise ValueError("Use a private study in .vercel")


class Commons:
    def __init__(self, out, session):
        self.cache = out / "api"
        self.cache.mkdir(exist_ok=True)
        self.session = session
        session.headers["User-Agent"] = (
            "Bay06PhotoIndex/1.2 (noncommercial local vehicle research)"
        )
        self.last = 0.0

    def get(self, url, **kwargs):
        for attempt in range(3):
            time.sleep(max(0, 2 - (time.monotonic() - self.last)))
            self.last = time.monotonic()
            r = self.session.get(url, timeout=(8, 32), allow_redirects=False, **kwargs)
            if r.status_code == 200:
                return r
            r.close()
            if r.status_code not in (429, 502, 503, 504) or attempt == 2:
                raise ValueError(f"Commons returned {r.status_code}")
            retry = r.headers.get("Retry-After", "")
            # A long server-side cooldown belongs to a later acquisition.
            # Leave the verified originals available to an offline review.
            if retry and (not retry.isdigit() or int(retry) > 90):
                raise ValueError(
                    f"Pause after {r.status_code} for Retry-After {retry[:45]}"
                )
            time.sleep(
                max(
                    60 if r.status_code == 429 else 10,
                    int(retry) if retry.isdigit() else 0,
                )
            )
        raise RuntimeError("No response")

    def query(self, **params):
        params.update(action="query", format="json", formatversion=2, maxlag=5)
        key = hashlib.sha256(json.dumps(params, sort_keys=True).encode()).hexdigest()
        dest = self.cache / (key + ".json")
        if dest.is_file():
            return json.loads(dest.read_bytes())
        with self.get("https://commons.wikimedia.org/w/api.php", params=params) as r:
            data = r.json()
        if "error" in data:
            raise ValueError(data["error"]["code"])
        save(dest, json.dumps(data).encode())
        return data

    def members(self, name, limit=6):
        more = {}
        for _ in range(limit):
            data = self.query(
                list="categorymembers",
                cmtitle="Category:" + name,
                cmtype="file",
                cmlimit=500,
                **more,
            )
            yield from data["query"]["categorymembers"]
            more = data.get("continue")
            if not more:
                break


def hints(api, rows, targets):
    found = defaultdict(dict)

    def add(item, kind, body):
        if not item["title"].lower().endswith((".jpg", ".jpeg")) or not kind:
            return
        pid = item["pageid"]
        found[body["id"]][pid] = {"id": pid, "title": item["title"], "part": kind}

    matchers = [(row, family(row["body"])) for row in rows]
    for category, part in CATEGORIES.items():
        for item in api.members(category):
            cleaned = normal(item["title"])
            for row, match in matchers:
                if match and match.search(cleaned):
                    add(item, classify(cleaned, part), row)
    for row in rows:
        if row["id"] in targets:
            for c in row["commons"][:2]:
                for item in api.members(c["name"].removeprefix("Category:"), 2):
                    add(item, classify(item["title"]), row)
    return found


def sanitize(s):
    return " ".join(html.unescape(re.sub("<[^>]*>", " ", s)).split())


def metadata(page):
    if not page.get("imageinfo"):
        return
    v = page["imageinfo"][0]
    data = v["extmetadata"]
    licence = data.get("LicenseShortName", {}).get("value", "")
    artist = sanitize(data.get("Artist", {}).get("value", ""))
    if not re.fullmatch(r"(CC BY(-SA)? [1-4]\.0|CC0|Public domain)", licence):
        return
    if not artist and licence.startswith("CC BY"):
        return
    if (
        v["mime"] != "image/jpeg"
        or min(v["width"], v["height"]) < 600
        or max(v["width"], v["height"]) < 1280
        or v["width"] * v["height"] > 36_000_000
        or not 0 < v["size"] <= MAX_BYTES
    ):
        return
    if not v["descriptionurl"].startswith("https://commons.wikimedia.org/wiki/File:"):
        return
    return {
        "page": v["descriptionurl"],
        "url": v["url"].split("?")[0],
        "sha1": v["sha1"],
        "bytes": v["size"],
        "artist": artist,
        "license": licence,
        "terms": data.get("LicenseUrl", {}).get("value", ""),
        "pixels": [v["width"], v["height"]],
    }


def plan(api, rows, targets):
    if set(targets) - {r["id"] for r in rows}:
        raise ValueError("Unknown body")
    leads = hints(api, rows, targets)
    ids = sorted({pid for bucket in leads.values() for pid in bucket})
    info = {}
    for start in range(0, len(ids), 35):
        batch = api.query(
            prop="imageinfo",
            pageids="|".join(map(str, ids[start : start + 35])),
            iiprop="url|size|mime|sha1|extmetadata",
            iiextmetadatafilter="LicenseShortName|LicenseUrl|Artist|AttributionRequired",
        )
        for page in batch["query"]["pages"]:
            if m := metadata(page):
                info[page["pageid"]] = m
    results = []
    for r in rows:
        refs = []
        for pid, x in leads[r["id"]].items():
            if pid not in info:
                continue
            words = normal(x["title"])
            year = re.findall(r"\b(?:19|20)\d\d\b", words)
            delta = (
                min([abs(int(y) - r["body"][3]) for y in year] or [6])
                if r["body"][3]
                else 6
            )
            score = (
                10 * (classify(x["title"]) is not None)
                + min(8, min(info[pid]["pixels"]) / 500)
                - min(15, delta)
            )
            refs.append({**x, **info[pid], "score": round(score, 2)})
        results.append(
            {k: r[k] for k in ["id", "choices", "body"]}
            | {"leads": sorted(refs, key=lambda x: (-x["score"], x["id"]))}
        )
    return results


def shortlist(rows, targets):
    # Round-robin over bodies, keeping different components before duplicates.
    batches = []
    for row in sorted(
        rows, key=lambda r: (r["id"] not in targets, -len(r["choices"]), r["id"])
    ):
        kinds = set()
        top = []
        rest = []
        for item in row["leads"]:
            (rest if item["part"] in kinds else top).append(item)
            kinds.add(item["part"])
        if top:
            batches.append(top + rest)
    seen = set()
    for i in range(max(map(len, batches), default=0)):
        for batch in batches:
            if len(batch) > i and batch[i]["sha1"] not in seen:
                seen.add(batch[i]["sha1"])
                yield batch[i]


def fetch(api, row, out):
    url = urlparse(row["url"])
    if (
        url.scheme != "https"
        or url.netloc != "upload.wikimedia.org"
        or not url.path.startswith("/wikipedia/commons/")
        or not re.fullmatch("[0-9a-f]{40}", row["sha1"])
    ):
        raise ValueError("Unexpected file source")
    path = out / (row["sha1"] + ".jpg")
    if path.exists():
        raw = path.read_bytes()
    else:
        with api.get(row["url"], stream=True) as r:
            if r.headers.get("Content-Type", "").split(";")[0] != "image/jpeg":
                raise ValueError("Wrong type")
            raw = bytearray()
            for chunk in r.iter_content(65536):
                raw.extend(chunk)
                if len(raw) > MAX_BYTES:
                    raise ValueError("Too large")
    if (
        hashlib.sha1(raw, usedforsecurity=False).hexdigest() != row["sha1"]
        or len(raw) != row["bytes"]
    ):
        raise ValueError("Original changed")
    img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_REDUCED_COLOR_4)
    if img is None:
        raise ValueError("Unreadable")
    if not path.exists():
        save(path, raw)
    return {"file": path.name, "sha256": hashlib.sha256(raw).hexdigest()}


def run(source, out, targets, count, budget, offline=False):
    private(out)
    out.mkdir(exist_ok=True, parents=True)
    file = out / "index.json"
    with requests.Session() as session:
        api = Commons(out, session)
        rows = json.loads(source.read_bytes())
        if offline:
            results = json.loads(file.read_bytes())
            if [(r["id"], r["choices"], r["body"]) for r in rows] != [
                (r["id"], r["choices"], r["body"]) for r in results
            ]:
                raise ValueError("Changed catalogue")
        else:
            results = plan(api, rows, targets)
        payload = json.dumps(results, indent=2).encode()
        if file.exists():
            if file.read_bytes() != payload:
                raise ValueError("Use a new index for changed inputs")
        else:
            save(file, payload)
        print(
            len(rows),
            "bases",
            sum(bool(r["leads"]) for r in results),
            "with leads",
            len(list(shortlist(results, targets))),
            "distinct files",
            flush=True,
        )
        if count:
            batch = []
            for item in shortlist(results, targets):
                if len(batch) >= count:
                    break
                if item["bytes"] > budget:
                    continue
                if offline and not (out / (item["sha1"] + ".jpg")).is_file():
                    continue
                try:
                    info = fetch(None if offline else api, item, out)
                except (ValueError, requests.RequestException) as exc:
                    if offline:
                        raise
                    print(item["id"], type(exc).__name__, str(exc)[:60], flush=True)
                    if "429" in str(exc) or "Retry-After" in str(exc):
                        break
                    continue
                budget -= item["bytes"]
                batch.append({**item, **info})
                print(len(batch), item["title"][:68], flush=True)
            dest = out / f"batch-{len(batch)}.json"
            raw = json.dumps(batch, indent=2).encode()
            if not dest.exists():
                save(dest, raw)
            elif dest.read_bytes() != raw:
                raise ValueError("Batch changed, use a new count")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("sources", type=Path)
    p.add_argument("out", type=Path)
    p.add_argument("--target", nargs="*", default=[])
    p.add_argument("--files", type=int, default=0)
    p.add_argument("--mb", type=int, default=90)
    p.add_argument(
        "--offline",
        action="store_true",
        help="Verify existing files without network access",
    )
    a = p.parse_args()
    run(a.sources, a.out, set(a.target), a.files, a.mb * 1_000_000, a.offline)
