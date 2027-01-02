"""Run a private CPU study across the catalogue and optional calibrated photos."""

import argparse
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

if __package__:
    from . import check_optics, depth, estimate, inspect_depth, inventory
else:
    import check_optics
    import depth
    import estimate
    import inspect_depth
    import inventory


def export(folder, option):
    subprocess.run(
        ["node", str(Path(__file__).with_name("rig.mjs")), str(folder), option],
        check=True,
        timeout=900,
        stdout=subprocess.DEVNULL,
    )


def batch(photo, work, out, report=None):
    if not (photo / "catalogue.json").is_file():
        raise ValueError("Export catalogue.json with rig.mjs first")
    if report and (not report.is_file() or not (photo / "review.json").is_file()):
        raise ValueError("Missing approved jobs or pose report")
    if out.exists():
        raise FileExistsError("Choose an unused output directory")
    estimate.run(photo, work, "stock")
    out.mkdir()
    # Each run gets its own disposable decoded rigs. Keep the compressed
    # model assets, source photos, keyed predictions and review results.
    with TemporaryDirectory(prefix="batch-", dir=work) as tmp:
        rigs = Path(tmp)
        export(rigs, "--all")
        inventory.audit(work, out / "fleet", rigs)
    with TemporaryDirectory(prefix="lamps-", dir=work) as tmp:
        lamps = Path(tmp)
        export(lamps, "--lamp-sources")
        check_optics.check(
            work, out / "fleet/inventory.json", lamps, out / "fleet/lamps.json"
        )
    if report:
        estimate.run(photo, work, "photos")
        depth.main(photo, work, report, out / "study")
        inspect_depth.inspect(photo, work, out / "study", report)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("photo", "work", "output"):
        parser.add_argument(key, type=Path)
    parser.add_argument(
        "--report",
        type=Path,
        help="Add depth and part checks for reviewed camera poses",
    )
    args = parser.parse_args()
    batch(args.photo, args.work, args.output, args.report)
