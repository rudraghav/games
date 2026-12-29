"""Who can hear whom at a private party: close by, with no wall in between.

The browser draws these walls and stops people walking through them. The server decides the voice
audience, so it needs the same list. `party-spaces.test.tsx` fails if the two ever differ.
"""

import math

VOICE_RADIUS = 7
# Each wall is [centre x, centre z, width, depth] on the floor plan, in map units.
WALLS: dict[str, list[list[float]]] = {
    "frat": [
        [-6.25, -3.5, 0.16, 4],  # stair
        [-9.25, -3.5, 0.16, 4],  # stair
        [-13.625, -5.5, 8.75, 0.23],  # edge
        [-2.97, 8.15, 0.18, 7.7],  # wood
        [-11.8, 2.72, 5.7, 0.2],  # wood
        [-3.59, 2.72, 1.24, 0.2],  # wood
        [6.25, -3.5, 0.16, 4],  # stair
        [9.25, -3.5, 0.16, 4],  # stair
        [13.625, -5.5, 8.75, 0.23],  # edge
        [2.97, 8.15, 0.18, 7.7],  # fence
        [11.8, 2.72, 5.7, 0.2],  # wood
        [3.59, 2.72, 1.24, 0.2],  # fence
        [0, -5.5, 12.5, 0.23],  # edge
        [8.95, 7.36, 0.18, 9.28],  # fence
        [7.82, 2.72, 2.26, 0.2],  # fence
        [-7.65, 2.72, 2.6, 0.2],  # wood
        [-16.95, 2.72, 2.1, 0.2],  # wood
        [-8.98, 7.5, 0.18, 5.45],  # wood
    ],
}


def _crosses(ax: float, az: float, bx: float, bz: float, wall: list[float]) -> bool:
    """Whether the straight line from a to b passes through the wall's rectangle."""
    x, z, width, depth = wall
    enter, leave = 0.0, 1.0
    for start, step, low, high in (
        (ax, bx - ax, x - width / 2, x + width / 2),
        (az, bz - az, z - depth / 2, z + depth / 2),
    ):
        if step == 0:
            if not low <= start <= high:
                return False
            continue
        near, far = sorted(((low - start) / step, (high - start) / step))
        enter, leave = max(enter, near), min(leave, far)
        if enter > leave:
            return False
    return True


def within_hearing(zone: str, ax: float, az: float, bx: float, bz: float) -> bool:
    if math.hypot(ax - bx, az - bz) >= VOICE_RADIUS:
        return False
    return not any(_crosses(ax, az, bx, bz, wall) for wall in WALLS.get(zone, ()))
