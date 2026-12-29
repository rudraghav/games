"""Authorization and short-lived conversations on one private floor.

The caller supplies a complete fresh, eligible floor. Reading never writes.
Changes run under the party's exclusive lock and return everyone whose voice
lease must be revoked in its *old* scope before committing the transition.
"""

import base64
import hmac
import json
from itertools import combinations
from typing import Any
from uuid import uuid4

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException

from app.models import PartyPresence
from app.rooms.schemas import (
    PartyCircleAction,
    PartyCircleNote,
    PartyCircleOffer,
    PartyCircleView,
)

MAX_MEMBERS = 4
OFFER_SECONDS = 30
NOTE_SECONDS = 60
MAX_NOTES = 8
STALE = "The circle changed. Check who’s here and try again."
UNAVAILABLE = "That invitation is unavailable."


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
        leaders = [uid for uid, row in rows.items() if row.circle_state is not None]
        if len(leaders) != 1:
            return None
        state = rows[leaders[0]].circle_state
        if not state:
            return None
        members = state.get("members")
        if (
            not isinstance(members, list) or not 1 <= len(members) <= MAX_MEMBERS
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
        if (
            target is None or target.circle_id is not None
            or len(state["members"]) >= MAX_MEMBERS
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
            pending_id=offer["to"] if offer else None,
            notes=self._read_notes(entry.circle_id, state),
        )

    def repair(self) -> set[str]:
        """Under an exclusive lock, discard invalid groups and expired details."""
        invalid = {
            uid for uid, row in self.entries.items()
            if (row.circle_id or row.circle_state is not None) and not self._group(uid)
        }
        for uid in invalid:
            self.entries[uid].circle_state = None
            self.entries[uid].circle_id = None
        for row in self.entries.values():
            state = row.circle_state
            if state:
                next_state = {**state, "offer": self._offer(state), "notes": self._notes(state)}
                if state != next_state:
                    row.circle_state = next_state
        return invalid

    def _rotate(self, previous: list[str], members: list[str]) -> set[str]:
        """A change in audience always gets a fresh media scope and empty history."""
        affected = set(previous).union(members)
        new_id = str(uuid4()) if members else None
        for uid in affected:
            self.entries[uid].circle_id = new_id if uid in members else None
            self.entries[uid].circle_state = None
        if members:
            self.entries[members[0]].circle_state = {"members": members, "offer": None, "notes": []}
        return affected

    def depart(self, user_id: str) -> set[str]:
        """Walking through a door is leaving the circle. A host leaving closes it."""
        changed = self.repair()
        state = self._group(user_id)
        if not state:
            return changed
        members = state["members"]
        remaining = [] if members[0] == user_id else [uid for uid in members if uid != user_id]
        return changed | self._rotate(members, remaining)

    def change(self, user_id: str, data: PartyCircleAction) -> set[str]:
        actor = self.entries.get(user_id)
        if not actor:
            raise HTTPException(404, "Return to the party first.")
        revoked = self.repair()
        expected = str(data.circle_id) if data.circle_id else None
        if actor.circle_id != expected:
            raise HTTPException(409, STALE)
        state = self._group(user_id)
        if data.action in ("accept", "decline"):
            incoming = self._incoming(user_id)
            if state or not incoming or str(data.offer_id) != incoming.id:
                raise HTTPException(409, UNAVAILABLE)
            host = self.entries[incoming.host_id]
            if data.action == "decline":
                host.circle_state = {**(host.circle_state or {}), "offer": None}
                return revoked
            members = incoming.member_ids
            return revoked | self._rotate(members, [*members, user_id])

        if data.action == "invite":
            if state and state["members"][0] != user_id:
                raise HTTPException(403, "Only the circle host can invite someone.")
            target = str(data.target_id)
            members = state["members"] if state else [user_id]
            if (
                target not in self.entries or target in members
                or len(members) >= MAX_MEMBERS or self.entries[target].circle_id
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
