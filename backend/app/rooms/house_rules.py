"""The four Frat House table games: beer pong, flip cup, darts and pool.

Pure rules with no clock, no randomness and no I/O. A shot is an aim and a release, and the same
shot at the same table always lands in the same place. The web app draws that shot from
`commons-games/rules.ts` and `pool.ts`. `tests/house_shots.json` holds both to the same results.

The pool table only adds, multiplies, divides and takes square roots. Those give the same bits in
Python and in every browser, so eight colliding balls cannot drift apart between two screens.
"""

import math
from typing import Any

from app.rooms.party_types import HouseTable

Match = dict[str, Any]
Ball = dict[str, float]

CUPS = [(178, 113), (250, 113), (322, 113), (211, 175), (289, 175), (250, 240)]
RACK = [
    (205, 202), (486, 202), (511, 187.5), (536, 231), (536, 173), (511, 216.5), (536, 202),
    (561, 187.5),
]
BULL = (250, 216)
DART_RADIUS = 175
NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
RINGS = [0.047, 0.104, 0.556, 0.62, 0.925, 1]
FLIP_TOLERANCE = 0.129
TARGET = {"pong": 6, "flip": 3, "pool": 4}
DARTS = 6

RADIUS = 14
LEFT, TOP, RIGHT, BOTTOM = 40, 37, 700, 367
POCKETS = [(x, y) for y in (37, 367) for x in (40, 370, 700)]
DT = 1 / 120
DRAG = 235


def _distance(ax: float, ay: float, bx: float, by: float) -> float:
    dx, dy = ax - bx, ay - by
    return math.sqrt(dx * dx + dy * dy)


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def start(game: HouseTable, first: int = 0) -> Match:
    return {
        "game": game, "turn": first, "scores": [0, 0], "turns": 0, "result": None, "last": "",
        "cups": [list(range(len(CUPS))), list(range(len(CUPS)))], "darts": [],
        "balls": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(RACK)],
    }


def darts_score(x: float, y: float) -> tuple[int, str]:
    d = _distance(x, y, BULL[0], BULL[1]) / DART_RADIUS
    if d > 1:
        return 0, "Off the board"
    if d <= RINGS[0]:
        return 50, "Bullseye"
    if d <= RINGS[1]:
        return 25, "Outer bull"
    turn = math.atan2(x - BULL[0], BULL[1] - y) * 10 / math.pi
    n = NUMBERS[(math.floor(turn + 0.5) + 20) % 20]
    if d > RINGS[4]:
        return 2 * n, f"Double {n}"
    if RINGS[2] < d <= RINGS[3]:
        return 3 * n, f"Treble {n}"
    return n, f"Single {n}"


def _spot_cue(rest: list[Ball]) -> Ball:
    """Back to the head spot, or the nearest clear place beside it."""
    for x in (205, 170, 135, 100):
        for d in (0, 35, -35, 70, -70, 105, -105):
            if all(_distance(x, 202 + d, b["x"], b["y"]) >= RADIUS * 2 for b in rest):
                return {"x": x, "y": 202 + d, "id": 0}
    return {"x": 660, "y": 202, "id": 0}


def _cushion(b: Ball) -> None:
    x = _clamp(b["x"], LEFT + RADIUS, RIGHT - RADIUS)
    y = _clamp(b["y"], TOP + RADIUS, BOTTOM - RADIUS)
    if (b["x"] - x) * b["vx"] > 0:
        b["vx"] *= -0.82
    if (b["y"] - y) * b["vy"] > 0:
        b["vy"] *= -0.82
    b["x"], b["y"] = x, y


def _collide(a: Ball, b: Ball) -> None:
    dx, dy = b["x"] - a["x"], b["y"] - a["y"]
    square = dx * dx + dy * dy
    if square >= 4 * RADIUS * RADIUS:
        return
    dist = math.sqrt(square)
    x = dx / dist if dist > 0 else 1
    y = dy / dist if dist > 0 else 0
    step = (2 * RADIUS - dist) / 2
    a["x"] -= x * step
    b["x"] += x * step
    a["y"] -= y * step
    b["y"] += y * step
    velocity = (a["vx"] - b["vx"]) * x + (a["vy"] - b["vy"]) * y
    if velocity <= 0:
        return
    impulse = velocity * 0.968
    a["vx"] -= x * impulse
    a["vy"] -= y * impulse
    b["vx"] += x * impulse
    b["vy"] += y * impulse


def strike(balls: list[Ball], aim: tuple[float, float], power: float) -> tuple[list[Ball], list[int]]:
    """Five seconds of table time at most. Returns the resting balls and what dropped, in order."""
    cue = balls[0]
    reach = _distance(aim[0], aim[1], cue["x"], cue["y"])
    dx = (aim[0] - cue["x"]) / reach if reach else 1
    dy = (aim[1] - cue["y"]) / reach if reach else 0
    velocity = _clamp(power, 0, 1) * 885 + 95
    moving = [
        {**b, "vx": dx * velocity if b["id"] == 0 else 0, "vy": dy * velocity if b["id"] == 0 else 0}
        for b in balls
    ]
    potted: list[int] = []
    for _ in range(600):
        for i in range(len(moving) - 1, -1, -1):
            b = moving[i]
            b["x"] += b["vx"] * DT
            b["y"] += b["vy"] * DT
            if any(_distance(b["x"], b["y"], px, py) < 24 for px, py in POCKETS):
                potted.append(int(b["id"]))
                moving.pop(i)
            else:
                _cushion(b)
        for i in range(len(moving)):
            for j in range(i + 1, len(moving)):
                _collide(moving[i], moving[j])
        busy = False
        for b in moving:
            _cushion(b)
            speed = math.sqrt(b["vx"] * b["vx"] + b["vy"] * b["vy"])
            gain = (speed - DT * DRAG) / speed if speed > DT * DRAG else 0
            b["vx"] *= gain
            b["vy"] *= gain
            busy = busy or gain > 0
        if not busy:
            break
    end = [{"x": b["x"], "y": b["y"], "id": b["id"]} for b in moving]
    if 0 in potted:
        end.insert(0, _spot_cue(end))
    return end, potted


def pass_turn(match: Match) -> Match:
    """Someone wandered off mid-turn. In darts, that dart is thrown away."""
    result = _darts_result(match["scores"]) if _last_dart(match) else None
    return {
        **match, "turn": 1 - match["turn"], "turns": match["turns"] + 1, "last": "Turn passed",
        "result": result,
    }


def _last_dart(match: Match) -> bool:
    return match["game"] == "darts" and match["turns"] + 1 == DARTS


def _darts_result(scores: list[int]) -> int | str:
    return "draw" if scores[0] == scores[1] else int(scores[1] > scores[0])


def take_shot(match: Match, aim: tuple[float, float], force: float) -> Match:
    if match["result"] is not None:
        raise ValueError("The match is complete")
    game, seat = match["game"], match["turn"]
    force = _clamp(force, 0, 1)
    miss = force - 0.5
    turns = match["turns"]
    after = {
        **match, "turns": turns + 1, "turn": 1 - seat, "scores": list(match["scores"]),
        "cups": [list(rack) for rack in match["cups"]],
    }
    points = 0
    if game == "pong":
        x = aim[0] + 26 * miss * math.sin(turns * 1.6)
        y = aim[1] - 140 * miss
        gaps = {cup: _distance(CUPS[cup][0], CUPS[cup][1], x, y) for cup in match["cups"][seat]}
        hit = next((cup for cup, gap in gaps.items() if gap <= 22), None)
        if hit is not None:
            points = 1
            after["cups"][seat].remove(hit)
            after["last"] = "Clean shot" if gaps[hit] < 9 else "Cup in"
        elif any(gap <= 35 for gap in gaps.values()):
            after["last"] = "Off the rim"
        else:
            after["last"] = "Too long" if miss > 0 else "Too short" if miss < 0 else "Missed"
    elif game == "flip":
        points = int(abs(miss) <= FLIP_TOLERANCE)
        after["last"] = "Landed" if points else "Too soft" if miss < 0 else "Too hard"
    elif game == "darts":
        offset = miss * 124
        x, y = aim[0] + math.sin(turns * 1.57 + 0.5) * offset, aim[1] - offset
        points, after["last"] = darts_score(x, y)
        after["darts"] = [*match["darts"], {"at": {"x": x, "y": y}, "seat": seat}]
    else:
        after["balls"], potted = strike(match["balls"], aim, force)
        scratch = 0 in potted
        points = len(potted) - scratch
        if points and not scratch:
            after["turn"] = seat
        if scratch:
            after["last"] = "Scratch · pass" if points else "Scratch"
        else:
            after["last"] = f"Potted {points}" if points else "No pot"
    after["scores"][seat] += points
    if game == "darts":
        if _last_dart(match):
            after["result"] = _darts_result(after["scores"])
    elif after["scores"][seat] >= TARGET[game]:
        after["result"] = after["turn"] = seat
    return after
