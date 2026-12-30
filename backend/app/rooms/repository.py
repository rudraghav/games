from __future__ import annotations

import hashlib
import time
from typing import Any, Literal, TypeVar
from uuid import uuid4

from sqlalchemy import Select, SQLColumnExpression, and_, delete, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, aliased, load_only

from app.models import (
    Friendship,
    LoungeBan,
    LoungeBlock,
    Match,
    Member,
    Message,
    PartyPresence,
    Profile,
    ProfilePhoto,
    RateBucket,
    Receipt,
    Room,
    RoomInvite,
    TarotReading,
)
from app.rooms.circles import hosting, remaining, seat
from app.rooms.party_runs import SEEN_SECONDS, PartyRuns
from app.rooms.party_types import APPROVED, PartyZone, VoiceRemoval

CHANCE_GAME_IDS = ("roulette", "slots")
# The space a guest is standing in, whichever door they went through.
_space = func.coalesce(PartyPresence.annex, Room.party_zone)
_Query = TypeVar("_Query", bound="Select[Any]")


class Repository:
    def __init__(self, session: Session):
        self.session = session

    def profile(self, user_id: str) -> Profile | None:
        return self.session.get(Profile, user_id)

    def lock_quick_play(self, room_id: str) -> None:
        """Serialize one launch intent, even before its room exists."""
        key = int.from_bytes(hashlib.sha256(room_id.encode()).digest()[:8], signed=True)
        self.session.execute(select(func.pg_advisory_xact_lock(key)))

    def ensure_player(self, user_id: str, default_name: str) -> Profile:
        """Create a first-time player without overwriting a saved profile."""
        self.session.execute(insert(Profile).values(
            id=user_id, name=default_name, avatar=0,
        ).on_conflict_do_nothing(index_elements=[Profile.id]))
        return self.session.scalars(
            select(Profile).where(Profile.id == user_id)
            .execution_options(populate_existing=True)
        ).one()

    def public_action(self, match_id: str, version: int) -> dict | None:
        # The existing match-prefix primary index bounds this lookup to one match.
        response = self.session.scalar(select(Receipt.response).where(
            Receipt.match_id == match_id,
            Receipt.response["committedVersion"].as_integer() == version,
        ).limit(1))
        return response.get("public_action") if isinstance(response, dict) else None

    def public_activity(self, match_id: str) -> list[dict]:
        from app.rooms.public_history import HISTORY_LIMIT

        responses = self.session.scalars(
            select(Receipt.response)
            .where(Receipt.match_id == match_id,
                   Receipt.response["public_move"].is_not(None))
            .order_by(Receipt.response["committedVersion"].as_integer().desc())
            .limit(HISTORY_LIMIT)
        ).all()
        return [response["public_move"] for response in reversed(responses)
                if isinstance(response, dict) and isinstance(response.get("public_move"), dict)]

    def save_profile(self, user_id: str, name: str, avatar: int) -> Profile:
        profile = self.profile(user_id)
        if profile is None:
            profile = Profile(id=user_id, name=name, avatar=avatar)
            self.session.add(profile)
        else:
            profile.name, profile.avatar = name, avatar
        self.session.flush()
        return profile

    def save_photo(self, profile: Profile, image: bytes) -> None:
        """Replace this player's picture. A new id each time, so nobody keeps an old one."""
        self.session.execute(delete(ProfilePhoto).where(ProfilePhoto.user_id == profile.id))
        photo = ProfilePhoto(id=str(uuid4()), user_id=profile.id, image=image)
        self.session.add(photo)
        profile.photo = photo.id
        self.session.flush()

    def delete_photo(self, profile: Profile) -> bool:
        gone = self.session.execute(
            delete(ProfilePhoto).where(ProfilePhoto.user_id == profile.id)
            .returning(ProfilePhoto.id)
        ).scalars().all()
        profile.photo, profile.photo_public = None, False
        self.session.flush()
        return bool(gone)

    def photos(self, ids: list[str], viewer: str) -> list[ProfilePhoto]:
        """Your own, ones made public, your friends', and those of people in a room with you now.
        A room strangers could join does not count. Never between two people when either has
        blocked the other."""
        mine, theirs = aliased(Member), aliased(Member)
        together = (
            select(mine.room_id).join(theirs, theirs.room_id == mine.room_id)
            .join(Room, Room.id == mine.room_id)
            .where(
                Room.listed_at.is_(None), Room.was_listed.is_(False),
                mine.user_id == viewer, mine.active.is_(True),
                theirs.user_id == Profile.id, theirs.active.is_(True),
            ).correlate(Profile).exists()
        )
        friends = (
            select(Friendship.low_id).where(Friendship.accepted_at.is_not(None), or_(
                and_(Friendship.low_id == viewer, Friendship.high_id == Profile.id),
                and_(Friendship.high_id == viewer, Friendship.low_id == Profile.id),
            )).correlate(Profile).exists()
        )
        blocked = (
            select(LoungeBlock.blocker_id).where(or_(
                and_(LoungeBlock.blocker_id == viewer, LoungeBlock.blocked_id == Profile.id),
                and_(LoungeBlock.blocker_id == Profile.id, LoungeBlock.blocked_id == viewer),
            )).correlate(Profile).exists()
        )
        return list(self.session.scalars(
            select(ProfilePhoto).join(Profile, Profile.photo == ProfilePhoto.id)
            .where(
                ProfilePhoto.id.in_(ids), ~blocked,
                or_(Profile.id == viewer, Profile.photo_public.is_(True), together, friends),
            )
        ))

    def room(self, room_id: str, lock: bool = False) -> Room | None:
        stmt = select(Room).where(Room.id == room_id)
        return self.session.scalar(stmt.with_for_update() if lock else stmt)

    def invite(self, value: str, lock: bool = True) -> Room | None:
        """Find a room by its 6-digit code, an older 8-character code, or its invite token."""
        value = value.strip()
        # People read a code aloud or type it in two halves: "482 913", "482-913".
        digits = value.replace(" ", "").replace("-", "")
        if len(digits) == 6 and digits.isascii() and digits.isdigit():
            stmt = select(Room).where(Room.code == digits)
        elif len(value) == 8:
            stmt = select(Room).where(Room.code == value.upper())
        else:
            stmt = select(Room).where(
                Room.invite_hash == hashlib.sha256(value.encode()).hexdigest()
            )
        # Every public entrance, including an unauthenticated link preview,
        # must go through the party's original door.
        stmt = stmt.where(Room.parent_party_id.is_(None))
        return self.session.scalar(stmt.with_for_update() if lock else stmt)

    def claim_code(self, code: str) -> bool:
        """Whether this room code is free, holding it until the transaction ends.

        Two rooms being created at once cannot both take one code. The claim never
        waits: a code another transaction is claiming right now counts as taken, so
        the caller simply draws another and no two claims can block each other.
        """
        digest = hashlib.sha256(("room-code:" + code).encode()).digest()
        key = int.from_bytes(digest[:8], signed=True)
        if not self.session.scalar(select(func.pg_try_advisory_xact_lock(key))):
            return False
        return self.session.scalar(select(Room.id).where(Room.code == code).limit(1)) is None

    def profile_by_username(self, username: str) -> Profile | None:
        return self.session.scalar(select(Profile).where(Profile.username == username))

    def search_players(self, prefix: str, exclude: str, limit: int = 8) -> list[Profile]:
        return list(
            self.session.scalars(
                select(Profile)
                .where(
                    Profile.username.is_not(None),
                    # "_" is a legal username character and a LIKE wildcard.
                    Profile.username.startswith(prefix, autoescape=True),
                    Profile.id != exclude,
                    Profile.id.not_like("bot:%"),
                )
                .order_by(Profile.username != prefix, Profile.username)
                .limit(limit)
            ).all()
        )

    def requested_guests(self, room: Room, now: float) -> list[Profile]:
        """Current, unexpired profiles, visible to the host of this party only."""
        ids = [
            user for user, expiry in room.party_requests.items()
            if expiry > now and not user.startswith(APPROVED)
        ]
        if not ids or not room.party_zone:
            return []
        hidden = self.party_exclusions(room, room.party_zone, room.owner_id, now)
        by_id = {
            row.id: row
            for row in self.session.scalars(select(Profile).where(Profile.id.in_(ids)))
        }
        return [by_id[user] for user in ids if user not in hidden and user in by_id]

    def room_invite(self, room_id: str, user_id: str) -> RoomInvite | None:
        return self.session.get(RoomInvite, (room_id, user_id))

    def room_invites(self, room_id: str) -> list[tuple[RoomInvite, Profile]]:
        return [
            (invite, profile)
            for invite, profile in self.session.execute(
                select(RoomInvite, Profile)
                .join(Profile, Profile.id == RoomInvite.user_id)
                .where(RoomInvite.room_id == room_id)
                .order_by(RoomInvite.created_at, RoomInvite.user_id)
            )
        ]

    def delete_invite(self, room_id: str, user_id: str) -> bool:
        invite = self.room_invite(room_id, user_id)
        if invite is None:
            return False
        self.session.delete(invite)
        self.session.flush()
        return True

    def delete_room_invites(self, room_id: str) -> None:
        self.session.execute(delete(RoomInvite).where(RoomInvite.room_id == room_id))

    def invited_rooms(self, user_id: str) -> list[str]:
        """Rooms holding a pending invitation for this player, in a stable lock order."""
        return list(
            self.session.scalars(
                select(RoomInvite.room_id)
                .where(RoomInvite.user_id == user_id)
                .order_by(RoomInvite.room_id)
            ).all()
        )

    def invitations(
        self, user_id: str, limit: int = 20
    ) -> list[tuple[RoomInvite, Room, Profile, int]]:
        """A player's pending invitations to rooms that are still open, newest first."""
        inviter = aliased(Profile)
        seated = (
            select(func.count())
            .where(
                Member.room_id == Room.id, Member.active.is_(True),
                or_(Room.party_hangout.is_(True), Member.seated.is_(True)),
            )
            .correlate(Room)
            .scalar_subquery()
        )
        return [
            (invite, room, sender, int(count))
            for invite, room, sender, count in self.session.execute(
                select(RoomInvite, Room, inviter, seated)
                .join(Room, Room.id == RoomInvite.room_id)
                .join(inviter, inviter.id == RoomInvite.invited_by)
                .where(RoomInvite.user_id == user_id, Room.status != "closed",
                       Room.parent_party_id.is_(None))
                .order_by(RoomInvite.created_at.desc(), RoomInvite.room_id)
                .limit(limit)
            )
        ]

    def members(self, room_id: str) -> list[tuple[Member, Profile]]:
        rows = self.session.execute(
            select(Member, Profile)
            .join(Profile, Profile.id == Member.user_id)
            .where(Member.room_id == room_id, Member.active.is_(True))
            .order_by(Member.joined_at)
        )
        return [(member, profile) for member, profile in rows]

    def member(self, room_id: str, user_id: str) -> Member | None:
        return self.session.get(Member, (room_id, user_id))

    def table_parent(self, room_id: str) -> str | None:
        # Immutable after creation. Discover the lock order without first
        # locking a child against a concurrent party-wide removal.
        return self.session.scalar(select(Room.parent_party_id).where(Room.id == room_id))

    def party_tables(self, parent_id: str, lock: bool = False) -> list[Room]:
        """Open extra tables only. Acquire the parent lock before locking children."""
        stmt = select(Room).where(
            Room.parent_party_id == parent_id, Room.status != "closed",
        ).order_by(Room.id)
        if lock:
            stmt = stmt.with_for_update().execution_options(populate_existing=True)
        return list(self.session.scalars(stmt))

    def party_table_guests(self, parent_id: str) -> set[str]:
        """People at open extra tables, including those waiting for a seat."""
        return set(self.session.scalars(
            select(Member.user_id)
            .join(Room, Room.id == Member.room_id)
            .where(Room.parent_party_id == parent_id, Room.status != "closed",
                   Member.active.is_(True), Member.is_bot.is_(False))
        ))

    def party_table_counts(
        self, parent_id: str, user_id: str,
    ) -> list[tuple[Room, int, bool, bool]]:
        """One query for the main table and at most three open extra tables.

        Count active seats, including bots. Membership includes waiting guests.
        No match, profile, chat, invitation or spectator data is joined.
        """
        active = and_(Member.room_id == Room.id, Member.active.is_(True))
        seats = select(func.count()).where(
            active, Member.seated.is_(True),
        ).correlate(Room).scalar_subquery()
        # Non-nullable seated distinguishes the waiting viewer (false) from
        # someone with no active membership (a scalar subquery returning null).
        viewer = select(Member.seated).where(
            active, Member.user_id == user_id, Member.is_bot.is_(False),
        ).correlate(Room).scalar_subquery()
        return [
            (room, int(count), seated is not None, bool(seated))
            for room, count, seated in self.session.execute(
                select(Room, seats, viewer)
                .options(load_only(
                    Room.id, Room.parent_party_id, Room.party_slot, Room.game_id, Room.capacity,
                    Room.status, Room.owner_id, raiseload=True,
                ))
                .where(or_(Room.id == parent_id, Room.parent_party_id == parent_id),
                       Room.status != "closed")
                .order_by(Room.party_slot.asc().nulls_first())
            )
        ]

    def party_room(self, room_id: str) -> Room | None:
        # Simultaneous guests may move in parallel. Changes to membership,
        # ownership or party settings take the room's exclusive lock instead.
        return self.session.scalar(
            select(Room)
            # Pulses and parent checks have no use for codes, encrypted
            # invitations or the host's incoming admission requests.
            .options(load_only(
                Room.id, Room.party_zone, Room.owner_id, Room.status, Room.revision,
                Room.game_id, Room.settings, Room.party_hangout, Room.party_record,
                Room.party_record_at, Room.party_record_by, Room.party_doors, Room.created_at,
                Room.house_tables, Room.arcade_runs, Room.party_question,
                Room.was_listed, Room.listed_at, raiseload=True,
            ))
            .where(Room.id == room_id).with_for_update(read=True)
        )

    def party_exclusions(
        self, room: Room, zone: str, viewer: str, now: float
    ) -> set[str]:
        """Current bans and the union of both directions of host and viewer blocks."""
        ids = (room.owner_id, viewer)
        banned = select(LoungeBan.user_id).where(
            or_(
                and_(LoungeBan.scope == "room", LoungeBan.scope_id == room.id),
                and_(LoungeBan.scope == "zone", LoungeBan.scope_id == zone),
            ),
            or_(LoungeBan.expires_at.is_(None), LoungeBan.expires_at > now),
        )
        return set(self.session.scalars(banned.union(
            select(LoungeBlock.blocked_id).where(LoungeBlock.blocker_id.in_(ids)),
            select(LoungeBlock.blocker_id).where(LoungeBlock.blocked_id.in_(ids)),
        )))

    def circle_blocks(self, users: list[str]) -> set[tuple[str, str]]:
        """All directed block edges within this party, including guest pairs."""
        if len(users) < 2:
            return set()
        return {
            (a, b) for a, b in self.session.execute(
                select(LoungeBlock.blocker_id, LoungeBlock.blocked_id)
                .where(LoungeBlock.blocker_id.in_(users), LoungeBlock.blocked_id.in_(users))
            )
        }

    def lock_voice(self, *users: str) -> None:
        # Serialize consent with blocks and zone moderation, even when no
        # voice session exists yet. Acquire every user lock in the same order.
        for user_id in sorted(set(users)):
            key = hashlib.sha256(("party-voice:" + user_id).encode()).digest()[:8]
            self.session.execute(select(func.pg_advisory_xact_lock(
                int.from_bytes(key, signed=True)
            )))

    def party_position(self, room_id: str, user_id: str) -> PartyPresence | None:
        return self.session.get(PartyPresence, (room_id, user_id), with_for_update=True)

    def _evict_voice(self, *criteria: SQLColumnExpression[bool]) -> list[VoiceRemoval]:
        """Clear the lease now; the service contacts the relay after commit."""
        rows = self.session.execute(
            select(PartyPresence, _space)
            .join(Room, Room.id == PartyPresence.room_id)
            .where(PartyPresence.voice_id.is_not(None), *criteria)
            .order_by(PartyPresence.room_id, PartyPresence.user_id)
            .with_for_update(of=PartyPresence)
        )
        removals = []
        for entry, zone in rows:
            if zone and entry.voice_id:
                removals.append(VoiceRemoval(entry.room_id, zone, entry.voice_id, entry.voice_circle))
            entry.voice_id = entry.voice_seen_at = entry.voice_circle = None
        return removals

    def evict_party_voice(
        self, room_id: str, *, expired_by: float | None = None, users: list[str] | None = None,
    ) -> list[VoiceRemoval]:
        criteria = [PartyPresence.room_id == room_id]
        if expired_by is not None:
            criteria.append(PartyPresence.voice_seen_at <= expired_by)
        if users is not None:
            criteria.append(PartyPresence.user_id.in_(users))
        return self._evict_voice(*criteria)

    def _withdraw_access(
        self, scope: SQLColumnExpression[bool], target: str,
        *, blocker: str | None = None, ban: bool = False,
    ) -> list[VoiceRemoval]:
        """A silent member or a later unblock must not resurrect a private audience."""
        users = {target} if blocker is None else {target, blocker}
        relevant = or_(
            PartyPresence.circle_id.is_not(None),
            and_(PartyPresence.voice_id.is_not(None), PartyPresence.user_id.in_(users)),
        )
        if ban:
            relevant = or_(relevant, Room.owner_id == target)
        rows = self.session.execute(
            select(PartyPresence, Room.owner_id, _space)
            .join(Room, Room.id == PartyPresence.room_id)
            .where(scope, relevant)
            .order_by(PartyPresence.room_id, PartyPresence.user_id)
            .with_for_update(of=PartyPresence)
            .execution_options(populate_existing=True)
        ).all()

        # A block involving the host excludes the other person from the whole
        # party. Two guests' block only breaks conversations they share.
        audiences: dict[tuple[str, str], set[str]] = {}
        circles: dict[tuple[str, str], dict[str, PartyPresence]] = {}
        for entry, _, _ in rows:
            if entry.circle_id:
                # Also cover stale rosters where the leader or a guest has
                # already timed out and their row was swept by another tab.
                key = (entry.room_id, entry.circle_id)
                circles.setdefault(key, {})[entry.user_id] = entry
                group = audiences.setdefault(key, set())
                group.add(entry.user_id)
                if state := hosting(entry):
                    group.update(state["members"])

        ended: dict[tuple[str, str], bool] = {}
        for entry, owner, _ in rows:
            if not entry.circle_id:
                continue
            key = (entry.room_id, entry.circle_id)
            members = audiences[key]
            required = users - {owner} if blocker is not None else users
            whole_party = ban and target == owner
            if whole_party or required <= members:
                # One person going home leaves the others talking. A block ends the talk.
                ended[key] = blocker is None and not whole_party
            elif (state := hosting(entry)) and (offer := state.get("offer")):
                if required <= members | {offer["to"]}:
                    entry.circle_state = {**state, "offer": None}

        removals = []
        for entry, owner, zone in rows:
            # On the open floor, where an open circle talks too, only disconnect the
            # blocking guest, or the other guest if the party owner initiated the block.
            withdraw = target if blocker is None or blocker == owner else blocker
            if entry.voice_circle and entry.circle_id:
                cut = (entry.room_id, entry.circle_id) in ended
            else:
                cut = entry.user_id == withdraw or (ban and target == owner)
            if not cut:
                continue
            if zone and entry.voice_id:
                removals.append(VoiceRemoval(entry.room_id, zone, entry.voice_id, entry.voice_circle))
            entry.voice_id = entry.voice_seen_at = entry.voice_circle = None
        for key, goes_on in ended.items():
            group_rows = circles[key]
            left, is_open = remaining(group_rows) if goes_on else ([], False)
            for entry in group_rows.values():
                entry.circle_id = entry.circle_state = None
            left = [uid for uid in left if uid != target]
            if len(left) > 1:
                seat(group_rows, left, is_open=is_open)
        return removals

    def evict_zone_voice(
        self, zone: str, target: str, *, ban: bool,
    ) -> list[VoiceRemoval]:
        rooms = select(Member.room_id).where(Member.user_id == target, Member.active.is_(True))
        affected: SQLColumnExpression[bool] = PartyPresence.room_id.in_(rooms)
        if ban:
            affected = or_(affected, Room.owner_id == target)
        return self._withdraw_access(and_(_space == zone, affected), target, ban=ban)

    def evict_blocked_voice(self, blocker: str, blocked: str) -> list[VoiceRemoval]:
        shared = (
            select(Member.room_id)
            .where(Member.user_id.in_((blocker, blocked)), Member.active.is_(True))
            .group_by(Member.room_id).having(func.count() == 2)
        )
        return self._withdraw_access(PartyPresence.room_id.in_(shared), blocked, blocker=blocker)

    def rooms_with_runs(self, *users: str) -> list[str]:
        """Parties where any of these people may be in a run. The caller locks them in this order."""
        return [room_id for room_id, runs in self.session.execute(
            select(Room.id, Room.arcade_runs).where(
                Room.party_zone.is_not(None),
                Room.id.in_(select(Member.room_id).where(
                    Member.user_id.in_(users), Member.active.is_(True),
                )),
            ).order_by(Room.id)
        ) if any(seat["user"] in users for run in runs for seat in run["seats"])]

    def run_people(self, room_id: str, cutoff: float) -> dict[str, str]:
        """Names of the guests seen lately, including one whose phone has just locked."""
        return {user_id: name for user_id, name in self.session.execute(
            select(Profile.id, Profile.name).join(Member, Member.user_id == Profile.id)
            .where(
                Member.room_id == room_id, Member.active.is_(True), Member.is_bot.is_(False),
                Member.seen_at > cutoff,
            )
        )}

    def settle_runs(self, room: Room, now: float, entering: str | None = None) -> PartyRuns:
        """The runs as they stand now. Everyone in one is here, allowed in and nobody's block."""
        present = set(self.run_people(room.id, now - SEEN_SECONDS))
        if room.party_zone:
            barred = self.party_exclusions(room, room.party_zone, room.owner_id, now)
            present = set() if room.owner_id in barred else present - barred
        players = {seat["user"] for run in room.arcade_runs for seat in run["seats"]}
        blocks = self.circle_blocks(sorted(players | ({entering} if entering else set())))
        return PartyRuns(room.id, room.arcade_runs, present, blocks)

    def clear_party(
        self, room: Room, user_id: str | None = None, *, spaces: set[PartyZone] | None = None,
    ) -> list[VoiceRemoval]:
        stmt = delete(PartyPresence).where(PartyPresence.room_id == room.id)
        removals = []
        if spaces is not None:
            stmt = stmt.where(PartyPresence.annex.in_(spaces))
        elif room.arcade_runs:
            players = {seat["user"] for run in room.arcade_runs for seat in run["seats"]}
            runs = PartyRuns(room.id, room.arcade_runs, players, set())
            if user_id is None:
                runs.clear()
            else:
                runs.leave(user_id)
            room.arcade_runs = runs.runs
            removals.extend(runs.revoked)
        if user_id is not None:
            removals.extend(self._withdraw_access(PartyPresence.room_id == room.id, user_id))
            self.session.flush()
            stmt = stmt.where(PartyPresence.user_id == user_id)
        rows = self.session.execute(stmt.returning(
            PartyPresence.voice_id, PartyPresence.voice_circle, PartyPresence.annex,
        ))
        removals.extend(
            VoiceRemoval(room.id, annex or room.party_zone, vid, scope)
            for vid, scope, annex in rows if vid and room.party_zone
        )
        if user_id is None and spaces is None:
            # The next party in this room starts with new questions and nobody's answers.
            room.party_question = {}
            self.forget_party_answers(room.id)
        return removals

    def forget_party_answers(self, room_id: str) -> None:
        self.session.execute(
            update(Member).where(Member.room_id == room_id).values(party_answers={})
            .execution_options(synchronize_session="fetch")
        )

    def party_guests_so_far(self, room_id: str) -> list[str]:
        """Everyone who has been a guest here, including those who have gone home."""
        return list(self.session.scalars(
            select(Member.user_id).where(Member.room_id == room_id, Member.is_bot.is_(False))
        ))

    def party_results(self, room_id: str) -> list[dict[str, Any]]:
        """Finished games at this party's tables, results only."""
        tables = select(Room.id).where(or_(Room.id == room_id, Room.parent_party_id == room_id))
        return [
            result for result in self.session.scalars(
                select(Match.result).where(Match.room_id.in_(tables), Match.result.is_not(None))
            ) if isinstance(result, dict)
        ]

    def record_party_position(
        self, entry: PartyPresence, cutoff: float, *, voice_id: str | None, voice_cutoff: float,
    ) -> Literal["motion", "interaction"] | None:
        """Classify only visible changes the server accepted for the stored pose."""
        # Read the previous pose in the existing sweep round trip. The two sets
        # are disjoint. An expired visitor counts as a new arrival.
        sweep = delete(PartyPresence).where(
            PartyPresence.room_id == entry.room_id, PartyPresence.seen_at <= cutoff,
        )
        prior = select(
            PartyPresence.x, PartyPresence.z, PartyPresence.held, PartyPresence.dance,
        ).where(
            PartyPresence.room_id == entry.room_id, PartyPresence.user_id == entry.user_id,
            PartyPresence.seen_at > cutoff,
        ).with_for_update()
        if self.session.get_bind().dialect.name == "postgresql":
            prior = prior.add_cte(sweep.cte())
        else:
            # SQLite's in-memory test fixture cannot embed DELETE in a CTE.
            self.session.execute(sweep)
        previous = self.session.execute(prior).one_or_none()
        stmt = insert(PartyPresence).values(
            room_id=entry.room_id, user_id=entry.user_id, annex=entry.annex, x=entry.x, z=entry.z,
            held=entry.held, dance=entry.dance, seen_at=entry.seen_at,
            cue=entry.cue, cue_id=entry.cue_id, cue_at=entry.cue_at, cue_to=entry.cue_to,
        )
        changes = {"x": stmt.excluded.x, "z": stmt.excluded.z, "held": stmt.excluded.held,
                   "dance": stmt.excluded.dance, "seen_at": stmt.excluded.seen_at}
        # Ordinary position updates do not cancel a wave that another guest hasn't seen yet.
        if entry.cue is not None:
            changes.update(cue=stmt.excluded.cue, cue_id=stmt.excluded.cue_id,
                           cue_at=stmt.excluded.cue_at, cue_to=stmt.excluded.cue_to)
        # Only the tab with the live grant can move this speaker. Check the
        # locked row at write time so late requests cannot shift the audience
        # after another tab takes over. No pulse can *set* an identity here.
        may_move = or_(
            PartyPresence.voice_id.is_(None), PartyPresence.voice_seen_at <= voice_cutoff,
        )
        if voice_id is not None:
            may_move = or_(may_move, PartyPresence.voice_id == voice_id)
        # A request that waited on another tab must not rewind its newer pose.
        written = self.session.scalar(stmt.on_conflict_do_update(
            index_elements=[PartyPresence.room_id, PartyPresence.user_id],
            # Only walking through a door changes the room. An old tab cannot drag you back.
            set_=changes, where=and_(
                may_move, PartyPresence.seen_at <= stmt.excluded.seen_at,
                PartyPresence.annex.is_not_distinct_from(stmt.excluded.annex),
            ),
        ).returning(PartyPresence.user_id))
        if written is None:
            return None
        if previous is None or entry.cue is not None or (
            previous.held != entry.held or previous.dance != entry.dance
        ):
            return "interaction"
        return "motion" if previous.x != entry.x or previous.z != entry.z else None

    def notify_party_change(
        self, room_id: str, zone: str, sender: str, recipients: list[str],
    ) -> None:
        if self.session.get_bind().dialect.name == "postgresql":
            self.session.execute(select(func.games.notify_party_change(
                room_id, zone, sender, recipients,
            )))

    def party_people(
        self, room_id: str, cutoff: float
    ) -> list[tuple[Member, Profile, PartyPresence]]:
        rows = self.session.execute(
            select(Member, Profile, PartyPresence)
            .options(
                load_only(
                    Member.room_id, Member.user_id, Member.is_bot, Member.adult_confirmed_at,
                    Member.seen_at, Member.party_answers, raiseload=True,
                ),
                load_only(
                    Profile.id, Profile.name, Profile.avatar, Profile.cosmetics, Profile.photo,
                    Profile.photo_public, raiseload=True,
                ),
            )
            .join_from(Member, Profile, Profile.id == Member.user_id)
            .join_from(Member, PartyPresence)
            .where(
                Member.room_id == room_id, Member.active.is_(True), Member.is_bot.is_(False),
                PartyPresence.seen_at > cutoff,
            )
            .order_by(Member.joined_at, Member.user_id)
            .execution_options(populate_existing=True)
        )
        return [(member, profile, entry) for member, profile, entry in rows]

    def match(self, match_id: str | None) -> Match | None:
        return self.session.get(Match, match_id) if match_id else None

    def receipt(self, match_id: str, action_id: str) -> Receipt | None:
        return self.session.get(Receipt, (match_id, action_id))

    def reading(self, match_id: str) -> TarotReading | None:
        return self.session.get(TarotReading, match_id)

    def messages(self, room_id: str) -> list[Message]:
        # Cheers from the rail are not chat: they live in the same table but never
        # push a message out of the hundred a room shows.
        return list(
            reversed(
                self.session.scalars(
                    select(Message)
                    .where(Message.room_id == room_id, Message.kind != "cheer")
                    .order_by(Message.created_at.desc())
                    .limit(100)
                ).all()
            )
        )

    def cheers(self, room_id: str, viewer: str, since: float, limit: int) -> list[Message]:
        """Recent cheers from the rail, oldest first, without any from someone the
        viewer blocked or who blocked the viewer."""
        partners = select(LoungeBlock.blocked_id).where(LoungeBlock.blocker_id == viewer).union(
            select(LoungeBlock.blocker_id).where(LoungeBlock.blocked_id == viewer)
        )
        return list(
            reversed(
                self.session.scalars(
                    select(Message)
                    .where(
                        Message.room_id == room_id,
                        Message.kind == "cheer",
                        Message.created_at >= since,
                        Message.user_id.not_in(partners),
                    )
                    .order_by(Message.created_at.desc())
                    .limit(limit)
                ).all()
            )
        )

    def recent_rooms(self, user_id: str) -> list[tuple[Room, int]]:
        counts = (
            select(Member.room_id, func.count().label("n"))
            .where(Member.active.is_(True))
            .group_by(Member.room_id)
            .subquery()
        )
        return list(
            self.session.execute(
                select(Room, counts.c.n)
                .join(Member, Member.room_id == Room.id)
                .join(counts, counts.c.room_id == Room.id)
                # Only the original room has an independent entry point.
                .where(Member.user_id == user_id, Member.active.is_(True),
                       Room.parent_party_id.is_(None))
                .order_by(Room.created_at.desc())
                .limit(12)
            ).tuples()
        )

    @staticmethod
    def _played(stmt: _Query, user_id: str) -> _Query:
        """Narrow a match query to this player's saved results."""
        # A saved solo match can outlive its room membership.
        return stmt.outerjoin(
            Member, and_(Member.room_id == Match.room_id, Member.user_id == user_id)
        ).where(
            or_(
                Member.user_id == user_id,
                and_(
                    Match.participants[0].as_string() == user_id,
                    or_(
                        Match.game_id == "tarot",
                        and_(Match.game_id.in_(CHANCE_GAME_IDS),
                             func.json_array_length(Match.participants) == 1,
                             Match.state["phase"].as_string() == "finished"),
                    ),
                ),
            ),
            Match.result.is_not(None),
        )

    def history(self, user_id: str) -> list[Match]:
        return list(
            self.session.scalars(
                self._played(select(Match), user_id)
                .order_by(Match.created_at.desc())
                .limit(100)
            ).all()
        )

    def played(self, user_id: str) -> list[tuple[str, float, dict[str, Any], list[str]]]:
        """Every saved result this player could count, without the game state:
        game, created time, result and participants. The caller keeps the matches
        the player took part in and drops abandoned ones."""
        return [
            (game_id, created_at, result, participants)
            for game_id, created_at, result, participants in self.session.execute(
                self._played(
                    select(Match.game_id, Match.created_at, Match.result, Match.participants),
                    user_id,
                ).order_by(Match.created_at)
            )
            if isinstance(result, dict) and isinstance(participants, list)
        ]

    def lock_profile(self, user_id: str) -> Profile | None:
        """A player's profile, held for this transaction so two changes to what
        they redeemed or wear cannot overwrite each other. Joining a room is not
        blocked: the lock leaves the key free for new memberships."""
        return self.session.scalar(
            select(Profile).where(Profile.id == user_id)
            .with_for_update(key_share=True)
            .execution_options(populate_existing=True)
        )

    def lock_open_rooms(self, user_id: str) -> list[Room]:
        """Open rooms this player is an active member of, locked in a stable order."""
        return list(
            self.session.scalars(
                select(Room)
                .join(Member, Member.room_id == Room.id)
                .where(Member.user_id == user_id, Member.active.is_(True),
                       Room.status != "closed")
                # A party operation locks its parent before its extra tables.
                .order_by(Room.parent_party_id.is_not(None), Room.id)
                .with_for_update(of=Room)
            ).all()
        )

    # Bans from a room or a lounge zone (`lounge_bans`); NULL `expires_at` lasts until lifted.
    def active_ban(self, scope: str, scope_id: str, user_id: str, now: float) -> LoungeBan | None:
        return self.session.scalar(
            select(LoungeBan).where(
                LoungeBan.scope == scope, LoungeBan.scope_id == scope_id,
                LoungeBan.user_id == user_id,
                or_(LoungeBan.expires_at.is_(None), LoungeBan.expires_at > now),
            )
        )

    def ban(self, scope: str, scope_id: str, user_id: str) -> LoungeBan | None:
        return self.session.scalar(
            select(LoungeBan).where(
                LoungeBan.scope == scope, LoungeBan.scope_id == scope_id,
                LoungeBan.user_id == user_id,
            )
        )

    def room_bans(self, room_id: str) -> list[tuple[LoungeBan, Profile]]:
        """Everyone banned from this room, oldest ban first, with their profile."""
        return [
            (ban, profile)
            for ban, profile in self.session.execute(
                select(LoungeBan, Profile)
                .join(Profile, Profile.id == LoungeBan.user_id)
                .where(LoungeBan.scope == "room", LoungeBan.scope_id == room_id)
                .order_by(LoungeBan.created_at, LoungeBan.user_id)
            )
        ]

    def lift_ban(self, scope: str, scope_id: str, user_id: str) -> bool:
        removed = self.session.execute(
            delete(LoungeBan)
            .where(LoungeBan.scope == scope, LoungeBan.scope_id == scope_id,
                   LoungeBan.user_id == user_id)
            .returning(LoungeBan.id)
        ).first()
        return removed is not None

    def rate(self, key: str, seconds: int) -> int:
        window = int(time.time()) // seconds
        key = hashlib.sha256(key.encode()).hexdigest()
        stmt = insert(RateBucket).values(key=key, window=window, count=1)
        returning = stmt.on_conflict_do_update(
            index_elements=[RateBucket.key, RateBucket.window], set_={"count": RateBucket.count + 1}
        ).returning(RateBucket.count)
        return self.session.execute(returning).scalar_one()

    def rate_count(self, key: str, seconds: int) -> int:
        """The current window's count, without spending any of it."""
        window = int(time.time()) // seconds
        key = hashlib.sha256(key.encode()).hexdigest()
        return self.session.scalar(
            select(RateBucket.count).where(RateBucket.key == key, RateBucket.window == window)
        ) or 0

    def add(self, value: object) -> None:
        self.session.add(value)

    def flush(self) -> None:
        self.session.flush()
