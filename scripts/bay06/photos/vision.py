"""CPU-only masks for uncalibrated walkarounds. No network or image export."""

import hashlib
import json

import cv2
import numpy as np
import onnxruntime as rt

ONNX_SHA256 = "9373c971598d799b54e6911e5a665b99653eb0be611471c28ae9dc3676a6a995"


def detector(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != ONNX_SHA256:
        raise ValueError("Use the pinned 480x640 segmenter")
    opts = rt.SessionOptions()
    opts.intra_op_num_threads = opts.inter_op_num_threads = 1
    cv2.setNumThreads(1)
    return rt.InferenceSession(str(path), opts, providers=["CPUExecutionProvider"])


def segment(session, image):
    h, w = image.shape[:2]
    scale = min(640 / w, 480 / h)
    nw, nh = round(w * scale), round(h * scale)
    left, top = (640 - nw) // 2, (480 - nh) // 2
    rgb = np.full((480, 640, 3), 114, np.uint8)
    rgb[top : top + nh, left : left + nw] = cv2.resize(
        image, (nw, nh), interpolation=cv2.INTER_AREA
    )[:, :, ::-1]
    x = rgb.astype(np.float32).transpose(2, 0, 1)[None] / 255
    pred, proto = session.run(None, {session.get_inputs()[0].name: x})
    boxes = pred[0].T
    confidence = boxes[:, [6, 9, 11]].max(axis=1)
    cx, cy, bw, bh = boxes[:, :4].T
    dist = np.hypot((cx - 320) / nw, (cy - 240) / nh)
    eligible = (confidence > 0.52) & (bw * bh > 0.045 * nw * nh) & (dist < 0.27)
    if not eligible.any():
        return None
    rank = confidence * bw * bh * np.exp(-8 * dist**2)
    i = np.argmax(np.where(eligible, rank, 0))
    d = boxes[i]
    x1, y1 = np.floor(d[:2] - d[2:4] / 2).astype(int)
    x2, y2 = np.ceil(d[:2] + d[2:4] / 2).astype(int)
    if x1 <= left + 1 or y1 <= top + 1 or x2 >= left + nw - 1 or y2 >= top + nh - 1:
        return None
    logits = (d[84:] @ proto[0].reshape(32, -1)).reshape(120, 160)
    mask = np.zeros((480, 640), np.uint8)
    mask[y1:y2, x1:x2] = cv2.resize(logits, (640, 480))[y1:y2, x1:x2] > 0
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None
    contour = max(contours, key=cv2.contourArea)
    if cv2.contourArea(contour) < 0.38 * bw[i] * bh[i]:
        return None
    return contour[:, 0, :].astype(float)


def hints(anchors, views):
    """View IDs are ordered, not calibrated degrees. Interpolate a coarse initial yaw."""
    if len(anchors) != 4 or len(set(anchors)) != 4 or not set(anchors) <= set(views):
        raise ValueError("Identify four different sampled cardinal views")
    ids = sorted(anchors)
    steps = [(anchors.index(i) - anchors.index(ids[0])) % 4 for i in ids]
    if steps not in ([0, 1, 2, 3], [0, 3, 2, 1]):
        raise ValueError("Inconsistent turntable order")
    direction = 1 if steps[1] == 1 else -1
    angles = -np.pi / 2 * (anchors.index(ids[0]) + direction * np.arange(5))
    return np.interp(
        [(v - ids[0]) % 100 + ids[0] for v in views], ids + [ids[0] + 100], angles
    )


def observations(session, directory, anchors):
    data = json.loads((directory / "views.json").read_text())
    frames = data["frames"]
    views = [f["view"] for f in frames]
    if views != sorted(set(views)) or min(views) < 0 or max(views) > 99:
        raise ValueError("Expected ordered unique view IDs 0-99")
    seen = set()
    angles = hints(anchors, views) if anchors is not None else np.zeros(len(views))
    for frame, angle in zip(frames, angles, strict=True):
        view = frame["view"]
        if frame["file"] != f"{view:02}.jpg":
            raise ValueError("Invalid frame name")
        raw = (directory / frame["file"]).read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        if digest != frame["sha256"]:
            raise ValueError(f"Frame {view} changed after review")
        if digest in seen:
            continue
        seen.add(digest)
        frame_data = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
        if frame_data is None:
            continue
        contour = segment(session, frame_data)
        if contour is not None:
            yield view, float(angle), contour
