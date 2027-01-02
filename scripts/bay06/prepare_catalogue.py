"""Build or check the Bay 06 public selection. Never copy the whole research tree.

Run from the Games release checkout with Python 3.11+:
    python3 -B scripts/bay06/prepare_catalogue.py --source /path/to/local/games
    python3 -B scripts/bay06/prepare_catalogue.py --check

Pass both options to compare all public outputs to the local research inputs.
Use --check --metadata-only on a checkout without the separate GLB/PNG pack.
"""

import argparse
import hashlib
import json
import re
from pathlib import Path

APP = Path(__file__).resolve().parents[2] / "apps/bay06"
MANIFESTS = ("models", "fleet", "benchmark", "scans", "studies")
# Exact archive labels. An ambiguous version, combined licence or new label
# must be reviewed separately. A new asset also changes the pinned digest.
LABELS = {
    "https://creativecommons.org/licenses/by/4.0/",
    "CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)",
    "CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)",
    "CC BY 3.0 Unported in the original scan archive. Retain attribution and indicate modifications.",
    "CC0 1.0",
    "CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)",
    "CC0 1.0 Universal, as listed by Open Robotics on Gazebo Fuel.",
}
# SHA-256 over sorted model IDs, each GLB + PNG filename and file digest,
# followed by the reviewed replacement Diablo rig. Covers the thumbnails too.
ASSET_DIGEST = "03de9204756e7c7f0305577c747889b33a31bebb0decd86d63ea77ba1b7d1daa"
# Canonical JSON covers credits, build tables, panel maps and download data.
METADATA_DIGEST = "70da1130f7a985f407632a28a571f9f892709a9e9a630caab232c341ad7816ce"
ORIGINAL = {
    "r34",
    "fuelprius",
    "scsmart16",
    "scgto67",
    "mustang",
    "458",
    "quattro",
    "swift",
    "supra",
    "defender",
    "cobra",
    "280z",
}
TABLES = (
    "archParts",
    "bedRails",
    "factoryTyres",
    "linerProfiles",
    "paintRoles",
    "projectors",
    "surveyedBars",
    "surveyedHardware",
)
FACES = {
    "SecFaces": "merc560secclassic",
    "SupraFaces": "toyogrsupraa90",
    "SilviaFaces": "nisssilvias13",
}
COMMON = (
    "public/NOTICES.txt",
    "public/logo.svg",
    "public/draco/LICENSE.txt",
    "public/draco/draco_decoder.wasm",
    "public/draco/draco_wasm_wrapper.js",
    "public/scene/SOURCES.txt",
    "public/scene/concrete_slab_wall_02_diff_1k.jpg",
    "public/scene/garage_floor_diff_1k.jpg",
    "public/scene/garage_floor_nor_gl_1k.jpg",
    "public/scene/garage_floor_rough_1k.jpg",
    "public/scene/industrial_workshop_foundry_1k.hdr",
    "public/scene/shanghai_bund_1k.hdr",
    "public/scene/studio_small_09_1k.hdr",
    "src/alloyProfile.json",  # measured CC0 donor wheel
)
# The Three.js example predates the import manifests. Its source and
# adaptation are recorded in the local Bay 06 README and editor credits.
FERRARI = {
    "id": "458",
    "title": "Ferrari 458",
    "artist": "vicent091036",
    "source": "https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6",
    "library": "https://threejs.org/examples/webgl_materials_car.html",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "adaptation": "Separated components, assigned hinges and materials, compressed and rendered preview.",
}


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def read(path):
    return json.loads(path.read_bytes())


def encode(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode()


def artwork(ids):
    for key in sorted(ids):
        for extension in ("glb", "png"):
            yield f"public/cars/{key}.{extension}"
    yield "public/parts/diablo-sv.glb"


def validate(root, manifests, metadata_only=False):
    ids = set()
    for manifest in manifests.values():
        for row in manifest["cars"]:
            key = row["id"]
            require(
                re.fullmatch(r"[A-Za-z0-9_-]+", key) and key not in ids,
                f"Invalid ID {key}",
            )
            require(
                row["license"] in LABELS and row["artist"] and row["source"],
                f"Check {key}",
            )
            ids.add(key)
    require(
        len(ids) == 549 and ORIGINAL | set(FACES.values()) <= ids,
        "Unexpected model selection",
    )
    if metadata_only:
        return ids
    digest = hashlib.sha256()
    for name in artwork(ids):
        path = root / name
        require(
            path.is_file() and not path.is_symlink(), f"Missing or linked asset {name}"
        )
        digest.update(path.name.encode())
        digest.update(hashlib.sha256(path.read_bytes()).digest())
    require(
        digest.hexdigest() == ASSET_DIGEST, "Artwork changed. Review before publishing."
    )
    return ids


def prepare(source, check):
    local = source / "apps/bay06"
    require(
        local.resolve() != APP.resolve(), "Use a separate research checkout as source."
    )
    fleet = source / "scripts/bay06/fleet"
    holds = read(fleet / "sources/holds.json")
    manifests = {}
    for name in MANIFESTS:
        data = read(local / f"public/cars/{name}.json")
        rows = [
            r
            for r in data["cars"]
            if r.get("license") in LABELS and r["id"] not in holds
        ]
        # Preserve author, licence, source and modification credits. Drop
        # internal evaluation fields and local archive locations.
        data["cars"] = [
            {
                k: v
                for k, v in row.items()
                if k not in ("evidence", "archive", "override", "vote")
            }
            for row in rows
        ]
        if name == "models":
            require("458" not in holds, "Ferrari on hold")
            data["cars"].append(FERRARI)
            data["attribution"] = (
                "Eight models via Objaverse, Allen Institute for AI (ODC-By 1.0). "
                "Ferrari 458 via the Three.js example. Individual artist credits below."
            )
        if name == "fleet":
            data.pop("openx", None)
            data["attribution"] = (
                "Includes models via Objaverse, Allen Institute for AI (ODC-By 1.0). "
                "Individual terms and source credits apply to the models and previews."
            )
            data["adaptations"] = (
                "Scaled, reoriented, re-materialised, segmented, rigged and compressed. "
                "Rendered PNG previews. Lamborghini Diablo SV includes a second rig."
            )
        data["database_license"] = "https://opendatacommons.org/licenses/by/1-0/"
        manifests[name] = data
    ids = validate(local, manifests)
    files = {
        f"public/cars/{name}.json": encode(data) for name, data in manifests.items()
    }
    for name in TABLES:
        table = read(local / f"src/{name}.json")
        files[f"src/{name}.json"] = encode({k: v for k, v in table.items() if k in ids})
    bodies = read(local / "src/bodyFamilies.json")
    files["src/bodyFamilies.json"] = encode(
        [pair for pair in bodies if set(pair) <= ids]
    )
    roster = read(local / "src/fleet.json")
    files["src/fleet.json"] = encode([r for r in roster if r["id"] in ids])
    variants = read(local / "src/derivatives.json")
    selected = [r for r in variants if r["base"] in ids]
    files["src/derivatives.json"] = files["public/specs/derivatives.json"] = encode(
        selected
    )
    notice = read(fleet / "variants/notice.json")
    notice.pop("rebuild", None)
    notice["offer"] = (
        "The complete adapted public database is available in derivatives.json beside this notice "
        "under the Open Database License v1.0. Keep the attribution and offer publicly used "
        "adapted databases under the same licence. Vehicle artwork is separate."
    )
    notice["changes"] += " Limited this edition to vehicles in the public catalogue."
    files["public/specs/notice.json"] = encode(notice)
    for name in (*COMMON, *(f"src/{key}.json" for key in FACES), *artwork(ids)):
        files[name] = local / name
    for name, value in files.items():
        dest = APP / name
        require(dest.resolve() == dest, f"Refusing symlink {name}")
        content = value.read_bytes() if isinstance(value, Path) else value
        if name == "public/NOTICES.txt":
            content = content.replace(b"embedded, \n", b"embedded,\n")
        if dest.exists():
            require(
                dest.read_bytes() == content,
                f"Different file at {name}. Review before replacing.",
            )
        else:
            require(not check, f"Missing {name}")
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(content)


def verify(metadata_only=False):
    manifests = {name: read(APP / f"public/cars/{name}.json") for name in MANIFESTS}
    ids = validate(APP, manifests, metadata_only)
    public = APP / "public"
    expected = {name for name in COMMON if name.startswith("public/")}
    expected.update(artwork(ids))
    expected.update(f"public/cars/{name}.json" for name in MANIFESTS)
    expected.update(("public/specs/notice.json", "public/specs/derivatives.json"))
    actual = {
        str(p.relative_to(APP))
        for p in public.rglob("*")
        if p.is_file() or p.is_symlink()
    }
    if metadata_only:
        pack = {name for name in artwork(ids) if name.startswith("public/cars/")}
        if not actual.intersection(pack):
            expected.difference_update(pack)
    require(
        all((APP / name).resolve() == APP / name for name in actual),
        "Linked paths are not supported in the public catalogue",
    )
    require(
        expected == actual,
        f"Unexpected public files or omissions: {sorted(expected ^ actual)[:5]}",
    )
    src = APP / "src"
    digest = hashlib.sha256()
    for path in sorted([*public.glob("*/*.json"), *src.glob("*.json")]):
        digest.update(path.relative_to(APP).as_posix().encode())
        digest.update(
            json.dumps(read(path), sort_keys=True, separators=(",", ":")).encode()
        )
    require(
        digest.hexdigest() == METADATA_DIGEST,
        "Catalogue metadata changed. Review before publishing.",
    )
    roster = read(src / "fleet.json")
    require(
        len(roster) == 537 and {r["id"] for r in roster} == ids - ORIGINAL,
        "Fleet mismatch",
    )
    for name in TABLES:
        require(set(read(src / f"{name}.json")) <= ids, f"Unexpected car in {name}")
    for pair in read(src / "bodyFamilies.json"):
        require(set(pair) <= ids, "Unexpected car in body families")
    variants = read(src / "derivatives.json")
    require(
        len(variants) == len({v["id"] for v in variants}) == 709, "Variant IDs changed"
    )
    require(all(v["base"] in ids for v in variants), "Orphan variant")
    require(
        variants == read(public / "specs/derivatives.json"), "Data download mismatch"
    )
    require(
        read(public / "specs/notice.json")["license"] == "ODbL-1.0", "Missing licence"
    )
    selection = "catalogue records" if metadata_only else "models and previews"
    print(
        f"Verified {len(ids)} {selection}, {len(variants)} variants, {len(actual)} public files."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Local research repository root")
    parser.add_argument(
        "--check", action="store_true", help="Verify only, without writing"
    )
    parser.add_argument(
        "--metadata-only",
        action="store_true",
        help="Check the lean release without the separate asset pack",
    )
    args = parser.parse_args()
    if args.metadata_only and (args.source or not args.check):
        parser.error("--metadata-only requires --check without --source")
    if args.source:
        prepare(args.source.resolve(), args.check)
    elif not args.check:
        parser.error("Provide --source or --check")
    verify(args.metadata_only)
