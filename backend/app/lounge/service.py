"""Lounge workflows. Authorization and transactions live here; SQL in the repository.

Logs carry counts and reasons only: never message text, names or user ids.
"""

from __future__ import annotations

import time
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.auth import Identity
from app.core.event_log import event_logger
from app.core.plain_text import same
from app.games.registry import ENGINES
from app.lounge.access import is_lounge_moderator, lounge_open_to
from app.lounge.repository import LoungeRepository
from app.lounge.schemas import (
    REPORT_MESSAGES,
    BlockedView,
    BlockInput,
    BlockList,
    ListingView,
    LoungeMessageView,
    PeopleList,
    ReportInput,
    ReportList,
    ReportMessage,
    ReportReceipt,
    ReportView,
    SayInput,
    SayView,
    TableList,
    TableView,
    TicketView,
    ZoneBanEntry,
    ZoneBanInput,
    ZoneBanList,
    ZoneBanView,
    ZoneKickView,
    ZoneList,
    ZoneMemberInput,
    ZoneView,
)
from app.lounge.zones import ZONE_CAPACITY, ZONES, Zone, choose_instance, inbox, topic, zone_of
from app.models import (
    LoungeBan,
    LoungeBlock,
    LoungeMessage,
    LoungeReport,
    LoungeTicket,
    Profile,
    Room,
)
from app.rooms.progress import worn_frame
from app.rooms.schemas import ProfileView
from app.rooms.service import spend_rate

# A ticket lasts five minutes; a client renews every two while it stays, so one
# missed renewal is survivable and a ban or kick bites within minutes at worst.
TICKET_SECONDS = 300
RENEW_AFTER_SECONDS = 120
MAX_BLOCKS = 500
# Chat bubbles: at most 8 in 20 seconds, the same words not twice within a minute,
# and the newest 20 per instance kept for an hour as report context.
SAY_LIMIT, SAY_WINDOW = 8, 20
REPEAT_SECONDS = 60
BUFFER_SECONDS = 3600
SAY_EVENT = "say"

CLOSED = "The lounge isn't open to you yet."
BANNED = "You can't enter this zone."
NO_ZONE = "There is no lounge zone with that name."
NO_PROFILE = "Choose a display name before entering the lounge."
EXPIRED = "Your lounge pass has expired. Enter the zone again."
LINK_GOOGLE = "Link a Google account to do that."
NOT_MODERATOR = "Only a lounge moderator can do that."
REMOVED_EVENT = "member_removed"

log = event_logger()


class LoungeService:
    def __init__(self, session: Session):
        self.session = session
        self.repo = LoungeRepository(session)

    def _rate(self, actor: Identity, scope: str, maximum: int = 60, seconds: int = 60) -> None:
        # The same committed per-actor limiter every room write uses (`rate_buckets`).
        spend_rate(self.session, self.repo, actor, scope, maximum, seconds)

    @staticmethod
    def _zone(zone_id: str) -> Zone:
        zone = ZONES.get(zone_id)
        if zone is None:
            raise HTTPException(404, NO_ZONE)
        return zone

    @staticmethod
    def _moderator(actor: Identity) -> None:
        if not is_lounge_moderator(actor):
            raise HTTPException(403, NOT_MODERATOR)

    @staticmethod
    def _refused(zone: str, reason: str, message: str) -> HTTPException:
        log.info("games.lounge.refused zone=%s reason=%s", zone, reason)
        return HTTPException(403, message)

    @staticmethod
    def _ticket_view(ticket: LoungeTicket, profile: Profile) -> TicketView:
        return TicketView(
            zone=ticket.zone, instance=ticket.instance, topic=ticket.topic,
            inbox=inbox(ticket.topic, ticket.user_id),
            expires_at=ticket.expires_at, renew_after=RENEW_AFTER_SECONDS,
            profile=ProfileView(
                id=profile.id, name=profile.name, avatar=profile.avatar,
                frame=worn_frame(profile.cosmetics),
            ),
        )

    def _remove_from_zone(self, user_id: str, zone: str) -> int:
        """Delete someone's ticket for a zone and tell its channel; inside a transaction."""
        topics = self.repo.delete_tickets(user_id, zone)
        for channel in topics:
            self.repo.notify(channel, REMOVED_EVENT, user_id)
        return len(topics)

    # Zones and tickets
    def zones(self, actor: Identity) -> ZoneList:
        now = time.time()
        open_ = lounge_open_to(actor)
        with self.session.begin():
            people = self.repo.zone_counts(now)
            banned = self.repo.banned_from("zone", actor.id, now)
        return ZoneList(zones=[
            ZoneView(
                id=zone.id, name=zone.name, capacity=ZONE_CAPACITY,
                people=people.get(zone.id, 0), may_enter=open_ and zone.id not in banned,
                # Only someone the lounge is open to learns of their own ban.
                banned=open_ and zone.id in banned,
                banned_until=banned.get(zone.id) if open_ else None,
            )
            for zone in ZONES.values()
        ])

    def enter(self, actor: Identity, zone_id: str) -> TicketView:
        """A ticket for the fullest instance below the soft cap, or a new instance.

        Someone who already holds a live ticket for this zone keeps their instance.
        """
        self._rate(actor, "lounge-enter", 30)
        zone = self._zone(zone_id)
        if not lounge_open_to(actor):
            raise self._refused(zone.id, "closed", CLOSED)
        now = time.time()
        with self.session.begin():
            profile = self.repo.profile(actor.id)
            if profile is None:
                log.info("games.lounge.refused zone=%s reason=no-profile", zone.id)
                raise HTTPException(409, NO_PROFILE)
            if self.repo.active_ban("zone", zone.id, actor.id, now):
                raise self._refused(zone.id, "banned", BANNED)
            self.repo.lock_zone(zone.id)
            self.repo.drop_expired(zone.id, now)
            current = self.repo.ticket(actor.id)
            if current and current.zone == zone.id and current.expires_at > now:
                instance = current.instance
            else:
                instance = choose_instance(self.repo.instance_counts(zone.id, now, actor.id))
            ticket = LoungeTicket(
                user_id=actor.id, zone=zone.id, instance=instance,
                topic=topic(zone.id, instance), expires_at=now + TICKET_SECONDS, created_at=now,
            )
            self.repo.save_ticket(ticket)
            view = self._ticket_view(ticket, profile)
        log.info("games.lounge.enter zone=%s", zone.id)
        return view

    def renew(self, actor: Identity, zone_id: str) -> TicketView:
        self._rate(actor, "lounge-renew", 30)
        zone = self._zone(zone_id)
        now = time.time()
        refusal: HTTPException | None = None
        with self.session.begin():
            ticket = self.repo.ticket(actor.id)
            if ticket is None or ticket.zone != zone.id or ticket.expires_at <= now:
                raise HTTPException(409, EXPIRED)
            if not lounge_open_to(actor):
                refusal = self._refused(zone.id, "closed", CLOSED)
            elif self.repo.active_ban("zone", zone.id, actor.id, now):
                refusal = self._refused(zone.id, "banned", BANNED)
            if refusal is not None:
                # Committed before answering, so the channel closes even if the
                # client ignores the refusal.
                self._remove_from_zone(actor.id, zone.id)
            else:
                ticket.expires_at = now + TICKET_SECONDS
                self.repo.flush()
                profile = self.repo.profile(actor.id)
                assert profile is not None  # A ticket's foreign key keeps its profile.
                view = self._ticket_view(ticket, profile)
        if refusal is not None:
            raise refusal
        return view

    def leave(self, actor: Identity, zone_id: str) -> None:
        self._rate(actor, "lounge-leave", 30)
        zone = self._zone(zone_id)
        with self.session.begin():
            self.repo.delete_tickets(actor.id, zone.id)

    def _live_ticket(self, actor: Identity, zone: Zone, now: float) -> LoungeTicket:
        """The caller's unexpired ticket for this zone; inside a transaction."""
        ticket = self.repo.ticket(actor.id)
        if ticket is None or ticket.zone != zone.id or ticket.expires_at <= now:
            raise HTTPException(409, EXPIRED)
        return ticket

    # Who is here, and chat
    def people(self, actor: Identity, zone_id: str) -> PeopleList:
        """The people in the caller's instance, as the server knows them.

        Presence keys on the channel are chosen by clients, so receivers bind them to
        this list. Anyone who shares a block with the caller is left out both ways.
        """
        self._rate(actor, "lounge-people", 60)
        zone = self._zone(zone_id)
        if not lounge_open_to(actor):
            raise HTTPException(403, CLOSED)
        now = time.time()
        with self.session.begin():
            ticket = self._live_ticket(actor, zone, now)
            hidden = self.repo.block_partners(actor.id)
            people = [
                ProfileView(
                    id=profile.id, name=profile.name, avatar=profile.avatar,
                    frame=worn_frame(profile.cosmetics),
                )
                for profile in self.repo.instance_people(ticket.topic, now)
                if profile.id not in hidden
            ]
            return PeopleList(
                zone=zone.id, instance=ticket.instance,
                moderator=is_lounge_moderator(actor), people=people,
            )

    def say(self, actor: Identity, zone_id: str, data: SayInput) -> SayView:
        """A chat bubble for everyone in the caller's instance who shares no block with them.

        Each recipient gets it on their own inbox channel with the verified sender id;
        the text is never broadcast where someone who blocked the speaker (or whom the
        speaker blocked) could receive it. Receivers show it only within earshot.
        """
        self._rate(actor, "lounge-say", SAY_LIMIT, SAY_WINDOW)
        zone = self._zone(zone_id)
        if not lounge_open_to(actor):
            raise self._refused(zone.id, "closed", CLOSED)
        now = time.time()
        with self.session.begin():
            ticket = self._live_ticket(actor, zone, now)
            if self.repo.active_ban("zone", zone.id, actor.id, now):
                raise self._refused(zone.id, "banned", BANNED)
            last = self.repo.last_message(ticket.topic, actor.id)
            if last and now - last.sent_at < REPEAT_SECONDS and same(last.body, data.body):
                raise HTTPException(409, "You just said that.")
            message = LoungeMessage(
                id=str(uuid4()), topic=ticket.topic, user_id=actor.id, body=data.body,
                sent_at=now,
            )
            self.repo.save_message(message, REPORT_MESSAGES, now - BUFFER_SECONDS)
            hidden = self.repo.block_partners(actor.id)
            recipients = [
                profile.id for profile in self.repo.instance_people(ticket.topic, now)
                if profile.id != actor.id and profile.id not in hidden
            ]
            view = LoungeMessageView(
                id=message.id, zone=zone.id, instance=ticket.instance, user_id=actor.id,
                body=message.body, sent_at=now,
            )
            relay: list[str] | None = None
            if self.repo.realtime():
                self.repo.broadcast(
                    [inbox(ticket.topic, person) for person in recipients], SAY_EVENT,
                    {"id": view.id, "userId": view.user_id, "body": view.body,
                     "sentAt": view.sent_at},
                )
            else:
                # Plain Postgres has no Realtime: the local transport relays it.
                relay = recipients
        return SayView(message=view, relay_to=relay)

    # The table directory
    def tables(self, actor: Identity, zone_id: str) -> TableList:
        zone = self._zone(zone_id)
        if not lounge_open_to(actor):
            raise HTTPException(403, CLOSED)
        now = time.time()
        with self.session.begin():
            if self.repo.active_ban("zone", zone.id, actor.id, now):
                raise HTTPException(403, BANNED)
            rows = self.repo.listed_tables(zone.games, zone.id, now)
        return TableList(zone=zone.id, tables=[
            TableView(
                code=room.code, name=room.name, game_id=room.game_id,
                seats_taken=min(seated, room.capacity), seats_total=room.capacity,
                status="playing" if room.status == "playing" else "open",
                host_name=host_name, listed_at=room.listed_at or 0.0,
            )
            for room, host_name, seated in rows
        ])

    def set_listing(self, actor: Identity, room_id: str, listed: bool) -> ListingView:
        self._rate(actor, "listing", 20)
        now = time.time()
        with self.session.begin():
            room = self.repo.room(room_id, lock=True)
            member = self.repo.member(room_id, actor.id) if room else None
            if room is None or member is None or not member.active or member.is_bot:
                raise HTTPException(404, "This room is unavailable to your player session.")
            if room.owner_id != actor.id:
                raise HTTPException(403, "Only the host can do that.")
            zone = zone_of(room.game_id)
            if listed:
                self._may_list(actor, room, zone, now)
                if room.listed_at is None:
                    room.listed_at = now
                    room.revision += 1
            elif room.listed_at is not None:
                room.listed_at = None
                room.revision += 1
            self.repo.flush()
            return ListingView(
                room_id=room.id, listed=room.listed_at is not None,
                zone=zone.id if zone else None,
            )

    def _may_list(self, actor: Identity, room: Room, zone: Zone | None, now: float) -> None:
        if actor.anonymous:
            raise HTTPException(403, "Link a Google account to list a room in the lounge.")
        if not lounge_open_to(actor):
            raise HTTPException(403, CLOSED)
        if room.status == "closed":
            raise HTTPException(409, "This room has closed.")
        if ENGINES[room.game_id].manifest.play_mode == "solo":
            raise HTTPException(409, "A solo table can't be listed in the lounge.")
        if zone is None:
            raise HTTPException(422, "This game has no table in the lounge yet.")
        if self.repo.active_ban("zone", zone.id, actor.id, now):
            raise HTTPException(403, BANNED)

    # Blocks
    def _blocks(self, actor: Identity) -> BlockList:
        return BlockList(blocks=[
            BlockedView(
                user_id=profile.id, name=profile.name, avatar=profile.avatar,
                created_at=block.created_at,
            )
            for block, profile in self.repo.blocks(actor.id)
        ])

    def blocks(self, actor: Identity) -> BlockList:
        with self.session.begin():
            return self._blocks(actor)

    def block(self, actor: Identity, data: BlockInput) -> BlockList:
        self._rate(actor, "lounge-block", 30)
        if data.user_id == actor.id:
            raise HTTPException(422, "You can't block yourself.")
        with self.session.begin():
            if self.repo.profile(actor.id) is None:
                raise HTTPException(409, NO_PROFILE)
            if self.repo.profile(data.user_id) is None:
                raise HTTPException(404, "No player found.")
            if self.repo.block(actor.id, data.user_id) is None:
                if self.repo.block_count(actor.id) >= MAX_BLOCKS:
                    raise HTTPException(409, f"You can block at most {MAX_BLOCKS} people.")
                self.repo.add(LoungeBlock(blocker_id=actor.id, blocked_id=data.user_id))
                self.repo.flush()
            return self._blocks(actor)

    def unblock(self, actor: Identity, user_id: str) -> BlockList:
        self._rate(actor, "lounge-block", 30)
        with self.session.begin():
            self.repo.delete_block(actor.id, user_id)
            return self._blocks(actor)

    # Reports
    def report(self, actor: Identity, data: ReportInput) -> ReportReceipt:
        if actor.anonymous:
            raise HTTPException(403, "Link a Google account to send a report.")
        self._rate(actor, "lounge-report", 10, 3600)
        if (data.zone is None) == (data.room_id is None):
            raise HTTPException(422, "Say where it happened: a zone or a room.")
        if data.user_id == actor.id:
            raise HTTPException(422, "You can't report yourself.")
        with self.session.begin():
            if self.repo.profile(actor.id) is None:
                raise HTTPException(409, "Choose a display name before sending a report.")
            if self.repo.profile(data.user_id) is None:
                raise HTTPException(404, "No player found.")
            if data.zone is not None:
                context = self._zone_context(actor, self._zone(data.zone), data)
            else:
                assert data.room_id is not None
                context = self._room_context(actor, data.room_id, data.user_id)
            report = LoungeReport(
                id=str(uuid4()), reporter_id=actor.id, target_id=data.user_id,
                zone=data.zone, room_id=data.room_id, reason=data.reason,
                note=data.note.strip(), context=context, created_at=time.time(),
            )
            self.repo.add(report)
            self.repo.flush()
            receipt = ReportReceipt(id=report.id, created_at=report.created_at)
        log.info(
            "games.lounge.report place=%s reason=%s",
            "zone" if data.zone is not None else "room", data.reason,
        )
        return receipt

    def _zone_context(self, actor: Identity, zone: Zone, data: ReportInput) -> list[dict]:
        """The server's own recent bubbles in the reporter's instance, so a report made
        from the lounge cannot be invented. It goes to the owner only, so it keeps the
        target's earlier bubbles even after the reporter blocked them. Without a live
        ticket (they already left) the reporter's own copy is kept, as before."""
        now = time.time()
        ticket = self.repo.ticket(actor.id)
        if ticket is None or ticket.zone != zone.id or ticket.expires_at <= now:
            return [message.model_dump() for message in data.messages]
        return [
            {"user_id": message.user_id, "body": message.body, "sent_at": message.sent_at}
            for message in self.repo.recent_messages(
                ticket.topic, now - BUFFER_SECONDS, REPORT_MESSAGES
            )
        ]

    def _room_context(self, actor: Identity, room_id: str, target: str) -> list[dict]:
        """The room's own last text messages, so a room report cannot be invented."""
        room = self.repo.room(room_id)
        member = self.repo.member(room_id, actor.id) if room else None
        if room is None or member is None or not member.active or member.is_bot:
            raise HTTPException(404, "This room is unavailable to your player session.")
        if self.repo.member(room_id, target) is None:
            raise HTTPException(404, "That player hasn't been in this room.")
        return [
            {"user_id": message.user_id, "body": message.body, "sent_at": message.created_at}
            for message in self.repo.room_texts(room_id, REPORT_MESSAGES)
        ]

    def reports(self, actor: Identity) -> ReportList:
        self._moderator(actor)
        with self.session.begin():
            return ReportList(reports=[
                ReportView(
                    id=report.id, reporter_id=report.reporter_id, target_id=report.target_id,
                    reporter_name=reporter_name, target_name=target_name,
                    zone=report.zone, room_id=report.room_id,
                    reason=report.reason,  # type: ignore[arg-type]  # Checked by the table.
                    note=report.note,
                    context=[ReportMessage.model_validate(m) for m in report.context],
                    created_at=report.created_at,
                )
                for report, reporter_name, target_name in self.repo.reports()
            ])

    # Zone moderation
    def kick(self, actor: Identity, zone_id: str, data: ZoneMemberInput) -> ZoneKickView:
        self._moderator(actor)
        self._rate(actor, "lounge-moderate", 60)
        zone = self._zone(zone_id)
        with self.session.begin():
            removed = self._remove_from_zone(data.user_id, zone.id)
        log.info("games.lounge.kick zone=%s removed=%d", zone.id, removed)
        return ZoneKickView(zone=zone.id, user_id=data.user_id, removed=removed)

    def ban(self, actor: Identity, zone_id: str, data: ZoneBanInput) -> ZoneBanView:
        self._moderator(actor)
        self._rate(actor, "lounge-moderate", 60)
        zone = self._zone(zone_id)
        if data.user_id == actor.id:
            raise HTTPException(422, "You can't ban yourself.")
        now = time.time()
        expires_at = now + data.minutes * 60 if data.minutes else None
        with self.session.begin():
            if self.repo.profile(actor.id) is None:
                raise HTTPException(409, "Choose a display name before moderating.")
            if self.repo.profile(data.user_id) is None:
                raise HTTPException(404, "No player found.")
            ban = self.repo.ban("zone", zone.id, data.user_id)
            if ban is None:
                ban = LoungeBan(id=str(uuid4()), scope="zone", scope_id=zone.id, user_id=data.user_id)
                self.repo.add(ban)
            ban.by_user_id, ban.reason = actor.id, data.reason
            ban.created_at, ban.expires_at = now, expires_at
            self.repo.flush()
            removed = self._remove_from_zone(data.user_id, zone.id)
        log.info("games.lounge.ban zone=%s timed=%s", zone.id, expires_at is not None)
        return ZoneBanView(zone=zone.id, user_id=data.user_id, expires_at=expires_at, removed=removed)

    def zone_bans(self, actor: Identity, zone_id: str) -> ZoneBanList:
        self._moderator(actor)
        zone = self._zone(zone_id)
        now = time.time()
        with self.session.begin():
            return ZoneBanList(zone=zone.id, bans=[
                ZoneBanEntry(
                    user_id=ban.user_id, name=profile.name, avatar=profile.avatar,
                    reason=ban.reason, created_at=ban.created_at, expires_at=ban.expires_at,
                )
                for ban, profile in self.repo.zone_bans(zone.id, now)
            ])

    def unban(self, actor: Identity, zone_id: str, user_id: str) -> None:
        self._moderator(actor)
        self._rate(actor, "lounge-moderate", 60)
        zone = self._zone(zone_id)
        with self.session.begin():
            ban = self.repo.ban("zone", zone.id, user_id)
            if ban is not None:
                self.repo.delete_ban(ban)
        log.info("games.lounge.unban zone=%s", zone.id)
