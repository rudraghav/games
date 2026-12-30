"""Who is playing whom at the pool table, the dartboard and the cup tables.

The caller supplies the tables of one space and everyone standing in it. Reading never writes:
a view is worked out from a copy, so a player who drops off the network for a moment still has
their seat when they return. Changes run under the party's exclusive lock.
"""

import copy
from typing import Any

from fastapi import HTTPException

from app.rooms import house_rules
from app.rooms.party_types import HOUSES, HouseTable, PartyZone
from app.rooms.schemas import (
    HouseAction,
    HouseMatch,
    HouseSeating,
    HouseShot,
    HouseTableView,
)

QUEUE = 6
# After this long, the other player may move the game along.
IDLE_SECONDS = 45
# A table nobody has touched for this long is from another night.
FORGET_SECONDS = 60 * 60
MOVED_ON = "The game moved on. Here is the table now."
TAKEN = "That table is taken for now."

Table = dict[str, Any]


def _key(zone: PartyZone, name: str) -> str:
    """Where a table is saved. The Frat House came first, so its tables have no mark."""
    return name if zone == "frat" else f"{zone}:{name}"


def tables_in(saved: dict[str, Table], *zones: PartyZone) -> dict[str, Table]:
    """The saved tables that stand in these spaces, still under their saved names."""
    keys = [_key(zone, name) for zone in zones for name in HOUSES.get(zone, ())]
    return {key: saved[key] for key in keys if key in saved}


class HouseTables:
    def __init__(
        self, zone: PartyZone, saved: dict[str, Table], present: set[str],
        blocked: set[tuple[str, str]], now: float,
    ) -> None:
        self.zone = zone
        here = tables_in(saved, zone)
        self.elsewhere = {key: table for key, table in saved.items() if key not in here}
        self.tables: dict[str, Table] = {
            name: copy.deepcopy(here[key]) for name in HOUSES.get(zone, ())
            if (key := _key(zone, name)) in here
        }
        self.present = present
        self.blocked = blocked
        self.now = now
        for name in list(self.tables):
            self._repair(name)

    def saved(self) -> dict[str, Table]:
        """Every space's tables, for the room."""
        return self.elsewhere | {_key(self.zone, name): t for name, t in self.tables.items()}

    def _welcome(self, a: str | None, b: str | None) -> bool:
        return not a or not b or ((a, b) not in self.blocked and (b, a) not in self.blocked)

    def _repair(self, name: str) -> None:
        table = self.tables[name]
        if table["at"] <= self.now - FORGET_SECONDS:
            del self.tables[name]
            return
        seats = [uid if uid in self.present else None for uid in table["seats"]]
        if not self._welcome(*seats):
            seats[1] = None
        table["queue"] = [uid for uid in table["queue"] if uid in self.present]
        if seats != table["seats"]:
            self._seat(name, seats)
        elif not any(seats):
            del self.tables[name]

    def _seat(self, name: str, seats: list[str | None], first: int = 0) -> None:
        """Fill the free seats from the queue. Two players always means a fresh match."""
        table = self.tables[name]
        for i, uid in enumerate(seats):
            if uid is None:
                waiting = next(
                    (w for w in table["queue"] if w not in seats and self._welcome(w, seats[1 - i])),
                    None,
                )
                if waiting:
                    table["queue"].remove(waiting)
                    seats[i] = waiting
        if not any(seats):
            del self.tables[name]
            return
        ready = all(seats)
        table.update(
            seats=seats, shot=None, at=self.now, round=table["round"] + 1,
            match=house_rules.start(name, first) if ready else None,  # type: ignore[arg-type]
        )

    def leave(self, user_id: str) -> None:
        for name in list(self.tables):
            table = self.tables[name]
            table["queue"] = [uid for uid in table["queue"] if uid != user_id]
            if user_id in table["seats"]:
                self._seat(name, [None if uid == user_id else uid for uid in table["seats"]])

    def act(self, user_id: str, data: HouseAction) -> None:
        name = data.table
        if user_id not in self.present:
            raise HTTPException(409, "Come back to the table first.")
        if name not in HOUSES.get(self.zone, ()):
            raise HTTPException(409, "There is no table like that here.")
        if data.action == "leave":
            self.leave(user_id)
            return
        if data.action == "sit":
            self._sit(user_id, name)
            return
        table = self.tables.get(name)
        if not table or not table["match"] or data.round != table["round"]:
            raise HTTPException(409, MOVED_ON)
        match = table["match"]
        if data.action == "again":
            # The next in line may also call it, so a winner who wandered off cannot hold the table.
            if match["result"] is None or user_id not in (*table["seats"], *table["queue"]):
                raise HTTPException(409, "Finish this game first.")
            self._again(name)
            return
        if user_id not in table["seats"]:
            raise HTTPException(409, MOVED_ON)
        seat = table["seats"].index(user_id)
        if data.turns != match["turns"]:
            # The same throw sent twice is one throw.
            shot = table["shot"]
            if data.action == "shoot" and shot and shot == self._shot(data, seat):
                return
            raise HTTPException(409, MOVED_ON)
        elif match["result"] is not None:
            raise HTTPException(409, "This game is over.")
        elif data.action == "pass":
            if seat == match["turn"] or self.now - table["at"] < IDLE_SECONDS:
                raise HTTPException(409, "Give them a moment longer.")
            table.update(match=house_rules.pass_turn(match), shot=None, at=self.now)
        else:
            if seat != match["turn"]:
                raise HTTPException(409, "It’s not your turn yet.")
            assert data.aim and data.force is not None
            table.update(
                match=house_rules.take_shot(match, (data.aim.x, data.aim.y), data.force),
                shot=self._shot(data, seat), at=self.now,
            )

    @staticmethod
    def _shot(data: HouseAction, seat: int) -> dict[str, Any]:
        assert data.aim
        return {
            "seat": seat, "turns": data.turns, "aim": data.aim.model_dump(), "force": data.force,
        }

    def _sit(self, user_id: str, name: HouseTable) -> None:
        table = self.tables.get(name)
        if table and user_id in (*table["seats"], *table["queue"]):
            return
        if table and (
            len(table["queue"]) >= QUEUE
            or not all(self._welcome(user_id, uid) for uid in (*table["seats"], *table["queue"]))
        ):
            raise HTTPException(409, TAKEN)
        # One person, one table.
        self.leave(user_id)
        table = self.tables.setdefault(name, {
            "seats": [None, None], "queue": [], "match": None, "shot": None, "round": 0,
            "at": self.now,
        })
        table["queue"] = [*table["queue"], user_id]
        if not all(table["seats"]):
            self._seat(name, list(table["seats"]))

    def _again(self, name: str) -> None:
        """Winner stays on when someone is waiting. Otherwise the loser goes first."""
        table = self.tables[name]
        result = table["match"]["result"]
        loser = 1 if result == "draw" else 1 - result
        seats = list(table["seats"])
        stays = seats[1 - loser]
        if any(self._welcome(uid, stays) for uid in table["queue"]):
            seats[loser] = None
        self._seat(name, seats, first=loser)

    def seating(self, visible: set[str]) -> list[HouseSeating]:
        """Tables with someone at them. One with a person you cannot see is left out."""
        return [
            HouseSeating(
                table=name, seats=table["seats"], queue=table["queue"], round=table["round"],  # type: ignore[arg-type]
                scores=table["match"]["scores"] if table["match"] else [0, 0],
                over=bool(table["match"] and table["match"]["result"] is not None),
                turn=table["match"]["turn"] if table["match"] else None,
            )
            for name, table in self.tables.items()
            if {*table["seats"], *table["queue"]} - {None} <= visible
        ]

    def view(self, name: HouseTable, visible: set[str]) -> HouseTableView | None:
        seating = next((entry for entry in self.seating(visible) if entry.table == name), None)
        if not seating:
            return None
        table = self.tables[name]
        return HouseTableView(
            **seating.model_dump(),
            match=HouseMatch(**table["match"]) if table["match"] else None,
            shot=HouseShot(**table["shot"]) if table["shot"] else None,
            idle=self.now - table["at"] >= IDLE_SECONDS,
        )
