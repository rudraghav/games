"""CPU segmentation of pinned thumbnails and relative depth on reviewed walkarounds."""

import argparse
import hashlib
import json
import re
from pathlib import Path
from tempfile import NamedTemporaryFile

import cv2
import numpy as np
import onnxruntime as rt

if __package__:
    from . import vision
else:
    import vision

PARTS = "0aa64f4d1ef79829c41425cb7f9132cd649ac0d5fefca094365e522deed9565e"
DEPTH = "afb6a5c28f3b6bf1618c6e43f02073ef9dfdc70e937502d51603e57b0a1df10c"
# Use the 23 classes stored in the pinned model. Merge left/right variants,
# never the two ends of the car. Class 18 is an unspecified object.
NAMES = (
    "unknown",
    "rearBumper",
    "rearDoor",
    "rearGlass",
    "rearLight",
    "frontBumper",
    "frontDoor",
    "frontGlass",
    "frontLight",
    "hood",
    "mirror",
    "tailgate",
    "trunk",
    "wheel",
)
CATEGORIES = np.array(
    [1, 2, 3, 2, 4, 4, 2, 4, 5, 6, 7, 6, 8, 8, 6, 8, 9, 10, 0, 10, 11, 12, 13], np.uint8
)


def check(path, digest):
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
            raise ValueError(f"Unexpected {path.name} hash")
    return str(path)


def panel_masks(pred, proto):
    """Return the most confident visible part per pixel in the detector square."""
    boxes = pred[0].T
    classes = boxes[:, 4:27].argmax(axis=1)
    scores = boxes[np.arange(len(boxes)), classes + 4]
    groups = CATEGORIES[classes]
    labels = np.zeros((640, 640), np.uint8)
    certainty = np.zeros_like(labels)
    for group in np.unique(groups[scores >= 0.36]):
        if not group:
            continue
        rows = np.where((groups == group) & (scores >= 0.36))[0]
        corners = boxes[rows, :4].copy()
        corners[:, :2] -= corners[:, 2:] / 2
        for k in cv2.dnn.NMSBoxes(corners.tolist(), scores[rows].tolist(), 0.35, 0.50):
            i = rows[k]
            x, y, w, h = corners[k]
            left, top = np.clip(np.floor([x, y]).astype(int), 0, 640)
            right, bottom = np.clip(np.ceil([x + w, y + h]).astype(int), 0, 640)
            if right <= left or bottom <= top:
                continue
            logits = (boxes[i, 27:] @ proto[0].reshape(32, -1)).reshape(160, 160)
            region = np.s_[top:bottom, left:right]
            pixels = cv2.resize(logits, (640, 640))[region] > 0
            confidence = round(float(scores[i]) * 255)
            replace = pixels & (certainty[region] < confidence)
            labels[region][replace] = group
            certainty[region][replace] = confidence
    return labels, certainty


def estimate(rgb, mask, parts, depth=None):
    """Crop around one car. Return predictions in shape.project's 640×480 frame."""
    x, y, w, h = cv2.boundingRect(mask)
    if min(w, h) < 20:
        raise ValueError("Missing car")
    side = max(w, h) * 1.21
    scale = 640 / side
    transform = np.float32(
        [[scale, 0, 320 - (x + w / 2) * scale], [0, scale, 320 - (y + h / 2) * scale]]
    )
    crop = cv2.warpAffine(rgb, transform, (640, 640), borderValue=(114, 114, 114))
    parts.setInput(cv2.dnn.blobFromImage(crop, 1 / 255))
    labels, certainty = panel_masks(
        *parts.forward(parts.getUnconnectedOutLayersNames())
    )

    def restore(a, mode):
        return cv2.warpAffine(
            a, transform, (640, 480), flags=cv2.WARP_INVERSE_MAP | mode
        )

    data = {
        "labels": restore(labels, cv2.INTER_NEAREST),
        "confidence": restore(certainty, cv2.INTER_NEAREST),
        "mask": mask,
    }
    if depth is not None:
        # Relative inverse depth. No metric units before registration.
        inp = (
            cv2.resize(crop, (392, 392), interpolation=cv2.INTER_CUBIC).astype(
                np.float32
            )
            / 255
        )
        inp = (inp - np.float32([0.485, 0.456, 0.406])) / np.float32(
            [0.229, 0.224, 0.225]
        )
        estimate = depth.run(None, {"pixel_values": inp.transpose(2, 0, 1)[None]})[0][0]
        data["relative"] = restore(
            cv2.resize(estimate, (640, 640)), cv2.INTER_LINEAR
        ).astype(np.float16)
    for v in data.values():
        v[mask == 0] = 0
    return data


def prepare(image, detector=None):
    h, w = image.shape[:2]
    s = min(640 / w, 480 / h)
    nw, nh = round(s * w), round(s * h)
    left, top = (640 - nw) // 2, (480 - nh) // 2
    frame = np.full((480, 640, 3), 114, np.uint8)
    mask = np.zeros((480, 640), np.uint8)
    dest = np.s_[top : top + nh, left : left + nw]
    rgb = image[:, :, 2::-1]
    if detector is None:
        alpha = image[:, :, 3]
        rgb = (
            rgb.astype(float) * alpha[:, :, None] / 255
            + 114 * (1 - alpha[:, :, None] / 255)
        ).astype(np.uint8)
        mask[dest] = cv2.resize(alpha, (nw, nh)) > 128
    else:
        contour = vision.segment(detector, image)
        if contour is None:
            return None
        cv2.fillPoly(mask, [contour.astype(np.int32)], 1)
    frame[dest] = cv2.resize(rgb, (nw, nh), interpolation=cv2.INTER_AREA)
    return frame, mask


def identity(data, kind):
    return hashlib.sha256(
        data + f"{kind}:1:{PARTS}:{DEPTH}:{vision.ONNX_SHA256}".encode()
    ).hexdigest()


def predict(file, out, parts, depth=None, vehicle=None, digest=None):
    raw = file.read_bytes()
    if digest and hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError("Source frame changed")
    key = identity(raw, "photo" if vehicle else "rig")
    if out.exists():
        with np.load(out, allow_pickle=False) as data:
            if str(data["key"]) != key:
                raise ValueError("Stale prediction, use a new output directory")
        return
    im = cv2.imdecode(
        np.frombuffer(raw, np.uint8),
        cv2.IMREAD_COLOR if vehicle else cv2.IMREAD_UNCHANGED,
    )
    if im is None:
        raise ValueError("Unreadable input")
    pair = prepare(im, vehicle)
    result = estimate(*pair, parts, depth) if pair else {}
    # Publish the complete NPZ atomically without replacing a previous
    # result if two local workers were asked to process the same source.
    with NamedTemporaryFile(dir=out.parent) as stream:
        np.savez_compressed(stream, key=key, **result)
        stream.flush()
        out.hardlink_to(stream.name)


def run(photo, work, kind):
    cv2.setNumThreads(2)
    parts = cv2.dnn.readNetFromONNX(check(work / "parts.onnx", PARTS))
    out = work / kind
    out.mkdir(exist_ok=True)
    if kind == "stock":
        for i, c in enumerate(
            json.loads((photo / "catalogue.json").read_text())["cars"]
        ):
            model = c["id"]
            if not re.fullmatch(r"[a-z0-9_-]+", model):
                raise ValueError("Unknown model")
            predict(
                Path("apps/bay06/public/cars") / (model + ".png"),
                out / (model + ".npz"),
                parts,
            )
            if i % 50 == 0:
                print(i, model, flush=True)
        return
    vehicle, depth = photo_models(photo, work)
    for item in json.loads((photo / "review.json").read_text()):
        for job in [item] + ([item["confirmation"]] if "confirmation" in item else []):
            predict_capture(photo, out, parts, depth, vehicle, job)
            print(item["id"], job["capture"], flush=True)


def photo_models(photo, work):
    vehicle = vision.detector(photo / "car.onnx")
    opts = rt.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.inter_op_num_threads = 1
    depth = rt.InferenceSession(
        check(work / "depth.onnx", DEPTH), opts, providers=["CPUExecutionProvider"]
    )
    return vehicle, depth


def predict_capture(photo, out, parts, depth, vehicle, job, only=None):
    capture = int(job["capture"])
    folder = photo / str(capture)
    data = (folder / "views.json").read_bytes()
    if hashlib.sha256(data).hexdigest() != job["viewsHash"]:
        raise ValueError("Unreviewed frames")
    for frame in json.loads(data)["frames"]:
        n = int(frame["view"])
        if only is not None and n not in only:
            continue
        predict(
            folder / f"{n:02}.jpg",
            out / f"{capture}-{n}.npz",
            parts,
            depth,
            vehicle,
            frame["sha256"],
        )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("photo", type=Path)
    p.add_argument("work", type=Path)
    p.add_argument("kind", choices=["photos", "stock"])
    a = p.parse_args()
    run(a.photo, a.work, a.kind)
