from __future__ import annotations

import hashlib

from sqlalchemy import delete, func, or_, select, text
from sqlalchemy.orm import aliased

from app.models import (
    LoungeBan,
    LoungeBlock,
    LoungeReport,
    LoungeTicket,
    Member,
    Message,
    Profile,
    Room,
)
from app.rooms.repository import Repository


class LoungeRepository(Repository):
    """Lounge SQL. Profiles, rooms, members and rate buckets come from the room repository."""

    def lock_zone(self, zone: str) -> None:
        """Serialize instance assignment within one zone until the transaction ends."""
        key = int.from_bytes(hashlib.sha256(("lounge-zone:" + zone).encode()).digest()[:8], signed=True)
        self.session.execute(select(func.pg_advisory_xact_lock(key)))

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

    # Bans (`active_ban` and `ban` are shared with rooms)
    def banned_from(self, scope: str, user_id: str, now: float) -> set[str]:
        return set(
            self.session.scalars(
                select(LoungeBan.scope_id).where(
                    LoungeBan.scope == scope, LoungeBan.user_id == user_id,
                    or_(LoungeBan.expires_at.is_(None), LoungeBan.expires_at > now),
                )
            ).all()
        )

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

    def delete_block(self, blocker: str, blocked: str) -> None:
        self.session.execute(
            delete(LoungeBlock).where(
                LoungeBlock.blocker_id == blocker, LoungeBlock.blocked_id == blocked
            )
        )

    # Reports
    def reports(self, limit: int = 100) -> list[LoungeReport]:
        return list(self.session.scalars(
            select(LoungeReport).order_by(LoungeReport.created_at.desc()).limit(limit)
        ).all())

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
        self, games: frozenset[str], zone: str, now: float, limit: int = 100
    ) -> list[tuple[Room, str, int]]:
        """Listed, open rooms of these games with the host's name and seats taken.

        A room whose host is banned from this zone is left out with them.
        """
        host = aliased(Profile)
        seated = (
            select(func.count())
            .where(Member.room_id == Room.id, Member.active.is_(True), Member.seated.is_(True))
            .correlate(Room)
            .scalar_subquery()
        )
        banned = (
            select(LoungeBan.id)
            .where(
                LoungeBan.scope == "zone", LoungeBan.scope_id == zone,
                LoungeBan.user_id == Room.owner_id,
                or_(LoungeBan.expires_at.is_(None), LoungeBan.expires_at > now),
            )
            .correlate(Room)
            .exists()
        )
        return [
            (room, name, int(count))
            for room, name, count in self.session.execute(
                select(Room, host.name, seated)
                .join(host, host.id == Room.owner_id)
                .where(
                    Room.listed_at.is_not(None), Room.status != "closed",
                    Room.game_id.in_(sorted(games)), ~banned,
                )
                .order_by(Room.listed_at.desc(), Room.id)
                .limit(limit)
            )
        ]

