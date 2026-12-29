"""Lounge workflows. Authorization and transactions live here; SQL in the repository.

Logs carry counts and reasons only: never message text, names or user ids.
"""

from __future__ import annotations

import re
import time
from datetime import UTC, date, datetime, timedelta
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.auth import Identity
from app.core.event_log import event_logger
from app.core.plain_text import same
from app.friends.repository import FriendRepository
from app.games.registry import ENGINES
from app.lounge.access import is_lounge_moderator, lounge_open_to
from app.lounge.repository import LoungeRepository
from app.lounge.schemas import (
    GUESTBOOK_DAYS,
    REPORT_MESSAGES,
    BlockedView,
    BlockInput,
    BlockList,
    CheerInput,
    GuestbookDayView,
    GuestbookEntryView,
    GuestbookInput,
    GuestbookView,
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
    StartedTableView,
    TableList,
    TableResult,
    TableView,
    TicketView,
    ZoneBanEntry,
    ZoneBanInput,
    ZoneBanList,
    ZoneBanView,
    ZoneKickView,
    ZoneList,
    ZoneMemberInput,
    ZoneTableView,
    ZoneView,
)
from app.lounge.tables import assign_tables, holder
from app.lounge.toys import toy_result
from app.lounge.zones import (
    ZONE_CAPACITY,
    ZONES,
    Zone,
    choose_instance,
    inbox,
    is_listed,
    topic,
    zone_of,
)
from app.models import (
    LoungeBan,
    LoungeBlock,
    LoungeGuestbookEntry,
    LoungeMessage,
    LoungeReport,
    LoungeTicket,
    Message,
    Profile,
    Room,
)
from app.rooms.adult_content import adult_room
from app.rooms.photos import photo_for
from app.rooms.progress import worn_frame
from app.rooms.schemas import CreateRoom, ProfileView, ScreenView
from app.rooms.service import RoomService, spend_rate
from app.rooms.views import screen_view
from app.rooms.voice import revocations

# A ticket lasts five minutes; a client renews every two while it stays, so one
# missed renewal is survivable and a ban or kick bites within minutes at worst.
TICKET_SECONDS = 300
RENEW_AFTER_SECONDS = 120
MAX_BLOCKS = 500
# Chat bubbles: at most 8 in 20 seconds, the same words not twice within a minute,
# and the newest 20 per instance kept for an hour as report context.
SAY_LIMIT, SAY_WINDOW = 8, 20
REPEAT_SECONDS = 60
# The emote tray's fixed set (web `model/emotes.ts`): a bubble whose whole body is one of
# these is an emote, and the same emote may repeat (waving twice is fine). Rate limits apply.
# `/photo` calls a group photo (house-party B9).
EMOTES = frozenset({"/wave", "/cheer", "/laugh", "/clap", "/dance", "/toast", "/clink", "/photo"})
# An answer to one photo call, naming the call's message id (web `model/photo.ts`). Each
# answers a different call, so the same words may follow each other (two photos in a row).
# Each person's device draws its own picture; the server only passes these on, like any bubble.
PHOTO_ANSWER = re.compile(
    r"/(?:join|leave)-photo [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
)
BUFFER_SECONDS = 3600
SAY_EVENT = "say"

CLOSED = "The lounge isn't open to you yet."
BANNED = "You can't enter this zone."
NO_ZONE = "There is no lounge zone with that name."
NO_PROFILE = "Choose a display name before entering the lounge."
EXPIRED = "Your lounge pass has expired. Enter the zone again."
MOVED = "You entered another lounge. Return here to rejoin."
LINK_GOOGLE = "Link a Google account to do that."
NOT_MODERATOR = "Only a lounge moderator can do that."
REMOVED_EVENT = "member_removed"
NO_TABLE = "There is no table with that name here."
TABLE_TAKEN = "Someone just started a game at this table."
NOBODY_AT_TABLE = "Nobody is playing at this table."
NO_WATCHING = "The host doesn't allow watching this table."
ADULT_TABLE = "This table is for adults only."
AT_THE_TABLE = "You're at this table. Use its chat instead."
# Enough to keep up with a close game; not enough to bury the table in emoji.
CHEERS_PER_MINUTE = 20
# The guestbook (house-party B8): visits are counted once a day per person and kept eight
# days; a signed line is kept 30 days; the newest 20 lines from the last seven days are shown.
VISIT_KEEP_DAYS = 8
GUESTBOOK_KEEP_SECONDS = 30 * 86400
GUESTBOOK_LINES = 20
SIGN_LIMIT, SIGN_WINDOW = 5, 60
OFF_DAY = "Your device's date is more than a day away from today. Check its clock."
NO_LINE = "That line isn't in this guestbook."
NOT_YOUR_LINE = "Only the person who signed a line, or a lounge moderator, can remove it."

log = event_logger()


def server_day(now: float) -> date:
    return datetime.fromtimestamp(now, UTC).date()


def near_today(day: date | None, now: float) -> date | None:
    """Someone's own calendar day, if it is within a day of the server's (every time zone is)."""
    if day is None or abs((day - server_day(now)).days) > 1:
        return None
    return day


def may_repeat(body: str, zone: Zone) -> bool:
    """A local object, common emote or photo answer may repeat, within the rate limit."""
    command = body.lower()
    return command == zone.emote or command in EMOTES or PHOTO_ANSWER.fullmatch(command) is not None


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
                frame=worn_frame(profile.cosmetics), photo=profile.photo,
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
                tables=[ZoneTableView(id=t.id, cushions=t.cushions) for t in zone.tables],
                games=sorted(zone.games),
            )
            for zone in ZONES.values()
        ])

    def enter(self, actor: Identity, zone_id: str, day: date | None = None) -> TicketView:
        """A ticket for the fullest instance below the soft cap, or a new instance.

        Someone who already holds a live ticket for this zone keeps their instance. The
        visit counts toward the guestbook once a day, on `day` (the visitor's own calendar
        day) when it is within a day of the server's, else on the server's day.
        """
        self._rate(actor, "lounge-enter", 30)
        zone = self._zone(zone_id)
        if not lounge_open_to(actor):
            raise self._refused(zone.id, "closed", CLOSED)
        now = time.time()
        with self.session.begin():
            self.repo.lock_ticket(actor.id)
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
                if current and current.expires_at > now:
                    self.repo.notify(current.topic, REMOVED_EVENT, actor.id)
                instance = choose_instance(self.repo.instance_counts(zone.id, now, actor.id))
            ticket = LoungeTicket(
                user_id=actor.id, zone=zone.id, instance=instance,
                topic=topic(zone.id, instance), expires_at=now + TICKET_SECONDS, created_at=now,
            )
            self.repo.save_ticket(ticket)
            self.repo.record_visit(zone.id, near_today(day, now) or server_day(now), actor.id)
            self.repo.drop_visits_before(server_day(now) - timedelta(days=VISIT_KEEP_DAYS))
            view = self._ticket_view(ticket, profile)
        log.info("games.lounge.enter zone=%s", zone.id)
        return view

    def renew(self, actor: Identity, zone_id: str) -> TicketView:
        self._rate(actor, "lounge-renew", 30)
        zone = self._zone(zone_id)
        now = time.time()
        refusal: HTTPException | None = None
        with self.session.begin():
            self.repo.lock_ticket(actor.id)
            ticket = self._live_ticket(actor, zone, now)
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
            self.repo.lock_ticket(actor.id)
            self.repo.delete_tickets(actor.id, zone.id)

    def _live_ticket(self, actor: Identity, zone: Zone, now: float) -> LoungeTicket:
        """The caller's unexpired ticket for this zone; inside a transaction."""
        ticket = self.repo.ticket(actor.id)
        if ticket is None or ticket.expires_at <= now:
            raise HTTPException(409, EXPIRED)
        # A 409 tells clients to re-enter automatically. A stale tab must stop here,
        # otherwise two tabs in different destinations steal the pass back and forth.
        if ticket.zone != zone.id:
            raise HTTPException(403, MOVED)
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
                    frame=worn_frame(profile.cosmetics), photo=photo_for(profile, strangers=True),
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
            # A toy's result is drawn here, at send time; the client sends only the command.
            toy = toy_result(data.body)
            last = self.repo.last_message(ticket.topic, actor.id)
            if (
                toy is None and last and now - last.sent_at < REPEAT_SECONDS
                and same(last.body, data.body) and not may_repeat(data.body, zone)
            ):
                raise HTTPException(409, "You just said that.")
            message = LoungeMessage(
                id=str(uuid4()), topic=ticket.topic, user_id=actor.id, body=toy or data.body,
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

    # The guestbook (house-party B8)
    @staticmethod
    def _line(entry: LoungeGuestbookEntry, profile: Profile, reader: str) -> GuestbookEntryView:
        return GuestbookEntryView(
            id=entry.id, user_id=entry.user_id, name=profile.name, avatar=profile.avatar,
            frame=worn_frame(profile.cosmetics), body=entry.body, day=entry.day,
            mine=entry.user_id == reader,
        )

    def _in_zone(self, actor: Identity, zone: Zone, now: float) -> None:
        """The guestbook is read and signed in the zone: a live ticket and no zone ban."""
        self._live_ticket(actor, zone, now)
        if self.repo.active_ban("zone", zone.id, actor.id, now):
            raise self._refused(zone.id, "banned", BANNED)

    def guestbook(self, actor: Identity, zone_id: str, today: date | None) -> GuestbookView:
        """How many people came on each of the last seven days, and the newest lines.

        `today` is the reader's own calendar day. Counts are counts only; lines leave out
        anyone who shares a block with the reader, both ways.
        """
        self._rate(actor, "lounge-guestbook", 30)
        zone = self._zone(zone_id)
        if not lounge_open_to(actor):
            raise self._refused(zone.id, "closed", CLOSED)
        now = time.time()
        day = near_today(today, now) or server_day(now)
        days = [day - timedelta(days=back) for back in range(GUESTBOOK_DAYS)]
        with self.session.begin():
            self._in_zone(actor, zone, now)
            counts = self.repo.visit_counts(zone.id, days)
            hidden = self.repo.block_partners(actor.id)
            lines = [
                self._line(entry, profile, actor.id)
                for entry, profile in self.repo.guestbook(zone.id, days[-1], hidden, GUESTBOOK_LINES)
            ]
            own_entry = self.repo.own_entry(zone.id, actor.id, day)
            profile = self.repo.profile(actor.id)
            own = self._line(own_entry, profile, actor.id) if own_entry and profile else None
        return GuestbookView(
            zone=zone.id,
            days=[GuestbookDayView(day=each, visitors=counts.get(each, 0)) for each in days],
            entries=lines, own=own, moderator=is_lounge_moderator(actor),
        )

    def sign(self, actor: Identity, zone_id: str, data: GuestbookInput) -> GuestbookEntryView:
        """Sign the guestbook for the signer's own day; signing again that day replaces the line."""
        self._rate(actor, "lounge-sign", SIGN_LIMIT, SIGN_WINDOW)
        zone = self._zone(zone_id)
        if not lounge_open_to(actor):
            raise self._refused(zone.id, "closed", CLOSED)
        now = time.time()
        day = near_today(data.day, now)
        if day is None:
            raise HTTPException(422, OFF_DAY)
        with self.session.begin():
            self._in_zone(actor, zone, now)
            self.repo.drop_entries_before(now - GUESTBOOK_KEEP_SECONDS)
            entry = LoungeGuestbookEntry(
                id=str(uuid4()), zone=zone.id, user_id=actor.id, day=day, body=data.body,
                signed_at=now,
            )
            entry.id = self.repo.sign(entry)
            profile = self.repo.profile(actor.id)
            assert profile is not None  # A live ticket's foreign key keeps its profile.
            view = self._line(entry, profile, actor.id)
        log.info("games.lounge.guestbook zone=%s action=sign", zone.id)
        return view

    def unsign(self, actor: Identity, zone_id: str, entry_id: str) -> None:
        """Remove a line: the signer's own, or any line for a lounge moderator."""
        self._rate(actor, "lounge-sign", SIGN_LIMIT, SIGN_WINDOW)
        zone = self._zone(zone_id)
        if not lounge_open_to(actor):
            raise self._refused(zone.id, "closed", CLOSED)
        try:
            entry_id = str(UUID(entry_id))
        except ValueError:
            raise HTTPException(404, NO_LINE) from None
        now = time.time()
        with self.session.begin():
            self._in_zone(actor, zone, now)
            entry = self.repo.guestbook_entry(entry_id)
            if entry is None or entry.zone != zone.id:
                raise HTTPException(404, NO_LINE)
            moderating = entry.user_id != actor.id
            if moderating and not is_lounge_moderator(actor):
                raise HTTPException(403, NOT_YOUR_LINE)
            self.repo.delete_entry(entry)
        log.info(
            "games.lounge.guestbook zone=%s action=%s", zone.id,
            "remove-moderator" if moderating else "remove",
        )

    # The table directory
    def tables(self, actor: Identity, zone_id: str) -> TableList:
        zone = self._zone(zone_id)
        if not lounge_open_to(actor):
            raise HTTPException(403, CLOSED)
        now = time.time()
        with self.session.begin():
            if self.repo.active_ban("zone", zone.id, actor.id, now):
                raise HTTPException(403, BANNED)
            rows = self.repo.listed_tables(zone, now)
            hidden = self.repo.block_partners(actor.id)
            results = {
                room.id: self._table_result(room, hidden)
                for room, _, _, _ in rows
                if room.status == "finished"
            }
        details = {room.id: (host_name, seated) for room, host_name, seated, _ in rows}
        placed = assign_tables(zone, [(room, live) for room, _, _, live in rows])
        return TableList(zone=zone.id, tables=[
            TableView(
                code=room.code, name=room.name, game_id=room.game_id,
                seats_taken=min(details[room.id][1], room.capacity), seats_total=room.capacity,
                status="playing" if room.status == "playing" else "open",
                host_name=details[room.id][0], listed_at=room.listed_at or 0.0,
                spot=spot, watchable=room.watchable and not adult_room(room.game_id, room.settings),
                result=results.get(room.id),
            )
            for room, spot in placed
            if spot is not None
        ])

    def _table_result(self, room: Room, hidden: set[str]) -> TableResult | None:
        """Who won the match a table just finished: names a watcher could already see.

        None for a table nobody may watch, an 18+ room, an abandoned match, or when a
        winner shares a block with the viewer (the lounge never names them to each other).
        """
        if not room.watchable or adult_room(room.game_id, room.settings):
            return None
        match = self.repo.match(room.match_id) if room.match_id else None
        if match is None or not match.result or match.result.get("abandoned"):
            return None
        winners = [w for w in match.result.get("winners") or [] if isinstance(w, str)]
        if any(winner in hidden for winner in winners):
            return None
        names = {profile.id: profile.name for _, profile in self.repo.members(room.id)}
        return TableResult(winners=[names[w] for w in winners if w in names][:4])

    def _table_holder(self, zone: Zone, table_id: str, now: float) -> Room | None:
        rows = self.repo.listed_tables(zone, now)
        return holder(zone, [(room, live) for room, _, _, live in rows], table_id)

    def start_table(
        self, actor: Identity, zone_id: str, table_id: str, data: CreateRoom
    ) -> StartedTableView:
        """Create a room at a free lounge table and list it there, in one transaction."""
        if data.party_zone is not None:
            raise HTTPException(409, "A private party cannot be listed at a public table.")
        zone = self._zone(zone_id)
        table = zone.table(table_id)
        if table is None:
            raise HTTPException(404, NO_TABLE)
        if not lounge_open_to(actor):
            raise HTTPException(403, CLOSED)
        if actor.anonymous:
            raise HTTPException(403, "Link a Google account to start a game at a table.")
        engine = ENGINES.get(data.game_id)
        if engine is None or data.game_id not in zone.games:
            raise HTTPException(422, "That game isn't played in this part of the lounge.")
        manifest = engine.manifest
        if manifest.play_mode == "solo":
            raise HTTPException(409, "A solo game can't be started at a table.")
        if data.capacity > table.cushions or manifest.min_players > table.cushions:
            raise HTTPException(422, f"This table has {table.cushions} cushions.")
        rooms = RoomService(self.session)
        rooms._rate(actor, "create", 12, 3600)
        now = time.time()
        with self.session.begin():
            self.repo.lock_zone(zone.id)
            if self.repo.active_ban("zone", zone.id, actor.id, now):
                raise HTTPException(403, BANNED)
            self._live_ticket(actor, zone, now)
            if self._table_holder(zone, table.id, now) is not None:
                raise HTTPException(409, TABLE_TAKEN)
            room = rooms.create_in_transaction(actor, data)
            room.listed_at = now
            room.lounge_spot = zone.spot_key(table.id)
            self.repo.flush()
            log.info("games.lounge.table_start zone=%s game=%s", zone.id, data.game_id)
            return StartedTableView(zone=zone.id, spot=table.id, room=rooms.view(room, actor.id))

    def table_screen(self, actor: Identity, zone_id: str, table_id: str) -> ScreenView:
        """The public view of the room at a lounge table, for people in the zone."""
        zone = self._zone(zone_id)
        if zone.table(table_id) is None:
            raise HTTPException(404, NO_TABLE)
        if not lounge_open_to(actor):
            raise HTTPException(403, CLOSED)
        self._rate(actor, "watch", 240)
        with self.session.begin():
            return screen_view(self.repo, self._watched_room(actor, zone, table_id), actor.id)

    def _watched_room(self, actor: Identity, zone: Zone, table_id: str, lock: bool = False) -> Room:
        """The room at a table, when this person may watch it from the zone."""
        now = time.time()
        if self.repo.active_ban("zone", zone.id, actor.id, now):
            raise HTTPException(403, BANNED)
        self._live_ticket(actor, zone, now)
        room = self._table_holder(zone, table_id, now)
        if room is None:
            raise HTTPException(404, NOBODY_AT_TABLE)
        if not room.watchable:
            raise HTTPException(403, NO_WATCHING)
        if adult_room(room.game_id, room.settings):
            raise HTTPException(403, ADULT_TABLE)
        if lock:
            room = self.repo.room(room.id, lock=True) or room
        return room

    def cheer(self, actor: Identity, zone_id: str, table_id: str, data: CheerInput) -> None:
        """A cheer from the rail: someone watching sends the table one of six reactions.

        The players see it rise over their table for a moment. It names nobody, and
        never reaches a player who blocked the sender or whom the sender blocked."""
        zone = self._zone(zone_id)
        if zone.table(table_id) is None:
            raise HTTPException(404, NO_TABLE)
        if not lounge_open_to(actor):
            raise HTTPException(403, CLOSED)
        self._rate(actor, "cheer", CHEERS_PER_MINUTE)
        with self.session.begin():
            room = self._watched_room(actor, zone, table_id, lock=True)
            if self.repo.member(room.id, actor.id) is not None:
                raise HTTPException(409, AT_THE_TABLE)
            self.repo.add(
                Message(id=str(uuid4()), room_id=room.id, user_id=actor.id, body=data.emoji, kind="cheer")
            )
            # The revision tells every player's room view to refresh.
            room.revision += 1

    def set_watching(self, actor: Identity, room_id: str, allowed: bool) -> ListingView:
        self._rate(actor, "listing", 20)
        with self.session.begin():
            room = self.repo.room(room_id, lock=True)
            member = self.repo.member(room_id, actor.id) if room else None
            if room is None or member is None or not member.active or member.is_bot:
                raise HTTPException(404, "This room is unavailable to your player session.")
            if room.owner_id != actor.id:
                raise HTTPException(403, "Only the host can do that.")
            if room.parent_party_id:
                raise HTTPException(409, "This table belongs to a private party.")
            if room.watchable != allowed:
                room.watchable = allowed
                room.revision += 1
            self.repo.flush()
            zone = zone_of(room.game_id)
            return ListingView(
                room_id=room.id, listed=is_listed(room.game_id, room.listed_at, room.lounge_spot),
                zone=zone.id if zone else None, watchable=room.watchable,
            )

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
                assert zone is not None  # _may_list rejects a game without a zone.
                if not is_listed(room.game_id, room.listed_at, room.lounge_spot):
                    room.listed_at = now
                    room.lounge_spot = zone.spot_key()
                    room.revision += 1
            elif room.listed_at is not None:
                room.listed_at = None
                # Listed again later, it takes whichever table is free then.
                room.lounge_spot = None
                room.revision += 1
            self.repo.flush()
            return ListingView(
                room_id=room.id, listed=is_listed(room.game_id, room.listed_at, room.lounge_spot),
                zone=zone.id if zone else None, watchable=room.watchable,
            )

    def _may_list(self, actor: Identity, room: Room, zone: Zone | None, now: float) -> None:
        if room.party_zone is not None or room.parent_party_id is not None:
            raise HTTPException(409, "End the private party before listing this room.")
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
        with revocations() as revoked, self.session.begin():
            if self.repo.profile(actor.id) is None:
                raise HTTPException(409, NO_PROFILE)
            if self.repo.profile(data.user_id) is None:
                raise HTTPException(404, "No player found.")
            self.repo.lock_voice(actor.id, data.user_id)
            if self.repo.block(actor.id, data.user_id) is None:
                if self.repo.block_count(actor.id) >= MAX_BLOCKS:
                    raise HTTPException(409, f"You can block at most {MAX_BLOCKS} people.")
                self.repo.add(LoungeBlock(blocker_id=actor.id, blocked_id=data.user_id))
                FriendRepository(self.session).end_friendship(actor.id, data.user_id)
                self.repo.flush()
                revoked.extend(self.repo.evict_blocked_voice(actor.id, data.user_id))
            blocks = self._blocks(actor)
        self._settle_runs(actor.id, data.user_id)
        return blocks

    def _settle_runs(self, *users: str) -> None:
        """End the party runs that a block or a ban no longer allows.

        Parties lock their room before their people, and the callers have just locked the people.
        A step of its own keeps that order, so the two can never wait for each other.
        """
        with self.session.begin():
            rooms = self.repo.rooms_with_runs(*users)
        for room_id in rooms:
            with revocations() as revoked, self.session.begin():
                room = self.repo.room(room_id, lock=True)
                if room and room.arcade_runs:
                    runs = self.repo.settle_runs(room, time.time())
                    room.arcade_runs = runs.runs
                    revoked.extend(runs.revoked)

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
        if ticket is None or ticket.expires_at <= now:
            return [message.model_dump() for message in data.messages]
        if ticket.zone != zone.id:
            raise HTTPException(403, MOVED)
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
        with revocations() as revoked, self.session.begin():
            self.repo.lock_ticket(data.user_id)
            removed = self._remove_from_zone(data.user_id, zone.id)
            self.repo.lock_voice(data.user_id)
            revoked.extend(self.repo.evict_zone_voice(zone.id, data.user_id, ban=False))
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
        with revocations() as revoked, self.session.begin():
            self.repo.lock_ticket(data.user_id)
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
            self.repo.lock_voice(data.user_id)
            revoked.extend(self.repo.evict_zone_voice(zone.id, data.user_id, ban=True))
        self._settle_runs(data.user_id)
        log.info("games.lounge.ban zone=%s timed=%s", zone.id, expires_at is not None)
        return ZoneBanView(zone=zone.id, user_id=data.user_id, expires_at=expires_at, removed=removed)

    def remove_photo_of(self, actor: Identity, user_id: str) -> None:
        self._moderator(actor)
        with self.session.begin():
            profile = self.repo.profile(user_id)
            if profile is None:
                raise HTTPException(404, "No player found.")
            removed = self.repo.delete_photo(profile)
        log.info("games.lounge.photo_removed had_one=%s", removed)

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
