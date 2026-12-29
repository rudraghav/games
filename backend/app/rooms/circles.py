"""Authorization and short-lived conversations on one private floor.

The caller supplies a complete fresh, eligible floor. Reading never writes.
Changes run under the party's exclusive lock and return everyone whose audience
changed, so the service can end a voice lease that no longer matches it.

A closed circle has its own private voice relay. An open one talks on the party
floor, where anyone within earshot can hear it and walk up to join.
"""

import base64
import hmac
import json
from collections.abc import Mapping
from itertools import combinations
from typing import Any
from uuid import uuid4

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException

from app.models import PartyPresence
from app.rooms.schemas import (
    CIRCLE_MEMBERS,
    PartyCircleAction,
    PartyCircleGroup,
    PartyCircleNote,
    PartyCircleOffer,
    PartyCircleView,
)

OFFER_SECONDS = 30
NOTE_SECONDS = 60
MAX_NOTES = 8
STALE = "The circle changed. Check who’s here and try again."
UNAVAILABLE = "That invitation is unavailable."
# One answer for closed, full, gone and blocked, so a refusal explains none of them.
NOT_OPEN = "You can’t join that circle right now."


def hosting(row: PartyPresence) -> dict[str, Any] | None:
    """The circle's own record, which only its host's row holds. Everyone else holds their place."""
    return row.circle_state if row.circle_state and "members" in row.circle_state else None


def seat(rows: Mapping[str, PartyPresence], members: list[str], *, is_open: bool) -> None:
    """A fresh circle for these people in this order, with nothing carried over. The first hosts."""
    circle = str(uuid4())
    for place, uid in enumerate(members):
        rows[uid].circle_id = circle
        rows[uid].circle_state = (
            {"place": place, "open": is_open} if place
            else {"members": members, "offer": None, "notes": [], "open": is_open}
        )


def remaining(rows: Mapping[str, PartyPresence]) -> tuple[list[str], bool]:
    """Who is left of one circle, longest-standing first, and whether it is open.

    The host's row may be gone with their phone, so each guest's own place is enough. Rows that
    don't belong together leave nobody.
    """
    hosts = [state for row in rows.values() if (state := hosting(row))]
    if len(hosts) == 1:
        members = hosts[0]["members"]
        if set(rows) <= set(members):
            return [uid for uid in members if uid in rows], bool(hosts[0].get("open"))
        return [], False
    states = [row.circle_state or {} for row in rows.values()]
    places = [state.get("place") for state in states]
    if hosts or None in places or len(set(places)) != len(places):
        return [], False
    order = sorted(rows, key=lambda uid: (rows[uid].circle_state or {})["place"])
    return order, all(state.get("open") for state in states)


class CircleFloor:
    def __init__(
        self, entries: dict[str, PartyPresence], blocked: set[tuple[str, str]], now: float,
        secret: str,
    ) -> None:
        self.entries = entries
        self.blocked = blocked
        self.now = now
        self._secret = secret.encode()

    def _cipher(self, scope: str) -> Fernet:
        purpose = f"party-circle-note-v1:{scope}".encode()
        return Fernet(base64.urlsafe_b64encode(hmac.digest(self._secret, purpose, "sha256")))

    def _compatible(self, members: list[str]) -> bool:
        # A circle is a conversation in one room. Nobody listens in through a door.
        if len({self.entries[uid].annex for uid in members}) > 1:
            return False
        return all(
            (a, b) not in self.blocked and (b, a) not in self.blocked
            for a, b in combinations(members, 2)
        )

    def _group(self, user_id: str) -> dict[str, Any] | None:
        """A stale row, missing guest or newly blocked pair invalidates the entire audience."""
        entry = self.entries.get(user_id)
        if not entry or not entry.circle_id:
            return None
        rows = {uid: row for uid, row in self.entries.items() if row.circle_id == entry.circle_id}
        leaders = [uid for uid, row in rows.items() if hosting(row)]
        if len(leaders) != 1:
            return None
        state = hosting(rows[leaders[0]])
        assert state
        members = state.get("members")
        if (
            not isinstance(members, list) or not 1 <= len(members) <= CIRCLE_MEMBERS
            or members[0] != leaders[0] or len(rows) != len(members)
            or not all(isinstance(uid, str) for uid in members)
            or set(members) != rows.keys() or not self._compatible(members)
        ):
            return None
        return state

    def _offer(self, state: dict[str, Any]) -> dict[str, Any] | None:
        offer = state.get("offer")
        if not offer or offer["until"] <= self.now:
            return None
        target = self.entries.get(offer["to"])
        # Someone already talking can only be asked aside by a member of their own circle.
        if (
            target is None or target.circle_id != offer.get("from")
            or len(state["members"]) >= CIRCLE_MEMBERS
            or not self._compatible([*state["members"], offer["to"]])
        ):
            return None
        return offer

    def _incoming(self, user_id: str) -> PartyCircleOffer | None:
        for host_id, entry in self.entries.items():
            pending = entry.circle_state and entry.circle_state.get("offer")
            if not pending or pending["to"] != user_id:
                continue
            state = self._group(host_id)
            offer = self._offer(state) if state else None
            if state and offer:
                return PartyCircleOffer(
                    id=offer["id"], host_id=host_id, member_ids=state["members"],
                )
        return None

    def _notes(self, state: dict[str, Any]) -> list[dict[str, Any]]:
        return [
            note for note in state.get("notes", [])[-MAX_NOTES:]
            if self.now - NOTE_SECONDS < note["at"] <= self.now
            and note["user_id"] in state["members"] and isinstance(note.get("ciphertext"), str)
        ]

    def _read_notes(self, scope: str, state: dict[str, Any]) -> list[PartyCircleNote]:
        """Called only after validating the viewer and the entire audience."""
        notes = self._notes(state)
        if not notes:
            return []
        cipher = self._cipher(scope)
        result = []
        for note in notes:
            try:
                body = json.loads(cipher.decrypt(note["ciphertext"]))
            except (InvalidToken, ValueError):
                # A damaged note or key rotation never exposes the token or blocks the room.
                continue
            if (
                isinstance(body, list) and len(body) == 4
                and body[:3] == [note["id"], note["user_id"], note["at"]]
                and isinstance(body[3], str) and 0 < len(body[3]) <= 160
            ):
                result.append(PartyCircleNote(id=note["id"], user_id=note["user_id"], text=body[3]))
        return result

    def view(self, user_id: str) -> PartyCircleView:
        entry = self.entries.get(user_id)
        if not entry:
            return PartyCircleView()
        if not entry.circle_id:
            return PartyCircleView(offer=self._incoming(user_id))
        state = self._group(user_id)
        if not state:
            return PartyCircleView()
        host = state["members"][0]
        offer = self._offer(state) if user_id == host else None
        return PartyCircleView(
            id=entry.circle_id, host_id=host, member_ids=state["members"],
            open=bool(state.get("open")),
            pending_id=offer["to"] if offer else None, offer=self._incoming(user_id),
            notes=self._read_notes(entry.circle_id, state),
        )

    def groups(self, visible: set[str]) -> list[PartyCircleGroup]:
        """Every conversation this guest can see on the floor: who is in it and whether it is open.

        A circle with someone hidden from the guest is left out whole, never shown with a hole.
        Its identity stays inside it: outsiders know a circle only by the person hosting it.
        """
        found = []
        for uid, entry in self.entries.items():
            if not hosting(entry) or not (state := self._group(uid)):
                continue
            members = state["members"]
            if len(members) > 1 and visible.issuperset(members):
                found.append(PartyCircleGroup(
                    host_id=uid, member_ids=members, open=bool(state.get("open")),
                ))
        return found

    def scope(self, user_id: str) -> str | None:
        """The private relay this guest may talk in. None is the open floor."""
        state = self._group(user_id)
        return self.entries[user_id].circle_id if state and not state.get("open") else None

    def repair(self) -> set[str]:
        """Under an exclusive lock, mend what someone's going has broken and drop expired details.

        A phone that locks must not end the talk for everybody else. Those left get a new circle
        of the same kind. People who may no longer be together, or a damaged record, end it.
        """
        broken: dict[str, dict[str, PartyPresence]] = {}
        for uid in self.entries:
            if self.broken(uid):
                row = self.entries[uid]
                broken.setdefault(row.circle_id or "", {})[uid] = row
        for circle, rows in broken.items():
            left, is_open = remaining(rows) if circle else ([], False)
            for row in rows.values():
                row.circle_id = row.circle_state = None
            if len(left) > 1 and self._compatible(left):
                seat(rows, left, is_open=is_open)
        for row in self.entries.values():
            if state := hosting(row):
                next_state = {**state, "offer": self._offer(state), "notes": self._notes(state)}
                if state != next_state:
                    row.circle_state = next_state
        return {uid for rows in broken.values() for uid in rows}

    def broken(self, user_id: str) -> bool:
        """Whether this guest's circle has lost someone since it was last put right."""
        row = self.entries.get(user_id)
        return bool(row and (row.circle_id or row.circle_state) and not self._group(user_id))

    def _rotate(self, previous: list[str], members: list[str], *, is_open: bool = False) -> set[str]:
        """A change in audience always gets a fresh media scope and empty history."""
        affected = set(previous).union(members)
        for uid in affected:
            self.entries[uid].circle_id = self.entries[uid].circle_state = None
        if members:
            seat(self.entries, members, is_open=is_open)
        return affected

    def depart(self, user_id: str) -> set[str]:
        """Leaving never ends the others' conversation. The longest-standing guest hosts next."""
        changed = self.repair()
        state = self._group(user_id)
        if not state:
            return changed
        members = state["members"]
        left = [uid for uid in members if uid != user_id]
        return changed | self._rotate(
            members, left if len(left) > 1 else [], is_open=bool(state.get("open")),
        )

    def _join(self, user_id: str, host_id: str) -> set[str]:
        """Walk up to an open circle. Everyone in it chose to be open to the room."""
        state = self._group(host_id) if host_id in self.entries else None
        if (
            not state or state["members"][0] != host_id or not state.get("open")
            or len(state["members"]) < 2 or len(state["members"]) >= CIRCLE_MEMBERS
            or not self._compatible([*state["members"], user_id])
        ):
            raise HTTPException(409, NOT_OPEN)
        return self._rotate(state["members"], [*state["members"], user_id], is_open=True)

    def _split(self, user_id: str, target: str) -> set[str]:
        """Step out of a crowded circle and ask one person from it along. They still choose."""
        state = self._group(user_id)
        if (
            not state or target == user_id or target not in state["members"]
            or self._incoming(target)
        ):
            raise HTTPException(409, UNAVAILABLE)
        changed = self.depart(user_id) | self._rotate([], [user_id])
        self.entries[user_id].circle_state = {
            **(self.entries[user_id].circle_state or {}),
            "offer": {
                "id": str(uuid4()), "to": target, "until": self.now + OFFER_SECONDS,
                "from": self.entries[target].circle_id,
            },
        }
        return changed

    def change(self, user_id: str, data: PartyCircleAction) -> set[str]:
        actor = self.entries.get(user_id)
        if not actor:
            raise HTTPException(404, "Return to the party first.")
        revoked = self.repair()
        expected = str(data.circle_id) if data.circle_id else None
        # An offer has its own single-use identity, whichever circle you hold it in.
        if data.action not in ("accept", "decline") and actor.circle_id != expected:
            raise HTTPException(409, STALE)
        state = self._group(user_id)
        if data.action in ("accept", "decline"):
            incoming = self._incoming(user_id)
            if not incoming or str(data.offer_id) != incoming.id:
                raise HTTPException(409, UNAVAILABLE)
            host = self.entries[incoming.host_id]
            if data.action == "decline":
                host.circle_state = {**(host.circle_state or {}), "offer": None}
                return revoked
            members = incoming.member_ids
            was_open = bool((host.circle_state or {}).get("open"))
            return revoked | self.depart(user_id) | self._rotate(
                members, [*members, user_id], is_open=was_open,
            )

        if data.action == "join":
            if state:
                raise HTTPException(409, STALE)
            return revoked | self._join(user_id, str(data.target_id))

        if data.action == "invite":
            if state and state["members"][0] != user_id:
                raise HTTPException(403, "Only the circle host can invite someone.")
            target = str(data.target_id)
            members = state["members"] if state else [user_id]
            if (
                target not in self.entries or target in members
                or len(members) >= CIRCLE_MEMBERS or self.entries[target].circle_id
                or (state and self._offer(state)) or self._incoming(target)
                or self._incoming(user_id) or not self._compatible([*members, target])
            ):
                raise HTTPException(409, UNAVAILABLE)
            if not state:
                revoked |= self._rotate([], members)
            actor.circle_state = {
                **(actor.circle_state or {}),
                "offer": {"id": str(uuid4()), "to": target, "until": self.now + OFFER_SECONDS},
            }
            return revoked

        if not state:
            raise HTTPException(409, STALE)
        members = state["members"]
        host_id = members[0]
        if data.action == "leave":
            return revoked | self.depart(user_id)
        if data.action == "split":
            return revoked | self._split(user_id, str(data.target_id))
        if data.action in ("open", "close"):
            if user_id != host_id:
                raise HTTPException(403, "Only the circle host can change who may join.")
            if bool(state.get("open")) == (data.action == "open"):
                return revoked
            # Who can hear this changes, so it is a new audience with nothing carried over.
            return revoked | self._rotate(members, members, is_open=data.action == "open")
        if data.action == "cancel":
            if user_id != host_id:
                raise HTTPException(403, "Only the circle host can cancel an invitation.")
            offer = self._offer(state)
            if not offer or (data.target_id and str(data.target_id) != offer["to"]):
                raise HTTPException(409, UNAVAILABLE)
            actor.circle_state = {**state, "offer": None}
            return revoked
        if data.action != "send" or not data.text or not data.text.strip():
            raise HTTPException(422, "Enter a message.")
        if len(members) < 2:
            raise HTTPException(409, "Wait for someone to join your circle.")
        assert actor.circle_id
        note_id = str(uuid4())
        # Authenticate the clear routing fields inside the encrypted payload too.
        body = json.dumps([note_id, user_id, self.now, data.text.strip()]).encode()
        note = {
            "id": note_id, "user_id": user_id, "at": self.now,
            "ciphertext": self._cipher(actor.circle_id).encrypt(body).decode("ascii"),
        }
        self.entries[host_id].circle_state = {
            **state, "notes": [*self._notes(state), note][-MAX_NOTES:],
        }
        return revoked
