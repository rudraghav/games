"""Friends at one party playing a Last Local run together.

The game itself runs in the host's browser. The server only keeps who is in each run and hands
each player a short-lived pass to that run's own data channel. Reading never writes. Changes run
under the party's exclusive lock, and every pass that ends is listed in `revoked`.
"""

import copy
from typing import Any
from uuid import uuid4

from fastapi import HTTPException

from app.rooms.party_types import RUN_SEATS, PartyRunSaved, VoiceRemoval

# More teams than one party of thirty is likely to need at once.
RUNS = 6
# A phone that locks for a moment keeps its place. After this long it has gone.
SEEN_SECONDS = 90
# The part of a private data channel's name that a voice channel can never have.
CHANNEL = "arcade"
ENDED = "That run has ended."
FULL = "That team is full. Start another one."


class PartyRuns:
    def __init__(
        self, room_id: str, saved: list[PartyRunSaved], present: set[str],
        blocked: set[tuple[str, str]],
    ) -> None:
        self.room_id = room_id
        self.runs = copy.deepcopy(saved)
        self.present = present
        self.blocked = blocked
        self.revoked: list[VoiceRemoval] = []
        for run in list(self.runs):
            staying: list[str] = []
            for seat in run["seats"]:
                if seat["user"] in present and self._welcome(seat["user"], staying):
                    staying.append(seat["user"])
            for seat in list(run["seats"]):
                if seat["user"] not in staying:
                    self._stand(run, seat["user"])

    def _welcome(self, user_id: str, others: list[str]) -> bool:
        return not any(
            (user_id, other) in self.blocked or (other, user_id) in self.blocked for other in others
        )

    def _find(self, run_id: str) -> PartyRunSaved | None:
        return next((run for run in self.runs if run["id"] == run_id), None)

    def _stand(self, run: PartyRunSaved, user_id: str) -> None:
        """Take one player out. The run lives in the host's browser, so it ends with the host."""
        if run not in self.runs:
            return
        ends = run["seats"][0]["user"] == user_id
        for seat in run["seats"]:
            if ends or seat["user"] == user_id:
                self.revoked.append(VoiceRemoval(self.room_id, CHANNEL, seat["link"], run["id"]))
        if ends:
            self.runs.remove(run)
        else:
            run["seats"] = [seat for seat in run["seats"] if seat["user"] != user_id]

    def leave(self, user_id: str) -> None:
        for run in list(self.runs):
            if any(seat["user"] == user_id for seat in run["seats"]):
                self._stand(run, user_id)

    def clear(self) -> None:
        for run in list(self.runs):
            self._stand(run, run["seats"][0]["user"])

    def open(self, user_id: str) -> PartyRunSaved:
        self.leave(user_id)
        if len(self.runs) >= RUNS:
            raise HTTPException(409, "Every arcade team is taken. Join a friend’s run instead.")
        run: PartyRunSaved = {
            "id": str(uuid4()), "playing": False, "seats": [{"user": user_id, "link": str(uuid4())}],
        }
        self.runs.append(run)
        return run

    def join(self, user_id: str, run_id: str) -> PartyRunSaved:
        run = self._find(run_id)
        # The host's own page holds the game. Opening it again elsewhere needs a new run.
        if not run or run["seats"][0]["user"] == user_id:
            raise HTTPException(409, ENDED)
        others = [seat["user"] for seat in run["seats"] if seat["user"] != user_id]
        # Never say that a block is the reason.
        if len(others) >= RUN_SEATS or not self._welcome(user_id, others):
            raise HTTPException(409, FULL)
        self.leave(user_id)
        run["seats"].append({"user": user_id, "link": str(uuid4())})
        return run

    def mark(self, user_id: str, run_id: str, playing: bool) -> None:
        run = self._find(run_id)
        if not run or run["seats"][0]["user"] != user_id:
            raise HTTPException(409, ENDED)
        run["playing"] = playing

    def give_up(self, user_id: str, run_id: str, link: str) -> None:
        """Only the tab that holds this pass can hand it back, so an old tab changes nothing."""
        run = self._find(run_id)
        if run and {"user": user_id, "link": link} in run["seats"]:
            self._stand(run, user_id)


def pass_of(run: PartyRunSaved, user_id: str) -> str:
    return next(seat["link"] for seat in run["seats"] if seat["user"] == user_id)


def seats_for(
    run: PartyRunSaved, viewer: str, names: dict[str, str], excluded: set[str],
) -> list[dict[str, Any]] | None:
    """One run as this guest may see it: nothing once the host has gone, or beside a block."""
    users = [seat["user"] for seat in run["seats"]]
    if users[0] not in names or excluded & set(users):
        return None
    mine = viewer in users
    return [
        {"user_id": seat["user"], "name": names[seat["user"]], "link": seat["link"] if mine else None}
        for seat in run["seats"] if seat["user"] in names
    ]
