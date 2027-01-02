"""Project the decoded vehicle frame onto a photo or a transparent stock preview."""

import ctypes
import hashlib
import json
import subprocess
import tempfile
from functools import cache
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares

if __package__:
    from . import shape
else:
    import shape


@cache
def library():
    with tempfile.TemporaryDirectory(prefix="bay06-ray-") as tmp:
        target = str(Path(tmp) / "ray.so")
        subprocess.run(
            [
                "cc",
                "-O3",
                "-std=c11",
                "-fPIC",
                "-shared",
                str(Path(__file__).with_suffix(".c")),
                "-o",
                target,
                "-lm",
            ],
            timeout=30,
            check=True,
        )
        lib = ctypes.CDLL(target)
    integer = ctypes.c_int

    def matrix(dtype):
        return np.ctypeslib.ndpointer(
            dtype=dtype, ndim=2, flags=("C_CONTIGUOUS", "ALIGNED")
        )

    lib.trace.argtypes = [
        integer,
        matrix(np.float64),
        integer,
        matrix(np.uint32),
        integer,
        integer,
        matrix(np.float64),
        matrix(np.int32),
    ]
    lib.trace.restype = None
    return lib


def raster(projected, faces):
    p = np.ascontiguousarray(projected, np.float64)
    f = np.ascontiguousarray(faces, np.uint32)
    if (
        p.ndim != 2
        or p.shape[1] != 3
        or f.ndim != 2
        or f.shape[1] != 3
        or max(len(f), len(p)) > 10**7
    ):
        raise ValueError("Invalid mesh shape")
    if not np.isfinite(p).all() or np.max(np.abs(p)) > 1e7 or f.max() >= len(p):
        raise ValueError("Invalid projection")
    depth = np.full((480, 640), -np.inf)
    owner = np.full(depth.shape, -1, np.int32)
    library().trace(len(p), p, len(f), f, 640, 480, depth, owner)
    return depth, owner


def read(folder, model):
    meta = json.loads((folder / (model + ".json")).read_text())
    raw = (folder / (model + ".bin")).read_bytes()
    if hashlib.sha256(raw).hexdigest() != meta["geometryHash"]:
        raise ValueError("Re-export changed rig")
    points = (
        np.frombuffer(raw, "<f4", count=meta["vertices"] * 3)
        .reshape(-1, 3)
        .astype(float)
    )
    points[:, 1] -= meta["car"]["height"] / 2
    faces = np.frombuffer(raw, "<u4", offset=points.size * 4).reshape(-1, 3)
    if len(faces) != meta["triangles"] or faces.max() >= len(points):
        raise ValueError("Invalid triangles")
    return meta, points, faces


def axes(pose):
    a, e, _, _, _, _, r = pose
    right = np.array([np.cos(a), 0, -np.sin(a)])
    toward = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
    roll = np.array([[np.cos(r), np.sin(r)], [-np.sin(r), np.cos(r)]])
    screen = np.stack((right, np.cross(right, toward)), axis=1) @ roll
    return screen, toward


def proximity(p, pose):
    _, toward = axes(pose)
    distance = pose[5] / pose[2]
    z = distance - p @ toward
    if np.min(z) <= 0.28 * distance:
        raise ValueError("Unsafe near plane")
    return 1 / z


def project(p, pose):
    return np.column_stack((shape.project(p, pose), proximity(p, pose)))


def backproject(xy, disparity, pose):
    screen, toward = axes(pose)
    scale, tx, ty, focal = pose[2:6]
    distance = focal / scale
    z = 1 / disparity
    plane = (xy - [320, 240]) * z[:, None] / focal - [tx / scale, ty / scale]
    return plane @ screen.T + (distance - z)[:, None] * toward


def align_preview(points, mask):
    # A catalogue preview can be orthographic. Fit inverse focal length down
    # to zero without confusing an unobserved back face with an absent part.
    outline = cv2.convexHull(cv2.findNonZero(mask))[:, 0, :]
    target = shape.support(outline.astype(float))
    hull = shape.surface(points)
    center = (outline.max(axis=0) + outline.min(axis=0)) / 2 - [320, 240]
    guess = [-0.66, 0.28, 1, *center, 0, 0]

    def camera(x):
        return np.array([*x[:5], 1000 / max(1e-6, x[5]), x[6]])

    guess[2] = np.clip(
        np.ptp(outline, axis=0).sum()
        / np.ptp(shape.project(hull, camera(guess)), axis=0).sum(),
        6,
        300,
    )

    def error(x):
        delta = shape.support(shape.project(hull, camera(x))) - target
        return np.r_[delta, x[6] * 260, x[5] * 1.5]

    fit = least_squares(
        error,
        guess,
        bounds=(
            [-1.2, 0.005, 3, -200, -150, 0, -0.08],
            [-0.1, 0.72, 400, 200, 150, 2.3, 0.08],
        ),
        loss="soft_l1",
        f_scale=2,
        max_nfev=28,
    )
    return camera(fit.x), float(np.abs(fit.fun[:-2]).mean())
