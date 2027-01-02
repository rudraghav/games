"""Find public category leads and separate angle references, never merge cars into an orbit."""

import argparse
import hashlib
import json
import re
import time
from pathlib import Path
from urllib.parse import quote

if __package__:
    from .harvest import save
else:
    from harvest import save


def titles(body):
    make, name, edition, year = body
    family = f"{make} {name}".strip()
    names = []
    if edition and edition.casefold() not in (
        "standard",
        "classic",
        "concept",
        "custom",
        "production",
    ):
        names.extend([family + " " + edition, f"{family} ({edition})"])
        code = edition.split()[0]
        if re.fullmatch(r"[A-Z]{1,3}[0-9]{1,3}[A-Z]?", code):
            names.append(f"{family} ({code})")
    if year:
        names.append(f"{year} {family}")
    names.append(family)
    return list(dict.fromkeys("Category:" + s for s in names))


def categories(queries, request):
    resolved = {}
    items = sorted({name for group in queries for name in group})
    for i in range(0, len(items), 35):
        block = items[i : i + 35]
        data = request(prop="categoryinfo", titles="|".join(block), redirects=1)
        aliases = {
            r["from"]: r["to"]
            for k in ("normalized", "redirects")
            for r in data.get(k, [])
        }
        pages = {r["title"]: r for r in data["pages"]}
        for name in block:
            key = name
            for _ in range(6):
                if key not in aliases:
                    break
                key = aliases[key]
            info = pages.get(key, {}).get("categoryinfo")
            if info and (info["files"] or info["subcats"]):
                resolved[name] = {
                    "name": key,
                    "direct": info["files"],
                    "children": info["subcats"],
                    "url": "https://commons.wikimedia.org/wiki/"
                    + quote(key.replace(" ", "_"), safe=":()"),
                }
    return resolved


def search(rows, request):
    options = [titles(row["body"]) for row in rows]
    found = categories(options, request)
    result = []
    for row, names in zip(rows, options, strict=True):
        seen = set()
        leads = []
        for key in names:
            if key in found and found[key]["name"] not in seen:
                leads.append(
                    {
                        **found[key],
                        "level": "family" if key == names[-1] else "specific",
                    }
                )
                seen.add(found[key]["name"])
        result.append({**row, "commons": leads})
    return result


def angle(title):
    words = set(re.findall(r"[a-z]+", title.lower()))
    front = bool(words & {"front", "frontal", "vorne", "avant"})
    rear = bool(words & {"rear", "back", "heck", "hinten", "arriere"})
    side = bool(words & {"side", "profile", "lateral", "profil", "seite"})
    if front != rear:
        return "front" if front else "rear"
    return "side" if side else None


def references(category, request):
    # Individual reference leads only. File pages retain full credit and license details.
    query = request(
        generator="categorymembers",
        gcmtitle=category,
        gcmtype="file",
        gcmlimit=50,
        prop="imageinfo",
        iiprop="size|url|extmetadata",
        iiextmetadatafilter="LicenseShortName|LicenseUrl",
    )
    rows = []
    for page in query.get("pages", []):
        direction = angle(page["title"])
        if not direction or not page.get("imageinfo"):
            continue
        file = page["imageinfo"][0]
        if file["width"] < 1024 or file["height"] < 600:
            continue
        metadata = file.get("extmetadata", {})
        name = metadata.get("LicenseShortName", {}).get("value", "")
        if not re.fullmatch(r"(CC BY(-SA)? [1-4]\.0|CC0|Public domain)", name):
            continue
        rows.append(
            {
                "hint": direction,
                "file": file["descriptionurl"],
                "license": name,
                "width": file["width"],
                "height": file["height"],
            }
        )
    return rows


def discover(plan, out, count):
    import requests

    rows = json.loads(plan.read_text())["catalogue"]
    out.mkdir(exist_ok=True)
    cache = out / "cache"
    cache.mkdir(exist_ok=True)
    with requests.Session() as session:
        session.headers["User-Agent"] = (
            "Bay06PhotoIndex/1.0 (noncommercial local vehicle research)"
        )

        def request(**params):
            params.update(action="query", format="json", formatversion=2, maxlag=5)
            key = hashlib.sha256(
                json.dumps(params, sort_keys=True).encode()
            ).hexdigest()
            path = cache / (key + ".json")
            if path.exists():
                return json.loads(path.read_text())
            for attempt in range(3):
                time.sleep(2)
                r = session.get(
                    "https://commons.wikimedia.org/w/api.php",
                    params=params,
                    timeout=(7, 25),
                )
                if r.status_code == 200:
                    break
                if r.status_code not in (429, 502, 503, 504) or attempt == 2:
                    raise RuntimeError(
                        f"Commons query failed with status {r.status_code}"
                    )
                wait = max(
                    60 if r.status_code == 429 else 10,
                    int(r.headers.get("Retry-After", "0")),
                )
                print("Commons paused", r.status_code, wait, flush=True)
                time.sleep(wait)
            response = r.json()
            if "error" in response:
                raise ValueError(response["error"]["code"])
            result = response.get("query", {})
            save(path, json.dumps(result).encode())
            return result

        result = search(rows, request)
        print("Categories", sum(bool(r["commons"]) for r in result), flush=True)
        leads = {}
        for r in sorted(
            result, key=lambda r: (not r["needsPhotos"], -len(r["choices"]), r["id"])
        ):
            for c in r["commons"]:
                if len(leads) >= count:
                    break
                if c["direct"] >= 3 and c["name"] not in leads:
                    leads[c["name"]] = references(c["name"], request)
                    break
        for r in result:
            for c in r["commons"]:
                if c["name"] in leads:
                    c["references"] = leads[c["name"]]
    save(out / "sources.json", json.dumps(result, indent=2).encode())


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("plan", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--sample", type=int, default=0)
    a = p.parse_args()
    discover(a.plan, a.output, a.sample)
