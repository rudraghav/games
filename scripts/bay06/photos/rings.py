"""Screen a circular optic hypothesis against several calibrated photographs.

A ring is an appearance cue inside a lamp aperture. Its depth behind the
glass is an estimate, not a section through the original reflector bowl.
"""

import cv2
import numpy as np

if __package__:
    from . import detail_fit as fit
    from . import surface, visibility
else:
    import detail_fit as fit
    import surface
    import visibility


def propose(cam, img):
    # Hough votes are only seeds. Every seed has to lie within a visible
    # lamp and explain a second training view and unseen angles.
    grey = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    result = []
    for b in boxes(cam, img):
        x, y, u, v = b
        patch = grey[y:v, x:u]
        if min(patch.shape) < 32:
            continue
        candidates = cv2.HoughCircles(
            patch,
            cv2.HOUGH_GRADIENT,
            dp=1.2,
            minDist=12,
            param1=72,
            param2=21,
            minRadius=7,
            maxRadius=min(90, round((v - y) * 0.46)),
        )
        if candidates is None:
            continue
        h, w = img.shape[:2]
        factor = min(640 / w, 480 / h)
        width, height = round(w * factor), round(h * factor)
        for px, py, rr in candidates[0, :8]:
            xy = (
                (np.array([x + px, y + py]) + 0.5) * [width / w, height / h]
                - 0.5
                + [(640 - width) // 2, (480 - height) // 2]
            )
            cx, cy = np.rint(xy).astype(int)
            if not cam.trusted[cy, cx] or cam.labels[cy, cx] != 8:
                continue
            disp = cam.disparity[cy, cx]
            radius = rr * factor / (cam.pose[5] * disp)
            if not 0.023 <= radius <= 0.092:
                continue
            centre = visibility.backproject(xy[None, :], np.array([disp]), cam.pose)[0]
            if centre[0] > -0.6 or abs(centre[2]) < 0.18:
                continue
            # Keep the central sightline fixed when testing depths. Moving
            # only along X would silently shift the image at oblique angles.
            screen, toward = visibility.axes(cam.pose)
            eye = (
                toward * cam.pose[5] / cam.pose[2]
                - screen @ cam.pose[3:5] / cam.pose[2]
            )
            ray = centre - eye
            if ray[0] < 0.52 * np.linalg.norm(ray):
                continue
            for inset in [0.004, 0.020, 0.036, 0.052, 0.068]:
                for scale in [0.92, 1.0, 1.08]:
                    result.append(
                        [*(centre + inset * ray / ray[0]), radius * scale, inset]
                    )
    return result


def boxes(cam, img):
    if visibility.axes(cam.pose)[1][0] > -0.55:
        return
    _, _, stats, _ = cv2.connectedComponentsWithStats(
        ((cam.labels == 8) & cam.valid).astype(np.uint8)
    )
    for x, y, w, h, a in sorted(stats[1:], key=lambda n: -n[4])[:2]:
        if a < 110:
            continue
        box = np.rint(fit.native(np.array([[x, y], [x + w, y + h]]), img)).astype(int)
        if np.min(box[1] - box[0]) >= 28 and np.min(box) > 0:
            yield (*box[0], *box[1])


def circle(rings, steps=36):
    a = np.arange(steps) * 2 * np.pi / steps
    uv = np.stack([np.zeros(steps), np.sin(a), np.cos(a)], axis=-1)
    return rings[:, None, :3] + rings[:, None, 3:4] * uv[None, :, :]


def evidence(rings, cam, img, *, controls=False):
    # A visible arc needs labelled lamp glass in front of it and no deep
    # occluder. Membership in a coarse headlight rectangle is insufficient.
    count = len(rings)
    yaw = visibility.axes(cam.pose)[1]
    if not count or yaw[0] > -0.46:
        if controls:
            return np.zeros(count), np.zeros(count, bool), np.zeros(count, bool)
        return np.zeros(count), np.zeros(count, bool)
    coords = visibility.project(circle(rings).reshape(-1, 3), cam.pose)
    x, y = np.rint(coords[:, :2]).astype(int).T
    good = (x >= 1) & (x < 639) & (y >= 1) & (y < 479)
    x, y = x.clip(0, 639), y.clip(0, 479)
    fore = cam.disparity[y, x]
    depth = 1 / coords[:, 2] - np.divide(
        1.0, fore, out=np.full_like(fore, np.inf), where=fore > 0
    )
    good &= (
        (cam.labels[y, x] == 8) & cam.valid[y, x] & (depth >= -0.024) & (depth <= 0.125)
    )
    uv = fit.native(coords[:, :2], img).reshape(count, -1, 2)
    core = fit.native(visibility.project(rings[:, :3], cam.pose)[:, :2], img)
    spoke = uv - core[:, None, :]
    radius = np.linalg.norm(spoke, axis=2)
    h, w = img.shape[:2]
    good = (
        good.reshape(radius.shape)
        & (radius > 6)
        & np.all((uv > 7) & (uv < [w - 7, h - 7]), axis=2)
    )
    direction = spoke / np.maximum(radius[:, :, None], 0.001)

    def level(offset, shift=0):
        pix = cv2.remap(
            img,
            (uv + offset * direction + shift).astype(np.float32),
            None,
            cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_REPLICATE,
        )
        return pix.mean(-1, dtype=np.float32)

    # Prefer a circular boundary over a general patch of bright metal.
    inner, outer = level(-2), level(2)
    strength = np.abs(inner - outer)
    control = (np.abs(level(-6) - inner) + np.abs(level(6) - outer)) * 0.5
    edge = np.clip((strength - 0.5 * control) / 35, 0, 1)
    score = (edge * good).sum(1) / np.maximum(good.sum(1), 1)
    visible = good.mean(1) >= 0.70
    if not controls:
        return score, visible
    # A bright bar cutting through a patch can score well on raw arc contrast.
    # Require distributed sectors and a distinct peak relative to displaced
    # centres. Keep failed controls in the denominator of visible views.
    sectors = ((edge * good).reshape(count, 9, 4).mean(-1) > 0.25).sum(1)
    distance = np.maximum(5, np.median(radius, axis=1) * 0.35)[:, None, None]
    rivals = []
    for theta in np.arange(8) * np.pi / 4:
        shift = distance * np.array([np.cos(theta), np.sin(theta)])
        a, b = level(-2, shift), level(2, shift)
        rival = (
            np.abs(a - b)
            - 0.25 * (np.abs(level(-6, shift) - a) + np.abs(level(6, shift) - b))
        ) / 35
        rivals.append((np.clip(rival, 0, 1) * good).sum(1) / np.maximum(good.sum(1), 1))
    locked = (
        (sectors >= 7)
        & (good.mean(1) >= 0.88)
        & (score >= np.max(rivals, axis=0) + 0.04)
    )
    return score, visible, locked


def select(rings, scores, valid, angles):
    strong = surface.angular_support(valid & (scores >= 0.32), angles, gap=15)
    score = (scores * valid).sum(0) / np.maximum(valid.sum(0), 1)
    picked = []
    for i in np.argsort(-score):
        if not strong[i] or score[i] < 0.30:
            continue
        if any(
            np.linalg.norm(rings[j, :3] - rings[i, :3]) < rings[i, 3] + rings[j, 3]
            for j in picked
        ):
            continue
        picked.append(int(i))
    return picked


def reserve(scores, valid):
    seen = np.sum(valid, axis=0)
    support = np.sum((scores >= 0.28) & valid, axis=0)
    average = np.sum(scores * valid, axis=0) / np.maximum(seen, 1)
    return [
        {
            "views": int(n),
            "supported": int(k),
            "score": round(float(a), 5),
            "passed": bool(n > 0 and 2 * k > n and a >= 0.28),
        }
        for n, k, a in zip(seen, support, average, strict=True)
    ]
