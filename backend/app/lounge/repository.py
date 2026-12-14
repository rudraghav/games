from __future__ import annotations

import hashlib
import json
from datetime import date

from sqlalchemy import delete, func, or_, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import aliased

from app.lounge.zones import Zone
from app.models import (
    LoungeBan,
    LoungeBlock,
    LoungeGuestbookEntry,
    LoungeMessage,
    LoungeReport,
    LoungeTicket,
    LoungeVisit,
    Member,
    Message,
    Profile,
    Room,
)
from app.rooms.repository import Repository

# A listed room with no human seen for this long gives up its lounge table.
QUIET_SECONDS = 600


class LoungeRepository(Repository):
    """Lounge SQL. Profiles, rooms, members and rate buckets come from the room repository."""

    def _lock(self, name: str) -> None:
        key = int.from_bytes(hashlib.sha256(name.encode()).digest()[:8], signed=True)
        self.session.execute(select(func.pg_advisory_xact_lock(key)))

    def lock_zone(self, zone: str) -> None:
        """Serialize instance assignment within one zone until the transaction ends."""
        self._lock("lounge-zone:" + zone)

    def lock_ticket(self, user_id: str) -> None:
        """Two zones may be entered at once from two tabs, even before a first ticket."""
        self._lock("lounge-ticket:" + user_id)

    # Tickets
    def ticket(self, user_id: str) -> LoungeTicket | None:
        return self.session.get(LoungeTicket, user_id)

    def drop_expired(self, zone: str, now: float) -> None:
        self.session.execute(
            delete(LoungeTicket).where(LoungeTicket.zone == zone, LoungeTicket.expires_at <= now)
        )

    def instance_counts(self, zone: str, now: float, exclude: str) -> dict[int, int]:
        """Live tickets per instance of a zone, not counting `exclude`."""
        return {
            instance: int(count)
            for instance, count in self.session.execute(
                select(LoungeTicket.instance, func.count())
                .where(LoungeTicket.zone == zone, LoungeTicket.expires_at > now,
                       LoungeTicket.user_id != exclude)
                .group_by(LoungeTicket.instance)
            )
        }

    def zone_counts(self, now: float) -> dict[str, int]:
        return {
            zone: int(count)
            for zone, count in self.session.execute(
                select(LoungeTicket.zone, func.count())
                .where(LoungeTicket.expires_at > now)
                .group_by(LoungeTicket.zone)
            )
        }

    def save_ticket(self, ticket: LoungeTicket) -> None:
        self.session.merge(ticket)
        self.session.flush()

    def delete_tickets(self, user_id: str, zone: str | None = None) -> list[str]:
        """Delete this person's ticket (in one zone, if given); the topics it opened."""
        stmt = delete(LoungeTicket).where(LoungeTicket.user_id == user_id)
        if zone is not None:
            stmt = stmt.where(LoungeTicket.zone == zone)
        return list(self.session.scalars(stmt.returning(LoungeTicket.topic)).all())

    def notify(self, channel: str, kind: str, user_id: str) -> None:
        """Broadcast `{userId}` on a zone instance; a no-op without Realtime."""
        self.session.execute(
            text("SELECT games.notify_lounge(:channel, :kind, :member)"),
            {"channel": channel, "kind": kind, "member": user_id},
        )

    def instance_people(self, channel: str, now: float) -> list[Profile]:
        """Everyone holding a live ticket for exactly this zone instance."""
        return list(self.session.scalars(
            select(Profile)
            .join(LoungeTicket, LoungeTicket.user_id == Profile.id)
            .where(LoungeTicket.topic == channel, LoungeTicket.expires_at > now)
            .order_by(LoungeTicket.created_at, Profile.id)
        ).all())

    def realtime(self) -> bool:
        """Whether this database can broadcast (Supabase); plain Postgres cannot."""
        return bool(self.session.scalar(
            text("SELECT to_regprocedure('realtime.send(jsonb,text,text,boolean)') IS NOT NULL")
        ))

    def broadcast(self, topics: list[str], event: str, payload: dict) -> None:
        """Send one private broadcast to each topic, in one statement. Needs Realtime."""
        if not topics:
            return
        self.session.execute(
            text(
                "SELECT realtime.send(CAST(:payload AS jsonb), :event, channel, true) "
                "FROM unnest(CAST(:topics AS text[])) AS channel"
            ),
            {"payload": json.dumps(payload), "event": event, "topics": topics},
        )

    # Chat bubbles kept for report context
    def save_message(self, message: LoungeMessage, keep: int, oldest: float) -> None:
        """Store a bubble, then drop all but the newest `keep` on its topic and any older
        than `oldest` anywhere."""
        self.session.add(message)
        self.session.flush()
        newest = (
            select(LoungeMessage.id)
            .where(LoungeMessage.topic == message.topic)
            .order_by(LoungeMessage.sent_at.desc(), LoungeMessage.id.desc())
            .limit(keep)
        )
        self.session.execute(
            delete(LoungeMessage).where(
                LoungeMessage.topic == message.topic, LoungeMessage.id.not_in(newest)
            )
        )
        self.session.execute(delete(LoungeMessage).where(LoungeMessage.sent_at < oldest))

    def last_message(self, topic: str, user_id: str) -> LoungeMessage | None:
        return self.session.scalar(
            select(LoungeMessage)
            .where(LoungeMessage.topic == topic, LoungeMessage.user_id == user_id)
            .order_by(LoungeMessage.sent_at.desc())
            .limit(1)
        )

    def recent_messages(self, topic: str, since: float, limit: int) -> list[LoungeMessage]:
        """The newest bubbles on a topic since `since`, oldest first."""
        return list(reversed(self.session.scalars(
            select(LoungeMessage)
            .where(LoungeMessage.topic == topic, LoungeMessage.sent_at >= since)
            .order_by(LoungeMessage.sent_at.desc(), LoungeMessage.id.desc())
            .limit(limit)
        ).all()))

    # Bans (`active_ban` and `ban` are shared with rooms)
    def banned_from(self, scope: str, user_id: str, now: float) -> dict[str, float | None]:
        """Where a ban holds for this person, with when it ends (None: until lifted)."""
        return dict(
            self.session.execute(
                select(LoungeBan.scope_id, LoungeBan.expires_at).where(
                    LoungeBan.scope == scope, LoungeBan.user_id == user_id,
                    or_(LoungeBan.expires_at.is_(None), LoungeBan.expires_at > now),
                )
            ).all()
        )

    def zone_bans(self, zone: str, now: float) -> list[tuple[LoungeBan, Profile]]:
        """Bans in force for a zone, newest first, with the banned person's profile."""
        return [
            (ban, profile)
            for ban, profile in self.session.execute(
                select(LoungeBan, Profile)
                .join(Profile, Profile.id == LoungeBan.user_id)
                .where(
                    LoungeBan.scope == "zone", LoungeBan.scope_id == zone,
                    or_(LoungeBan.expires_at.is_(None), LoungeBan.expires_at > now),
                )
                .order_by(LoungeBan.created_at.desc(), LoungeBan.user_id)
            )
        ]

    def delete_ban(self, ban: LoungeBan) -> None:
        self.session.delete(ban)
        self.session.flush()

    # Blocks
    def block(self, blocker: str, blocked: str) -> LoungeBlock | None:
        return self.session.get(LoungeBlock, (blocker, blocked))

    def blocks(self, blocker: str) -> list[tuple[LoungeBlock, Profile]]:
        return [
            (block, profile)
            for block, profile in self.session.execute(
                select(LoungeBlock, Profile)
                .join(Profile, Profile.id == LoungeBlock.blocked_id)
                .where(LoungeBlock.blocker_id == blocker)
                .order_by(LoungeBlock.created_at, LoungeBlock.blocked_id)
            )
        ]

    def block_count(self, blocker: str) -> int:
        return int(self.session.scalar(
            select(func.count()).where(LoungeBlock.blocker_id == blocker)
        ) or 0)

    def block_partners(self, user_id: str) -> set[str]:
        """Everyone this person blocked or was blocked by."""
        rows = self.session.execute(
            select(LoungeBlock.blocker_id, LoungeBlock.blocked_id).where(
                or_(LoungeBlock.blocker_id == user_id, LoungeBlock.blocked_id == user_id)
            )
        )
        return {blocked if blocker == user_id else blocker for blocker, blocked in rows}

    def delete_block(self, blocker: str, blocked: str) -> None:
        self.session.execute(
            delete(LoungeBlock).where(
                LoungeBlock.blocker_id == blocker, LoungeBlock.blocked_id == blocked
            )
        )

    # Reports
    def reports(self, limit: int = 100) -> list[tuple[LoungeReport, str | None, str | None]]:
        """The newest reports, each with the reporter's and the target's current names."""
        reporter, target = aliased(Profile), aliased(Profile)
        return [
            (report, reporter_name, target_name)
            for report, reporter_name, target_name in self.session.execute(
                select(LoungeReport, reporter.name, target.name)
                .outerjoin(reporter, reporter.id == LoungeReport.reporter_id)
                .outerjoin(target, target.id == LoungeReport.target_id)
                .order_by(LoungeReport.created_at.desc())
                .limit(limit)
            )
        ]

    def room_texts(self, room_id: str, limit: int) -> list[Message]:
        """The room's last text messages (not reactions), oldest first."""
        return list(reversed(self.session.scalars(
            select(Message)
            .where(Message.room_id == room_id, Message.kind == "message")
            .order_by(Message.created_at.desc())
            .limit(limit)
        ).all()))

    # Rooms
    def listed_tables(
        self, zone: Zone, now: float, limit: int = 100
    ) -> list[tuple[Room, str, int, bool]]:
        """Listed, open rooms of these games: the host's name, seats taken and liveness.

        A room is live while a human member was seen in the last `QUIET_SECONDS` or
        holds a live pass to this zone (a host mingling in the lounge keeps the
        table). A room whose host is banned from this zone is left out with them.
        """
        # Filter before LIMIT so stale listings cannot crowd out the selected zone.
        placements = zone.placements
        marked = Room.lounge_spot.in_([spot for spot in placements if spot is not None])
        in_zone_spot = or_(Room.lounge_spot.is_(None), marked) if None in placements else marked
        host = aliased(Profile)
        seated = (
            select(func.count())
            .where(Member.room_id == Room.id, Member.active.is_(True), Member.seated.is_(True))
            .correlate(Room)
            .scalar_subquery()
        )
        in_zone = (
            select(LoungeTicket.user_id)
            .where(
                LoungeTicket.user_id == Member.user_id, LoungeTicket.zone == zone.id,
                LoungeTicket.expires_at > now,
            )
            .exists()
        )
        live = (
            select(Member.user_id)
            .where(
                Member.room_id == Room.id, Member.active.is_(True), Member.is_bot.is_(False),
                or_(Member.seen_at > now - QUIET_SECONDS, Room.created_at > now - QUIET_SECONDS, in_zone),
            )
            .correlate(Room)
            .exists()
        )
        banned = (
            select(LoungeBan.id)
            .where(
                LoungeBan.scope == "zone", LoungeBan.scope_id == zone.id,
                LoungeBan.user_id == Room.owner_id,
                or_(LoungeBan.expires_at.is_(None), LoungeBan.expires_at > now),
            )
            .correlate(Room)
            .exists()
        )
        return [
            (room, name, int(count), bool(is_live))
            for room, name, count, is_live in self.session.execute(
                select(Room, host.name, seated, live)
                .join(host, host.id == Room.owner_id)
                .where(
                    Room.listed_at.is_not(None), Room.status != "closed",
                    Room.game_id.in_(sorted(zone.games)), in_zone_spot, ~banned,
                )
                .order_by(Room.listed_at.desc(), Room.id)
                .limit(limit)
            )
        ]

    # The guestbook (house-party B8)
    def record_visit(self, zone: str, day: date, user_id: str) -> None:
        """Count someone once for a zone and day; a second entry that day changes nothing."""
        self.session.execute(
            insert(LoungeVisit).values(zone=zone, day=day, user_id=user_id)
            .on_conflict_do_nothing(index_elements=["zone", "day", "user_id"])
        )

    def drop_visits_before(self, day: date) -> None:
        self.session.execute(delete(LoungeVisit).where(LoungeVisit.day < day))

    def visit_counts(self, zone: str, days: list[date]) -> dict[date, int]:
        return {
            day: int(count)
            for day, count in self.session.execute(
                select(LoungeVisit.day, func.count())
                .where(LoungeVisit.zone == zone, LoungeVisit.day.in_(days))
                .group_by(LoungeVisit.day)
            )
        }

    def guestbook(
        self, zone: str, since: date, hidden: set[str], limit: int
    ) -> list[tuple[LoungeGuestbookEntry, Profile]]:
        """The newest lines signed in a zone on `since` or later, leaving out `hidden` people."""
        query = (
            select(LoungeGuestbookEntry, Profile)
            .join(Profile, Profile.id == LoungeGuestbookEntry.user_id)
            .where(LoungeGuestbookEntry.zone == zone, LoungeGuestbookEntry.day >= since)
            .order_by(LoungeGuestbookEntry.signed_at.desc(), LoungeGuestbookEntry.id)
            .limit(limit)
        )
        if hidden:
            query = query.where(LoungeGuestbookEntry.user_id.not_in(sorted(hidden)))
        return [(entry, profile) for entry, profile in self.session.execute(query)]

    def own_entry(self, zone: str, user_id: str, day: date) -> LoungeGuestbookEntry | None:
        return self.session.scalar(
            select(LoungeGuestbookEntry).where(
                LoungeGuestbookEntry.zone == zone, LoungeGuestbookEntry.user_id == user_id,
                LoungeGuestbookEntry.day == day,
            )
        )

    def guestbook_entry(self, entry_id: str) -> LoungeGuestbookEntry | None:
        return self.session.get(LoungeGuestbookEntry, entry_id)

    def sign(self, entry: LoungeGuestbookEntry) -> str:
        """Save a line, replacing the signer's line for the same zone and day; its id."""
        return str(self.session.scalar(
            insert(LoungeGuestbookEntry)
            .values(
                id=entry.id, zone=entry.zone, user_id=entry.user_id, day=entry.day,
                body=entry.body, signed_at=entry.signed_at,
            )
            .on_conflict_do_update(
                constraint="lounge_guestbook_one_a_day",
                set_={"body": entry.body, "signed_at": entry.signed_at},
            )
            .returning(LoungeGuestbookEntry.id)
        ))

    def delete_entry(self, entry: LoungeGuestbookEntry) -> None:
        self.session.execute(
            delete(LoungeGuestbookEntry).where(LoungeGuestbookEntry.id == entry.id)
        )

    def drop_entries_before(self, signed_at: float) -> None:
        self.session.execute(
            delete(LoungeGuestbookEntry).where(LoungeGuestbookEntry.signed_at < signed_at)
        )
