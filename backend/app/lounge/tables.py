"""Which listed room is drawn at which lounge table. Pure: no I/O.

A room started at a table keeps it while it is live. Other live rooms take the
free tables in the zone's order, newest listing first. Quiet rooms (no human
seen for ten minutes, none in the lounge) hold no table and are left out.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Protocol

from app.lounge.zones import Zone


class Placed(Protocol):
    lounge_spot: str | None



def assign_tables[R: Placed](
    zone: Zone, rooms: Sequence[tuple[R, bool]]
) -> list[tuple[R, str | None]]:
    """(room, is live) in directory order → (room, its table or None), same order."""
    placements = zone.placements
    held: dict[int, str] = {}
    taken: set[str] = set()
    for index, (room, live) in enumerate(rooms):
        spot = placements.get(room.lounge_spot)
        if live and spot is not None and spot not in taken:
            held[index] = spot
            taken.add(spot)
    free = [table.id for table in zone.tables if table.id not in taken]
    placed: list[tuple[R, str | None]] = []
    for index, (room, live) in enumerate(rooms):
        if index in held:
            placed.append((room, held[index]))
        elif live and free:
            placed.append((room, free.pop(0)))
        else:
            placed.append((room, None))
    return placed


def holder[R: Placed](zone: Zone, rooms: Sequence[tuple[R, bool]], table_id: str) -> R | None:
    """The room drawn at this table, if any."""
    return next((room for room, spot in assign_tables(zone, rooms) if spot == table_id), None)
