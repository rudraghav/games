"""Small, explicit research batches. Do not publish MAD-Cars images or derivatives."""

import argparse
import concurrent.futures
import hashlib
import json
import time
import urllib.request
from pathlib import Path

BASE = "https://storage.yandexcloud.net/yandex-research/mad"
LICENSE = "CC-BY-NC-SA-4.0"
SOURCE = "https://huggingface.co/datasets/yandex/mad-cars"


def download(directory, capture, view):
    path = directory / f"{view:02}.jpg"
    url = f"{BASE}/{capture}/{view}.jpg"
    if path.exists():
        data = path.read_bytes()
    else:
        for attempt in range(2):
            try:
                with urllib.request.urlopen(url, timeout=22) as response:
                    if response.headers.get_content_type() != "image/jpeg":
                        raise ValueError("Unexpected content")
                    data = response.read(8_000_001)
                if (
                    len(data) > 8_000_000
                    or not data.startswith(b"\xff\xd8")
                    or not data.endswith(b"\xff\xd9")
                ):
                    raise ValueError("Incomplete or oversized JPEG")
                with path.open("xb") as f:
                    f.write(data)
                break
            except OSError as e:
                if attempt or getattr(e, "code", 0) in (403, 404, 429):
                    raise
                time.sleep(1)
    return {"file": path.name, "sha256": hashlib.sha256(data).hexdigest(), "view": view}


def collect(root, capture, views, count):
    if not 0 <= capture <= 10000000 or not 4 <= count <= 48:
        raise ValueError("Invalid capture or sample count")
    views = sorted(set(views))
    if not views or min(views) < 0 or max(views) > 99:
        raise ValueError("Unknown views")
    chosen = sorted(
        {min(views, key=lambda x: abs(x - i * 100 / count)) for i in range(count)}
    )
    directory = root / str(capture)
    directory.mkdir(parents=True, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        rows = list(pool.map(lambda v: download(directory, capture, v), chosen))
    result = {"source": SOURCE, "license": LICENSE, "capture": capture, "frames": rows}
    (directory / "views.json").write_text(json.dumps(result, indent=2) + "\n")
    print(capture, len(rows), "unique views")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("index", type=Path)
    parser.add_argument("root", type=Path)
    parser.add_argument("capture", type=int)
    parser.add_argument("--count", type=int, default=16)
    args = parser.parse_args()
    record = json.loads(args.index.read_text())[str(args.capture)]
    collect(args.root, args.capture, record["views"], args.count)
