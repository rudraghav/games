from __future__ import annotations

import base64
import hashlib
import json
import logging
import random
import re
import secrets
import time
from typing import Literal, cast
from uuid import UUID, uuid4, uuid5

from cryptography.fernet import Fernet
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.ai_logging import get_ai_logger
from app.astrology.chart import calculate_chart
from app.astrology.geocoder import GeocoderUnavailable, resolve_place, search_places
from app.astrology.models import (
    AstrologyChart,
    AstrologyPlaces,
    AstrologyPlaceSearch,
    AstrologyPreview,
    AstrologyPreviewInput,
)
from app.auth import Identity
from app.core.contracts import Action, GameView, RuleError
from app.core.event_log import event_logger
from app.friends import push
from app.friends.repository import FriendRepository
from app.games.registry import ENGINES
from app.games.secret_santa.engine import SecretSantaEngine
from app.games.tarot.engine import drawn_orientations
from app.games.tarot.progress import ProgressEvent, ProgressState, ReadingProgress
from app.games.tarot.reading import (
    PROMPT_VERSION,
    Reading,
    ReadingFailure,
    ReadingInput,
    ReadingLimitError,
    ReadingOutputError,
    ReadingView,
    alternate_view,
    generate_reading,
    reading_available,
    reading_failure,
)
from app.games.tarot.style import ReadingStyle, saved_style
from app.lounge.access import lounge_open_to
from app.lounge.zones import ZONES, zone_of
from app.models import (
    LoungeBan,
    Match,
    Member,
    Message,
    PartyPresence,
    Profile,
    Receipt,
    Room,
    RoomInvite,
    TarotReading,
)
from app.rooms.adult_content import REFUSED, adult_room, held_back
from app.rooms.bots import BOT_DELAY_SECONDS, BOT_NAMES, bot_delay, joins_batch, next_bot_view
from app.rooms.circles import CircleFloor
from app.rooms.house_tables import HouseTables, tables_in
from app.rooms.party_questions import QUESTIONS, AnswerFloor, agreement
from app.rooms.party_runs import SEEN_SECONDS, pass_of, seats_for
from app.rooms.party_types import (
    APPROVED,
    HOUSES,
    OPENING_RECORD,
    RECORD_BAR,
    RECORD_CYCLE,
    RECORD_HOLD,
    SILENCE,
    PartyRecord,
    PartyZone,
    VoiceRemoval,
)
from app.rooms.party_walls import within_hearing
from app.rooms.photos import BAD_PHOTO, BadPhoto, photo_for, read_photo, write_photo
from app.rooms.progress import (
    REWARD_BY_ID,
    Cosmetics,
    MatchFact,
    build_progress,
    read_cosmetics,
    stored_cosmetics,
    worn_card_back,
    worn_frame,
)
from app.rooms.public_actions import PUBLIC_ACTIONS, public_action
from app.rooms.public_history import public_move
from app.rooms.removal import hand_seat, seat_rule
from app.rooms.repository import CHANCE_GAME_IDS, Repository
from app.rooms.santa_links import link_token, opens, read_token
from app.rooms.schemas import (
    REACTIONS,
    ROOM_MEMBERS,
    AddBots,
    BotSeat,
    ChatInput,
    CosmeticsInput,
    CreateRoom,
    DriveBots,
    HouseAction,
    HouseTableView,
    InvitationView,
    InviteCard,
    JoinRoom,
    MatchSummary,
    MeView,
    Move,
    OwnProfileView,
    PartyAnswer,
    PartyArrival,
    PartyCircleAction,
    PartyCircleView,
    PartyDeck,
    PartyElsewhere,
    PartyEntryReview,
    PartyFriends,
    PartyFriendsView,
    PartyGuest,
    PartyKeepsake,
    PartyPulse,
    PartyQuestionAction,
    PartyQuestionView,
    PartyRecordChoice,
    PartyRun,
    PartyRunAction,
    PartyRunGrant,
    PartyRunSeat,
    PartySettings,
    PartyTableOpen,
    PartyTableView,
    PartyTableVisit,
    PartyView,
    PartyVoiceGrant,
    PartyVoiceJoin,
    PartyVoiceLeave,
    PartyVoicePeer,
    PhotoInput,
    PhotoList,
    PhotoRequest,
    PhotoView,
    PlayerHit,
    PlayerSearch,
    ProfileInput,
    ProgressView,
    QuickPlay,
    RoomBanList,
    RoomBanView,
    RoomLookup,
    RoomSettings,
    RoomSummary,
    RoomView,
    SantaLink,
    SantaLinks,
    SantaReveal,
    SavedReadingView,
    ScreenView,
    UpdateBot,
    clean_username,
)
from app.rooms.views import COUNTDOWN_SECONDS, bot_level, room_view, screen_view
from app.rooms.voice import (
    VOICE_SECONDS,
    revocations,
    run_grant,
    runs_available,
    voice_available,
    voice_grant,
)
from app.settings import settings

# A host's secret invite link: `secrets.token_urlsafe(24)`, 32 URL-safe characters.
INVITE_TOKEN = re.compile(r"[A-Za-z0-9_-]{32,128}")
NO_CARD = "No preview for that link."
PARTY_VISIBLE = 10.0
PARTY_MOTION_FANOUT_BUDGET = 30
PARTY_CUE = 5.0
ASK_HOST = "Ask the host to approve your visit."
PICK_FIRST = "Ask the host to open the first table."
DOOR_TTL = 10 * 60
PARTY_LOCKED = "The host locked this private party. Ask them to unlock it."
PARTY_UNAVAILABLE = "This private party is unavailable to your player session."
ELSEWHERE = "You went through a door in another tab. Come back in to join people here."


def party_spaces(room: Room) -> list[PartyZone]:
    """The party's main space, then the ones its doors lead to."""
    return [room.party_zone, *room.party_doors] if room.party_zone else []


def motion_targets(sender: PartyGuest, guests: list[PartyGuest], second: int) -> list[PartyGuest]:
    """Pick from already authorized guests. This is a per-sample bound, not a rate limit."""
    # With the same N-person roster, one change each costs at most 30
    # deliveries in total, including at N=30. Blocks can give each mover
    # a different projection, but no pose ever wakes more than five peers.
    limit = max(1, PARTY_MOTION_FANOUT_BUDGET // (len(guests) + 1))
    if len(guests) <= limit:
        return guests
    # Rank by the accepted pose, never a predicted position or a voice grant.
    # Walk around a stable ID ring from each sender so guests standing on
    # the same spot don't all wake the same browser. Rotate ties over time.
    ring = sorted(guests, key=lambda guest: (guest.id < sender.id, guest.id))
    offset = second % len(ring)
    nearest = sorted(
        ring[offset:] + ring[:offset],
        key=lambda guest: (guest.x - sender.x) ** 2 + (guest.z - sender.z) ** 2,
    )
    if limit == 1:
        return nearest[:1]
    # Keep one slot rotating through the rest for distant observers. Everyone
    # still reconciles through the normal visit heartbeat even without a hint.
    rest = nearest[limit - 1:]
    return [*nearest[:limit - 1], rest[second % len(rest)]]


def invite() -> tuple[str, str]:
    token = secrets.token_urlsafe(24)
    return token, hashlib.sha256(token.encode()).hexdigest()


def saved_player_score(match: Match, player: str) -> int:
    assert match.result is not None
    stored: int = match.result["scores"].get(player, 0)
    engine = ENGINES.get(match.game_id)
    return engine.history_score(match.state, player, stored) if engine else stored


def guessable(code: str) -> bool:
    """Codes someone would try first: one repeated digit, or a straight run."""
    steps = {int(b) - int(a) for a, b in zip(code, code[1:], strict=False)}
    return steps in ({0}, {1}, {-1})


def room_code() -> str:
    """Six digits, easy to read aloud; the first is never zero."""
    while True:
        code = str(100_000 + secrets.randbelow(900_000))
        if not guessable(code):
            return code


def retired_code() -> str:
    """The older 8-character format. A closed room's number is swapped for one of
    these, so the number is free again and the closed room answers to nothing typed."""
    return "".join(secrets.choice("ABCDEFGHJKMNPQRSTVWXYZ23456789") for _ in range(8))


# Six digits is a small space, so wrong codes are counted separately from joins.
WRONG_INVITE_LIMIT = 10
WRONG_INVITE_WINDOW_SECONDS = 600
WRONG_CODES = "Too many wrong codes. Wait ten minutes, then try again."
# Secret Santa links that open nothing are counted the same way, on their own.
SANTA_MISSES = "wrong-santa-link"
SANTA_NO_LINK = "This link doesn't open a name. Ask the organiser for a new one."
SANTA_SLOW_DOWN = "Too many links that didn't work. Wait ten minutes, then try again."
MAX_PENDING_INVITES = 20
# Inviting the same friend again soon does not alert them again.
ALERT_QUIET_SECONDS = 10 * 60
ROOM_BANNED = "You can't join this room."
# A member seen this recently is "connected", as the room view shows it.
CONNECTED_SECONDS = 45
RESERVED_USERNAMES = frozenset(
    {
        "admin",
        "administrator",
        "moderator",
        "mod",
        "support",
        "help",
        "system",
        "games",
        "bot",
        "guest",
        "anonymous",
        "null",
        "undefined",
        "me",
        "you",
        "host",
        "owner",
        "staff",
        "official",
        "everyone",
        "player",
    }
)


class _WrongInvite(Exception):
    """A code or token that opens nothing for this caller; counted after rollback."""


QUICK_PLAY_NAMESPACE = UUID("80b8112a-4a30-4c3f-9222-77e480956729")


def spend_rate(
    session: Session, repo: Repository, actor: Identity, scope: str,
    maximum: int = 60, seconds: int = 60,
) -> None:
    """The per-actor write limiter (`rate_buckets`), shared by rooms and the lounge."""
    # Commit the attempt before the workflow so rejected joins still consume their budget.
    with session.begin():
        count = repo.rate(actor.id + ":" + scope, seconds)
    if count > maximum:
        raise HTTPException(429, "Please slow down and try again shortly.")


class RoomService:
    def __init__(self, session: Session):
        self.repo = Repository(session)
        self.session = session
        key = hashlib.sha256((settings().app_secret + ":invites").encode()).digest()
        self.cipher = Fernet(base64.urlsafe_b64encode(key))

    def _rate(self, actor: Identity, scope: str, maximum: int = 60, seconds: int = 60) -> None:
        spend_rate(self.session, self.repo, actor, scope, maximum, seconds)

    def _check_wrong_invites(
        self, actor: Identity, scope: str = "wrong-invite", slow_down: str = WRONG_CODES
    ) -> None:
        with self.session.begin():
            count = self.repo.rate_count(f"{actor.id}:{scope}", WRONG_INVITE_WINDOW_SECONDS)
        if count > WRONG_INVITE_LIMIT:
            raise HTTPException(429, slow_down)

    def _wrong_invite(
        self, actor: Identity, message: str, scope: str = "wrong-invite",
        slow_down: str = WRONG_CODES,
    ) -> HTTPException:
        """Count one failed lookup, committed on its own, and choose its answer."""
        with self.session.begin():
            count = self.repo.rate(f"{actor.id}:{scope}", WRONG_INVITE_WINDOW_SECONDS)
        if count > WRONG_INVITE_LIMIT:
            return HTTPException(429, slow_down)
        return HTTPException(404, message)

    def _fresh_code(self, retired: bool = False) -> str:
        """A code no room holds, reserved until this transaction commits.

        `retired` draws the older 8-character format, for rooms nobody can join by
        number: a closed room and a solo table."""
        for _ in range(64):
            code = retired_code() if retired else room_code()
            if self.repo.claim_code(code):
                return code
        raise HTTPException(503, "Couldn't open a room just now. Please try again.")

    @staticmethod
    def _reset_door(room: Room) -> None:
        room.party_limit, room.party_access = ROOM_MEMBERS, "link"
        room.party_requests, room.party_hangout = {}, False
        room.party_record = room.party_record_at = room.party_record_by = None
        room.party_doors = []

    def _replace_invite(self, room: Room) -> None:
        token, hashed = invite()
        room.invite_hash, room.invite_ciphertext, room.code = (
            hashed, self.cipher.encrypt(token.encode()).decode(), self._fresh_code(),
        )
        room.party_requests = {}

    def _close(self, room: Room, revoked: list[VoiceRemoval]) -> None:
        self._reset_door(room)
        room.status = "closed"
        # The six digits go back into circulation; nothing typed reaches this room.
        room.code = self._fresh_code(retired=True)
        self.repo.delete_room_invites(room.id)
        if room.party_zone is not None:
            revoked.extend(self.repo.clear_party(room))
            room.party_zone, room.party_locked = None, False
        room.listed_at = None
        room.lounge_spot = None

    @staticmethod
    def _solo_refusal(room: Room) -> str | None:
        engine = ENGINES.get(room.game_id)
        if engine is None or engine.manifest.play_mode != "solo":
            return None
        return (
            "This is a private Tarot reading, so it can't be joined. "
            "Start your own reading from the games library."
            if room.game_id == "tarot" else
            "This is a private solo table, so it can't be joined. "
            "Start your own from the games library."
        )

    def _room(
        self, room_id: str, actor: Identity, lock: bool = False, host: bool = False,
        *, leaving: bool = False,
    ) -> Room:
        # Child games always authorize against the current parent before acquiring
        # the table lock. A stale /screen, action or heartbeat is not a second door.
        parent_id = self.repo.table_parent(room_id)
        excluded: set[str] = set()
        if parent_id and leaving:
            # A block or a destination change must never strand a live seat.
            # This path still checks child membership and returns no table state.
            self.repo.party_room(parent_id)
        elif parent_id:
            parent, _ = self._party_guest(actor, parent_id, None)
            assert parent.party_zone is not None
            excluded = self._party_access(actor, parent, parent.party_zone, time.time())
        room = self.repo.room(room_id, lock)
        member = self.repo.member(room_id, actor.id)
        if room is None or member is None or not member.active or member.is_bot:
            raise HTTPException(404, "This room is unavailable to your player session.")
        if room.owner_id in excluded:
            raise HTTPException(403, "This table is unavailable.")
        if host and room.owner_id != actor.id:
            raise HTTPException(403, "Only the host can do that.")
        return room

    def _settings(self, game_id: str, capacity: int, values: dict[str, bool]) -> dict[str, bool]:
        engine = ENGINES.get(game_id)
        if not engine or not engine.manifest.min_players <= capacity <= engine.manifest.max_players:
            raise HTTPException(422, "Choose a valid game and number of seats.")
        allowed = {setting.key: setting.default for setting in engine.manifest.settings}
        if not set(values) <= set(allowed):
            raise HTTPException(422, "This game does not support one of those rules.")
        return {**allowed, **values}

    def _member(self, room_id: str, user_id: str) -> Member:
        member = self.repo.member(room_id, user_id)
        if member is None or not member.active:
            raise HTTPException(404, "Player membership is unavailable.")
        return member

    def _add_bots(self, room: Room, seats: list[BotSeat]) -> list[str]:
        """Seat these bots; their new member ids, in order."""
        from app.bots import supports_bots

        members = self.repo.members(room.id)
        count = len(seats)
        if not supports_bots(room.game_id) or count > room.capacity - sum(
            m.seated for m, _ in members
        ):
            raise HTTPException(422, "Choose a bot for each available multiplayer seat.")
        if room.party_hangout:
            raise HTTPException(409, PICK_FIRST)
        if len(members) + count > room.party_limit:
            raise HTTPException(422, "This room has no room for more players.")
        # Names are compared without case so "ada" and "Ada" never sit together.
        used = {p.name.casefold() for _, p in members}
        for seat in seats:
            if seat.name is not None:
                self._free_name(seat.name, used)
                used.add(seat.name.casefold())
        added: list[str] = []
        choices = [
            (f"Bot {name}{f' {cycle + 1}' if cycle else ''}", i % 8)
            for cycle in range(3)
            for i, name in enumerate(BOT_NAMES)
        ]
        for seat in seats:
            if seat.name is not None:
                name = seat.name
                avatar = sum(name.encode()) % 8
            else:
                choice = next((item for item in choices if item[0].casefold() not in used), None)
                if choice is None:
                    raise HTTPException(422, "This room already has the maximum number of bots.")
                name, avatar = choice
                used.add(name.casefold())
            bot_id = "bot:" + uuid4().hex
            self.repo.add(Profile(id=bot_id, name=name, avatar=avatar))
            self.repo.flush()
            self.repo.add(
                Member(
                    room_id=room.id, user_id=bot_id, is_bot=True, ready=True, seated=True,
                    bot_level=seat.level,
                )
            )
            added.append(bot_id)
        self.repo.flush()
        return added

    @staticmethod
    def _free_name(name: str, used: set[str]) -> None:
        if name.casefold() in used:
            raise HTTPException(422, f"Someone at this table is already called {name}.")

    def _connected(self, room_id: str, match: Match) -> bool:
        available = {
            m.user_id
            for m, _ in self.repo.members(room_id)
            if m.is_bot or time.time() - m.seen_at < 45
        }
        return set(match.participants) <= available

    def _apply_action(
        self,
        room: Room,
        match: Match,
        player_id: str,
        action: Action,
        action_id: str,
        fingerprint: str,
    ) -> None:
        engine = ENGINES[match.game_id]
        before_views = {p: engine.project_view(match.state, p) for p in match.participants}
        cue = (
            public_action(before_views[player_id], player_id, action, match.version + 1)
            if match.game_id in PUBLIC_ACTIONS else None
        )
        try:
            match.state = engine.apply_action(match.state, player_id, action)
        except RuleError as error:
            raise HTTPException(422, str(error)) from error
        after_views = {p: engine.project_view(match.state, p) for p in match.participants}
        event = public_move(before_views, after_views, player_id, action, match.version + 1)
        match_bots = [
            member
            for member, _ in self.repo.members(room.id)
            if member.is_bot and member.user_id in match.participants
        ]
        observing_bots = match_bots if match.game_id in {"trio", "flip-7"} else []
        if observing_bots:
            from app.bots import observe_view

            memories = dict(match.bot_memory)
            for member in observing_bots:
                view = after_views[member.user_id]
                memory = observe_view(view, member.user_id, self._bot_memory(match, member.user_id))
                if len(json.dumps(memory, allow_nan=False)) > 16384:
                    raise HTTPException(
                        503, "This bot could not finish its move. Please try again."
                    )
                memories[member.user_id] = memory
            match.bot_memory = memories
        match.version += 1
        # Reviews and fresh UNO calls get time to be read or answered before a bot acts.
        match.bot_due_at = time.time() + bot_delay(
            engine, match.state, [m for m in match_bots if m.seated], BOT_DELAY_SECONDS
        )
        room.revision += 1
        if match.state["phase"] == "finished":
            view = after_views[player_id]
            match.result = {
                "winners": view.winners,
                "scores": {p.id: p.score for p in view.players},
            }
            room.status = "finished"
            self._seat_saved(room)
        self.repo.add(
            Receipt(
                match_id=match.id,
                action_id=action_id,
                actor_id=player_id,
                fingerprint=fingerprint,
                response={"committedVersion": match.version,
                          **({"public_action": cue} if cue else {}),
                          **({"public_move": event.model_dump()} if event else {})},
            )
        )
        self.repo.flush()

    @staticmethod
    def _bot_memory(match: Match, bot_id: str) -> dict:
        saved = match.bot_memory.get(bot_id)
        # Independent private randomness keeps hidden party choices unpredictable
        # from public identifiers without sharing the engine's shuffle seed.
        return saved if saved is not None else {"seed": secrets.randbits(128)}

    def create(self, actor: Identity, data: CreateRoom) -> RoomView:
        self._rate(actor, "create", 12, 3600)
        with self.session.begin():
            room = self.create_in_transaction(actor, data)
            return room_view(self.repo, room, actor.id, self.cipher)

    def view(self, room: Room, user_id: str) -> RoomView:
        return room_view(self.repo, room, user_id, self.cipher)

    def create_in_transaction(
        self, actor: Identity, data: CreateRoom, *, parent_id: str | None = None,
        slot: int | None = None,
    ) -> Room:
        """Create the room, its host and any bots inside the caller's open transaction.

        The lounge uses this to create a room and claim its table atomically; the
        caller spends the `create` rate first.
        """
        values = self._settings(data.game_id, data.capacity, data.settings)
        if parent_id is None:
            self.repo.save_profile(actor.id, data.name, data.avatar)
        token, hashed = invite()
        room = Room(
            id=str(uuid4()),
            name=data.room_name.strip() or "Game night",
            # Solo and party-only tables take no six-digit number.
            code=self._fresh_code(
                retired=parent_id is not None or ENGINES[data.game_id].manifest.play_mode == "solo",
            ),
            parent_party_id=parent_id, party_slot=slot, watchable=parent_id is None,
            owner_id=actor.id,
            game_id=data.game_id,
            capacity=data.capacity,
            settings=values,
            invite_hash=hashed,
            invite_ciphertext=self.cipher.encrypt(token.encode()).decode(),
        )
        if parent_id is not None and (party := self.repo.room(parent_id)):
            # The same people sit down here.
            room.was_listed = party.met_strangers
        self.repo.add(room)
        self.repo.flush()
        # Choosing an adult edition is the host's own 18+ confirmation (the
        # client asks them to confirm everyone in the room is an adult first).
        confirmed = time.time() if adult_room(data.game_id, values) else None
        # Ready by default: whoever makes or joins a table is in; anyone can step back with Not ready.
        self.repo.add(Member(
            room_id=room.id, user_id=actor.id, ready=not data.party_hangout,
            seated=not data.party_hangout, adult_confirmed_at=confirmed,
        ))
        self.repo.flush()
        if data.party_zone is not None:
            self._party_host(actor, room, data.party_zone)
            room.party_zone, room.party_hangout = data.party_zone, data.party_hangout
            room.party_limit, room.party_access = data.party_limit, data.party_access
            self.repo.flush()
        seats = data.bot_seats if data.bot_seats is not None else [BotSeat()] * data.bots
        if seats:
            self._add_bots(room, seats)
        return room

    def quick_play(self, actor: Identity, game_id: str, data: QuickPlay) -> RoomView:
        """Create and start once; a lost response can safely repeat this same intent."""
        from app.bots import supports_bots

        self._rate(actor, "quick-play")
        engine = ENGINES.get(game_id)
        if engine is None or not (
            engine.manifest.play_mode == "solo" or supports_bots(game_id)
        ):
            raise HTTPException(422, "Choose a game that supports solo play or bots.")
        manifest = engine.manifest
        minimum_bots = 0 if manifest.play_mode == "solo" else max(1, manifest.min_players - 1)
        maximum_bots = manifest.max_players - 1
        bot_count = minimum_bots if data.bot_count is None else data.bot_count
        if not minimum_bots <= bot_count <= maximum_bots:
            raise HTTPException(422, "Choose a supported number of bots for this game.")
        capacity = bot_count + 1
        values = self._settings(game_id, capacity, {})
        # Bind both IDs to the authenticated actor, independently of the URL's game.
        # One intent cannot open another actor's session or be reused for a new game.
        room_id = str(uuid5(QUICK_PLAY_NAMESPACE, f"{actor.id}:{data.request_id}"))
        match_id = str(uuid5(QUICK_PLAY_NAMESPACE, f"{room_id}:first-match"))
        with self.session.begin():
            self.repo.lock_quick_play(room_id)
            existing = self.repo.room(room_id, lock=True)
            if existing is not None:
                if existing.owner_id != actor.id:
                    raise HTTPException(404, "This game is unavailable.")
                if existing.status == "closed":
                    raise HTTPException(410, "This game has ended. Start a new game.")
                self._room(room_id, actor)
                if existing.game_id != game_id or existing.match_id != match_id:
                    raise HTTPException(409, "This start belongs to an earlier game.")
                if existing.capacity != capacity:
                    raise HTTPException(409, "This start used a different number of bots.")
                return room_view(self.repo, existing, actor.id, self.cipher)

            # Retries have their own request throttle above; only a new committed
            # launch consumes the existing room-creation and start allowances.
            if self.repo.rate(actor.id + ":create", 3600) > 12:
                raise HTTPException(429, "Please slow down and try again shortly.")
            if self.repo.rate(actor.id + ":start", 60) > 20:
                raise HTTPException(429, "Please slow down and try again shortly.")
            profile = self.repo.ensure_player(actor.id, "Guest")
            token, hashed = invite()
            room = Room(
                id=room_id, name=f"{profile.name}'s {manifest.name}"[:60],
                code=self._fresh_code(retired=manifest.play_mode == "solo"),
                owner_id=actor.id, game_id=game_id,
                capacity=capacity, settings=values, invite_hash=hashed,
                invite_ciphertext=self.cipher.encrypt(token.encode()).decode(),
            )
            self.repo.add(room)
            self.repo.flush()
            self.repo.add(Member(room_id=room.id, user_id=actor.id, ready=True))
            self.repo.flush()
            if bot_count:
                self._add_bots(room, [BotSeat()] * bot_count)
            self._start_match(room, match_id=match_id)
            return room_view(self.repo, room, actor.id, self.cipher)

    def _party_access(self, actor: Identity, room: Room, zone: str, now: float) -> set[str]:
        if not lounge_open_to(actor):
            raise HTTPException(403, PARTY_UNAVAILABLE)
        excluded = self.repo.party_exclusions(room, zone, actor.id, now)
        if actor.id in excluded or room.owner_id in excluded:
            raise HTTPException(403, PARTY_UNAVAILABLE)
        return excluded

    def _party_host(self, actor: Identity, room: Room, zone: str) -> None:
        if room.parent_party_id:
            raise HTTPException(409, "This table already belongs to a party.")
        if room.listed_at is not None:
            raise HTTPException(409, "Unlist the room before starting a private party.")
        if zone_of(room.game_id) is None:
            raise HTTPException(409, "Choose a multiplayer game to host a private party.")
        # An existing party may pass to a guest. They retain control of the
        # door and can always end it, but cannot open another destination.
        if actor.anonymous and room.party_zone != zone:
            raise HTTPException(403, "Link your account to host a private party.")
        self._party_access(actor, room, zone, time.time())
        host = self._member(room.id, actor.id)
        if held_back(room.game_id, room.settings, host.adult_confirmed_at, host.is_bot):
            raise HTTPException(403, REFUSED)

    def set_party(self, actor: Identity, room_id: str, data: PartySettings) -> RoomView:
        """The room row serializes the door, public listing and membership changes."""
        self._rate(actor, "party-settings", 20)
        with revocations() as revoked, self.session.begin():
            room = self._room(room_id, actor, lock=True, host=True)
            if room.status == "closed":
                raise HTTPException(409, "This room has closed.")
            if room.parent_party_id:
                raise HTTPException(409, "Manage the party from its main table.")
            if data.zone is not None:
                self._party_host(actor, room, data.zone)
            elif room.party_zone:
                tables = self.repo.party_tables(room.id, lock=True)
                if any(table.status == "playing" for table in tables):
                    raise HTTPException(409, "Finish the other games before ending the party.")
                for table in tables:
                    self._retire_table(table)
                if room.party_hangout:
                    # A gathering with no game cannot leave behind an ordinary open lobby.
                    for member, _ in self.repo.members(room.id):
                        member.active = member.ready = member.seated = False
                    self._close(room, revoked)
                    room.revision += 1
                    self.repo.flush()
                    return room_view(self.repo, room, actor.id, self.cipher)
                if room.party_access != "link" or room.party_limit != ROOM_MEMBERS:
                    # Old guests must never use the restricted link to enter a newly open game.
                    self._replace_invite(room)
                    self.repo.delete_room_invites(room.id)
                self._reset_door(room)
            locked = data.locked if data.zone is not None else False
            policy_changed = False
            doors = [
                space for space in (room.party_doors if data.doors is None else data.doors)
                if space != data.zone
            ] if data.zone is not None else []
            for space in doors:
                if space not in room.party_doors:
                    self._party_host(actor, room, space)
            if data.zone is not None:
                if data.party_limit is not None and data.party_limit != room.party_limit:
                    if len(self.repo.members(room.id)) > data.party_limit:
                        raise HTTPException(409, "The limit must include everyone already here.")
                    room.party_limit = data.party_limit
                    policy_changed = True
                if data.party_access is not None and data.party_access != room.party_access:
                    # Invitations from a previous policy must not grant unintended access.
                    self.repo.delete_room_invites(room.id)
                    if data.party_access == "link":
                        # Previously restricted links may have reached people the host declined.
                        self._replace_invite(room)
                    else:
                        room.party_requests = {}
                    room.party_access = data.party_access
                    policy_changed = True
            if (
                room.party_zone != data.zone or room.party_locked != locked or policy_changed
                or room.party_doors != doors
            ):
                if room.party_zone != data.zone:
                    revoked.extend(self.repo.clear_party(room))
                elif closed := set(room.party_doors) - set(doors):
                    revoked.extend(self.repo.clear_party(room, spaces=closed))
                room.party_zone, room.party_locked, room.party_doors = data.zone, locked, doors
                room.house_tables = tables_in(room.house_tables, *party_spaces(room))
                room.revision += 1
                self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def _party_guest(
        self, actor: Identity, room_id: str, zone: str | None, *, lock: bool = False,
    ) -> tuple[Room, Member]:
        room = self.repo.room(room_id, lock=True) if lock else self.repo.party_room(room_id)
        member = self.repo.member(room_id, actor.id)
        if not room or not member or not member.active or member.is_bot:
            raise HTTPException(404, PARTY_UNAVAILABLE)
        if zone is None and not room.party_zone:
            raise HTTPException(404, PARTY_UNAVAILABLE)
        if room.status == "closed" or not room.party_zone or (zone and zone not in party_spaces(room)):
            raise HTTPException(409, "The party changed. Return to your room.")
        if held_back(room.game_id, room.settings, member.adult_confirmed_at, member.is_bot):
            raise HTTPException(403, REFUSED)
        return room, member

    def _party_table_views(self, parent: Room, user_id: str) -> list[PartyTableView]:
        rows = self.repo.party_table_counts(parent.id, user_id)
        away = any(table.parent_party_id and active for table, _, active, _ in rows)
        return [
            PartyTableView(
                id=table.id, slot=table.party_slot or 0, game_id=table.game_id,
                capacity=table.capacity, seated=count, status=table.status,
                joined=active if table.parent_party_id else not away,
                my_seat=seated and (bool(table.parent_party_id) or not away),
                can_close=(
                    table.parent_party_id is not None and table.status != "playing"
                    and user_id in (parent.owner_id, table.owner_id)
                ),
            )
            for table, count, active, seated in rows
            if table.parent_party_id or not parent.party_hangout
        ]

    def _retire_table(self, table: Room) -> None:
        """Retire the room permanently. Only the last human leaving can end a live game."""
        assert table.parent_party_id and not table.party_zone
        if table.status == "playing" and (match := self.repo.match(table.match_id)):
            match.result = {"abandoned": True, "winners": [], "scores": {}}
        for member, _ in self.repo.members(table.id):
            member.active = member.seated = member.ready = False
        table.starting_at = None
        table.revision += 1
        self._close(table, [])
        self.repo.flush()

    def _depart_table(self, table: Room, user_id: str, *, switching: bool = False) -> None:
        """Release one extra table. The main room's membership stays independent."""
        member = self.repo.member(table.id, user_id)
        leaving = bool(member and member.active)
        if not leaving and table.owner_id != user_id:
            return
        match = self.repo.match(table.match_id) if table.status == "playing" else None
        if switching and match and user_id in match.participants:
            raise HTTPException(409, "Finish your game or leave its seat before switching tables.")
        if member and member.active:
            member.active = member.seated = member.ready = False
            table.starting_at = None
            self.repo.flush()
        humans = [m for m, _ in self.repo.members(table.id) if not m.is_bot]
        if not humans and not switching:
            self._retire_table(table)
            return
        if not leaving:
            return
        if match and user_id in match.participants:
            self._release_seat(table, match, user_id)
        if humans and table.owner_id == user_id:
            table.owner_id = max(humans, key=lambda m: (m.seated, m.seen_at)).user_id
        # A host can lay out several games before anyone arrives. Switching leaves
        # an empty lobby available, with hosting handed to its first entrant.
        table.revision += 1
        self.repo.flush()

    def _leave_children(self, parent: Room, user_id: str) -> None:
        for table in self.repo.party_tables(parent.id, lock=True):
            self._depart_table(table, user_id)

    def _switch_party_table(
        self, parent: Room, member: Member, tables: list[Room], destination: str | None,
    ) -> None:
        """All transitions hold the exclusive root lock, then the children in ID order."""
        for other in tables:
            if other.id != destination:
                self._depart_table(other, member.user_id, switching=True)
        if destination != parent.id:
            # A guest may have rejoined an ordinary running room as a spectator
            # before the host opened this party. Their original turn still counts.
            match = self.repo.match(parent.match_id) if parent.status == "playing" else None
            if parent.status == "playing" and (
                member.seated or match and member.user_id in match.participants
            ):
                raise HTTPException(409, "Finish your game or leave its seat before switching tables.")
            if member.seated:
                parent.starting_at = None
            member.seated = member.ready = False
        elif not member.seated and parent.status != "playing":
            # Returning to a full table joins as a spectator. Never evict another player.
            count = sum(m.seated for m, _ in self.repo.members(parent.id))
            if count < parent.capacity:
                member.seated = member.ready = True
                parent.starting_at = None
        member.seen_at = time.time()
        parent.revision += 1
        self.repo.flush()

    def open_party_table(
        self, actor: Identity, room_id: str, data: PartyTableOpen,
    ) -> RoomView:
        self._rate(actor, "create", 12, 3600)
        with self.session.begin():
            parent, member = self._party_guest(actor, room_id, data.zone, lock=True)
            self._party_access(actor, parent, data.zone, time.time())
            tables = self.repo.party_tables(parent.id, lock=True)
            if any(table.party_slot == data.slot for table in tables):
                raise HTTPException(409, "Someone has already opened this table.")
            if zone_of(data.game_id) is None:
                raise HTTPException(422, "Choose a multiplayer game for this table.")
            if data.slot == 0:
                if not parent.party_hangout:
                    raise HTTPException(422, "The main table already has a game.")
                if parent.owner_id != actor.id:
                    raise HTTPException(403, "Only the party host can open the main table.")
                values = self._settings(data.game_id, data.capacity, {})
                if adult_room(data.game_id, values):
                    raise HTTPException(422, "Choose a game for everyone.")
                parent.game_id, parent.capacity, parent.settings = data.game_id, data.capacity, values
                parent.party_hangout = False
                self._switch_party_table(parent, member, tables, parent.id)
                return room_view(self.repo, parent, actor.id, self.cipher)
            profile = self.repo.profile(actor.id)
            if profile is None:
                raise HTTPException(404, PARTY_UNAVAILABLE)
            self._switch_party_table(parent, member, tables, None)
            room = self.create_in_transaction(
                actor, CreateRoom(
                    name=profile.name, avatar=profile.avatar, game_id=data.game_id,
                    capacity=data.capacity, room_name=f"Table {data.slot + 1}",
                ),
                parent_id=parent.id, slot=data.slot,
            )
            return room_view(self.repo, room, actor.id, self.cipher)

    def join_party_table(
        self, actor: Identity, room_id: str, table_id: str, data: PartyTableVisit,
    ) -> RoomView:
        self._rate(actor, "join", 30)
        with self.session.begin():
            parent, member = self._party_guest(actor, room_id, data.zone, lock=True)
            excluded = self._party_access(actor, parent, data.zone, time.time())
            tables = self.repo.party_tables(parent.id, lock=True)
            table = next((t for t in [parent, *tables] if t.id == table_id), None)
            if table is None:
                raise HTTPException(404, "This table is no longer available.")
            if parent.party_hangout and table_id == parent.id:
                raise HTTPException(409, PICK_FIRST)
            self._switch_party_table(parent, member, tables, table_id)
            if table.id != parent.id:
                humans = [m for m, _ in self.repo.members(table_id) if not m.is_bot]
                if any(m.user_id in excluded for m in humans):
                    raise HTTPException(403, "This table is unavailable.")
                self._enter(table, actor, parent_id=parent.id)
                if not humans:
                    table.owner_id = actor.id
                    self.repo.flush()
            return room_view(self.repo, table, actor.id, self.cipher)

    def close_party_table(
        self, actor: Identity, room_id: str, table_id: str, data: PartyTableVisit,
    ) -> None:
        self._rate(actor, "manage", 30)
        with self.session.begin():
            parent, _ = self._party_guest(actor, room_id, data.zone, lock=True)
            self._party_access(actor, parent, data.zone, time.time())
            tables = self.repo.party_tables(parent.id, lock=True)
            table = next((t for t in tables if t.id == table_id), None)
            if table is None:
                raise HTTPException(404, "This table is no longer available.")
            if actor.id not in (parent.owner_id, table.owner_id):
                raise HTTPException(403, "Only the party or table host can close this table.")
            if table.status == "playing":
                raise HTTPException(409, "Finish this game before closing the table.")
            self._retire_table(table)
            parent.revision += 1

    def _circle_floor(
        self, room: Room, rows: list[tuple[Member, Profile, PartyPresence]],
        excluded: set[str], now: float,
    ) -> CircleFloor:
        entries = {
            member.user_id: entry for member, _, entry in rows
            if member.user_id not in excluded and not held_back(
                room.game_id, room.settings, member.adult_confirmed_at, member.is_bot
            ) and lounge_open_to(Identity(member.user_id, False))
        }
        return CircleFloor(entries, self.repo.circle_blocks(list(entries)), now, settings().app_secret)

    def _locked_circles(
        self, actor: Identity, room_id: str, zone: PartyZone,
    ) -> tuple[Room, CircleFloor]:
        # Lock membership before the same sorted user locks taken by moderation.
        # Keep the full party here. Filtering other circles by the actor's blocks
        # would let a bystander dismantle an unrelated group during repair.
        room, _ = self._party_guest(actor, room_id, zone, lock=True)
        self.repo.lock_voice(*(m.user_id for m, _ in self.repo.members(room.id) if not m.is_bot))
        now = time.time()
        self._party_access(actor, room, zone, now)
        rows = self.repo.party_people(room.id, now - PARTY_VISIBLE)
        excluded = self.repo.party_exclusions(room, zone, room.owner_id, now)
        return room, self._circle_floor(room, rows, excluded, now)

    @staticmethod
    def _standing_in(room: Room, entry: PartyPresence) -> PartyZone:
        assert room.party_zone
        return entry.annex or room.party_zone

    @classmethod
    def _reset_circle_voice(
        cls, room: Room, floor: CircleFloor, changed: set[str], revoked: list[VoiceRemoval],
    ) -> None:
        """End each voice whose audience is no longer the one its guest agreed to.

        Walking in and out of an open circle keeps a floor voice: the same people nearby can hear it.
        """
        for uid in changed:
            entry = floor.entries[uid]
            if entry.voice_id and entry.voice_circle != floor.scope(uid):
                revoked.append(VoiceRemoval(
                    entry.room_id, cls._standing_in(room, entry), entry.voice_id, entry.voice_circle,
                ))
                entry.voice_id = entry.voice_seen_at = entry.voice_circle = None

    def enter_party_space(self, actor: Identity, room_id: str, data: PartyArrival) -> None:
        """Walk through a door. Nobody in the space you left can hear you or read your circle."""
        self._rate(actor, "party-enter", 30)
        with revocations() as revoked, self.session.begin():
            room, floor = self._locked_circles(actor, room_id, data.zone)
            assert room.party_zone
            now = time.time()
            annex = None if data.zone == room.party_zone else data.zone
            entry = self.repo.party_position(room_id, actor.id)
            if entry and entry.annex == annex and entry.seen_at > now - PARTY_VISIBLE:
                return
            if entry:
                left = self._standing_in(room, entry)
                if actor.id in floor.entries:
                    self._reset_circle_voice(room, floor, floor.depart(actor.id), revoked)
                if entry.voice_id:
                    revoked.append(VoiceRemoval(
                        room_id, self._standing_in(room, entry), entry.voice_id, entry.voice_circle,
                    ))
                entry.voice_id = entry.voice_seen_at = entry.voice_circle = None
                entry.circle_id = entry.circle_state = None
                entry.dance = entry.cue = entry.cue_id = entry.cue_at = entry.cue_to = None
                entry.annex, entry.x, entry.z, entry.seen_at = annex, data.x, data.z, now
                if left != data.zone and tables_in(room.house_tables, left):
                    self.repo.flush()
                    rows = self.repo.party_people(room.id, now - PARTY_VISIBLE)
                    room.house_tables = self._house(room, left, rows, now).saved()
            else:
                self.repo.add(PartyPresence(
                    room_id=room.id, user_id=actor.id, annex=annex, x=data.x, z=data.z, seen_at=now,
                ))
            self.repo.flush()
            others = [uid for uid in floor.entries if uid != actor.id]
            if others:
                self.repo.notify_party_change(room.id, room.party_zone, actor.id, others)

    def _house(
        self, room: Room, zone: PartyZone, rows: list[tuple[Member, Profile, PartyPresence]],
        now: float,
    ) -> HouseTables:
        """One space's tables as they stand now, for the people standing in it."""
        present = {
            member.user_id for member, _, entry in rows
            if self._standing_in(room, entry) == zone and not held_back(
                room.game_id, room.settings, member.adult_confirmed_at, member.is_bot
            )
        }
        blocked = self.repo.circle_blocks(list(present)) if room.house_tables else set()
        return HouseTables(zone, room.house_tables, present, blocked, now)

    def play_house_table(
        self, actor: Identity, room_id: str, data: HouseAction,
    ) -> HouseTableView | None:
        """Sit, throw or stand up. The server decides where every shot lands."""
        self._rate(actor, "house-table", 90)
        with self.session.begin():
            room, _ = self._party_guest(actor, room_id, None, lock=True)
            now = time.time()
            entry = self.repo.party_position(room_id, actor.id)
            zone = self._standing_in(room, entry) if entry else room.party_zone
            assert zone
            excluded = self._party_access(actor, room, zone, now)
            rows = self.repo.party_people(room.id, now - PARTY_VISIBLE)
            house = self._house(room, zone, rows, now)
            house.act(actor.id, data)
            room.house_tables = house.saved()
            self.repo.flush()
            table = house.tables.get(data.table)
            at_table = {*table["seats"], *table["queue"]} if table else set()
            # A throw wakes the people in the game. Anything else is news for the whole house.
            told = [
                uid for uid in (at_table if data.action == "shoot" else house.present)
                if uid and uid != actor.id and lounge_open_to(Identity(uid, False))
            ]
            if told:
                assert room.party_zone
                self.repo.notify_party_change(room.id, room.party_zone, actor.id, sorted(told))
            return house.view(data.table, house.present - excluded)

    def _run_views(self, room: Room, viewer: str, excluded: set[str], now: float) -> list[PartyRun]:
        if not room.arcade_runs:
            return []
        names = self.repo.run_people(room.id, now - SEEN_SECONDS)
        return [
            PartyRun(id=run["id"], playing=run["playing"], seats=[PartyRunSeat(**s) for s in seats])
            for run in room.arcade_runs if (seats := seats_for(run, viewer, names, excluded))
        ]

    def party_run(
        self, actor: Identity, room_id: str, data: PartyRunAction,
    ) -> PartyRunGrant | None:
        """Who plays Last Local with whom. The game never passes through here, only the passes."""
        self._rate(actor, "party-run", 30)
        entering = data.action in ("open", "join")
        if entering and not runs_available():
            raise HTTPException(409, "Team runs are switched off right now.")
        with revocations() as revoked, self.session.begin():
            room, _ = self._party_guest(actor, room_id, data.zone, lock=True)
            now = time.time()
            excluded = set() if data.action == "leave" else (
                self._party_access(actor, room, data.zone, now)
            )
            runs = self.repo.settle_runs(room, now, actor.id)
            run_id, run = str(data.run_id), None
            if data.action == "open":
                run = runs.open(actor.id)
            elif data.action == "join":
                run = runs.join(actor.id, run_id)
            elif data.action == "leave":
                runs.give_up(actor.id, run_id, str(data.link))
            else:
                runs.mark(actor.id, run_id, data.action == "play")
            revoked.extend(runs.revoked)
            room.arcade_runs = runs.runs
            self.repo.flush()
            told = sorted(
                guest.user_id for guest, _, _ in self.repo.party_people(room.id, now - PARTY_VISIBLE)
                if guest.user_id != actor.id and lounge_open_to(Identity(guest.user_id, False))
            )
            if told:
                assert room.party_zone
                self.repo.notify_party_change(room.id, room.party_zone, actor.id, told)
            if run is None:
                return None
            view = next(
                (v for v in self._run_views(room, actor.id, excluded, now) if v.id == run["id"]), None,
            )
            if view is None:
                raise HTTPException(409, "Return to the party and try again.")
            link = pass_of(run, actor.id)
            url, token = run_grant(room.id, run["id"], link)
            return PartyRunGrant(url=url, token=token, link=link, run=view)

    def party_circle(
        self, actor: Identity, room_id: str, data: PartyCircleAction,
    ) -> PartyCircleView:
        if data.action == "invite":
            self._rate(actor, "circle-invite", 10)
        elif data.action == "send":
            self._rate(actor, "circle-note", 30)
        else:
            self._rate(actor, "circle-choice", 60)
        with revocations() as revoked, self.session.begin():
            room, floor = self._locked_circles(actor, room_id, data.zone)
            entry = floor.entries.get(actor.id)
            if entry and self._standing_in(room, entry) != data.zone:
                raise HTTPException(409, ELSEWHERE)
            changed = floor.change(actor.id, data)
            self._reset_circle_voice(room, floor, changed, revoked)
            return floor.view(actor.id)

    def join_party_voice(
        self, actor: Identity, room_id: str, data: PartyVoiceJoin,
    ) -> PartyVoiceGrant:
        self._rate(actor, "party-voice-join", 10)
        if not data.confirmed_adult or not voice_available(actor):
            raise HTTPException(403, "Voice is unavailable for this session.")
        with revocations() as revoked, self.session.begin():
            room, floor = self._locked_circles(actor, room_id, data.zone)
            self._reset_circle_voice(room, floor, floor.repair(), revoked)
            entry = floor.entries.get(actor.id)
            if not entry:
                raise HTTPException(409, "Return to the party before joining voice.")
            if self._standing_in(room, entry) != data.zone:
                raise HTTPException(409, ELSEWHERE)
            scope = str(data.circle_id) if data.circle_id else None
            if floor.scope(actor.id) != scope:
                raise HTTPException(409, "Your audience changed. Check who’s here and rejoin.")
            if entry.voice_id:
                revoked.append(VoiceRemoval(room_id, data.zone, entry.voice_id, entry.voice_circle))
            entry.voice_id, entry.voice_seen_at = str(uuid4()), time.time()
            entry.voice_circle = scope
            return voice_grant(room_id, data.zone, entry.voice_id, scope)

    def leave_party_voice(
        self, actor: Identity, room_id: str, data: PartyVoiceLeave,
    ) -> None:
        self._rate(actor, "party-voice-leave", 30)
        with revocations() as revoked, self.session.begin():
            # Always allow withdrawal, including after account/flag changes.
            # A stale, absent or foreign lease receives the same empty result.
            room = self.repo.party_room(room_id)
            if room and data.zone in party_spaces(room):
                entry = self.repo.party_position(room_id, actor.id)
                if (
                    entry and entry.voice_id == str(data.voice_id)
                    and self._standing_in(room, entry) == data.zone
                ):
                    revoked.append(
                        VoiceRemoval(room_id, data.zone, entry.voice_id, entry.voice_circle),
                    )
                    entry.voice_id = entry.voice_seen_at = entry.voice_circle = None

    def party_pulse(self, actor: Identity, room_id: str, data: PartyPulse) -> PartyView:
        """Move within one private room. No match, ticket or public topic is read or written."""
        self._rate(actor, "party-pulse", 66)
        view, broken = self._party_pulse(actor, room_id, data)
        if broken:
            view.circle = self._mend_circle(actor, room_id, data.zone)
        return view

    def _mend_circle(self, actor: Identity, room_id: str, zone: PartyZone) -> PartyCircleView:
        """Someone's phone locked or they sat down to play. Whoever is left goes on talking."""
        with revocations() as revoked, self.session.begin():
            room, floor = self._locked_circles(actor, room_id, zone)
            self._reset_circle_voice(room, floor, floor.repair(), revoked)
            return floor.view(actor.id)

    def _party_pulse(
        self, actor: Identity, room_id: str, data: PartyPulse,
    ) -> tuple[PartyView, bool]:
        with revocations() as revoked, self.session.begin():
            room, member = self._party_guest(actor, room_id, data.zone)
            if data.cue == "gather" and room.owner_id != actor.id:
                raise HTTPException(403, "Only the host can call everyone over.")
            now = time.time()
            excluded = self._party_access(actor, room, data.zone, now)
            if now - member.seen_at >= PARTY_VISIBLE:
                member.seen_at = now
                self.repo.flush()
            cutoff = now - PARTY_VISIBLE
            available = voice_available(actor)
            voice_cutoff = now - VOICE_SECONDS
            if settings().party_voice_enabled:
                revoked.extend(self.repo.evict_party_voice(room_id, expired_by=voice_cutoff))
            voice_id = str(data.voice_id) if data.voice_id else None
            assert room.party_zone
            annex = None if data.zone == room.party_zone else data.zone
            change = self.repo.record_party_position(PartyPresence(
                room_id=room.id, user_id=actor.id, seen_at=now, annex=annex, x=data.x, z=data.z,
                held=data.held, dance=data.dance, cue=data.cue,
                cue_id=str(uuid4()) if data.cue else None,
                cue_at=now if data.cue else None,
                cue_to=str(data.cue_to) if data.cue == "wave" and data.cue_to else None,
            ), cutoff, voice_id=voice_id, voice_cutoff=voice_cutoff)
            people: list[PartyGuest] = []
            elsewhere: list[PartyElsewhere] = []
            nearby: list[PartyVoicePeer] = []
            consent = False
            rows = self.repo.party_people(room.id, cutoff)
            if any(guest.user_id == actor.id and pose.annex != annex for guest, _, pose in rows):
                raise HTTPException(409, ELSEWHERE)
            # A delayed pulse may have lost the write race. Voice distance
            # must follow the accepted pose, never the rejected coordinates.
            origin = (
                next((pose for guest, _, pose in rows if guest.user_id == actor.id), None)
                if voice_id else None
            )
            circle = PartyCircleView()
            floor = None
            if any(entry.circle_id for _, _, entry in rows):
                floor = self._circle_floor(room, rows, excluded, now)
                circle = floor.view(actor.id)
            # An open circle talks on the floor, so only a closed one narrows who can hear.
            private = None if circle.open else circle.id
            question = AnswerFloor(room.party_question, now) if room.party_question else None
            if question and data.answer:
                self._keep_answer(question, member, data.answer)
            for guest, profile, entry in rows:
                if guest.user_id in excluded or held_back(
                    room.game_id, room.settings, guest.adult_confirmed_at, guest.is_bot
                ):
                    continue
                active = (
                    entry.cue_at is not None and entry.cue_at > now - PARTY_CUE
                    and (entry.cue != "gather" or room.owner_id == guest.user_id)
                )
                if entry.annex != annex:
                    elsewhere.append(PartyElsewhere(
                        id=profile.id, name=profile.name, avatar=profile.avatar,
                        frame=worn_frame(profile.cosmetics), photo=photo_for(profile, room.met_strangers),
                        zone=self._standing_in(room, entry),
                        calling=entry.cue_id if active and entry.cue == "gather" else None,
                    ))
                    continue
                if (
                    voice_id and origin and entry.voice_id and entry.voice_seen_at is not None
                    and entry.voice_seen_at > voice_cutoff
                ):
                    if guest.user_id == actor.id and entry.voice_id == voice_id:
                        if available and entry.voice_circle == private:
                            entry.voice_seen_at = max(entry.voice_seen_at, now)
                            consent = True
                        else:
                            revoked.append(
                                VoiceRemoval(room_id, data.zone, entry.voice_id, entry.voice_circle),
                            )
                            entry.voice_id = entry.voice_seen_at = entry.voice_circle = None
                    elif (
                        guest.user_id != actor.id
                        and entry.voice_circle == private
                        and (
                            guest.user_id in circle.member_ids if private
                            else within_hearing(data.zone, entry.x, entry.z, origin.x, origin.z)
                        )
                        and lounge_open_to(Identity(guest.user_id, False))
                    ):
                        nearby.append(PartyVoicePeer(user_id=guest.user_id, voice_id=entry.voice_id))
                people.append(PartyGuest(
                    id=profile.id, name=profile.name, avatar=profile.avatar,
                    frame=worn_frame(profile.cosmetics), photo=photo_for(profile, room.met_strangers),
                    x=entry.x, z=entry.z, held=entry.held,
                    dance=entry.dance, cue=entry.cue if active else None,
                    cue_id=entry.cue_id if active else None,
                    cue_for_you=active and entry.cue_to == actor.id,
                ))
            # A hint asks for another authorized snapshot. An ordinary refresh
            # must never bounce back into another guest's refresh.
            if change and len(people) + len(elsewhere) > 1:
                sender = next((person for person in people if person.id == actor.id), None)
                if sender:
                    eligible = [
                        person for person in people
                        if person.id != actor.id and lounge_open_to(Identity(person.id, False))
                    ]
                    if change == "motion":
                        eligible = motion_targets(sender, eligible, int(now))
                    recipients = [person.id for person in eligible]
                    if data.cue == "gather":
                        recipients += [
                            person.id for person in elsewhere
                            if lounge_open_to(Identity(person.id, False))
                        ]
                    if recipients:
                        # Hints are addressed to the party by its main space, wherever people stand.
                        self.repo.notify_party_change(room.id, room.party_zone, actor.id, recipients)
            # The tab can briefly reuse its own directory. Always check access,
            # people, voice and conversation state on every pulse.
            omit_tables = data.tables_revision == room.revision
            visible = {person.id for person in people}
            house = (
                self._house(room, data.zone, rows, now)
                if room.house_tables and data.zone in HOUSES else None
            )
            return PartyView(
                zone=data.zone, owner_id=room.owner_id, revision=room.revision, people=people,
                voice_available=available, voice_peers=nearby if consent else None,
                tables=[] if omit_tables else self._party_table_views(room, actor.id),
                tables_omitted=omit_tables, circle=circle,
                circles=floor.groups(visible) if floor else [],
                question=self._question_view(question, room, rows, actor.id, people, excluded, now),
                party_hangout=room.party_hangout,
                # One shared 16-beat cycle at 120 BPM. Send only the phase, after all queries.
                beat_ms=int(time.time() * 1000) % 8000,
                deck=self._party_deck(
                    room, {person.id for person in people} | {person.id for person in elsewhere},
                ),
                spaces=party_spaces(room) if room.party_doors else [], elsewhere=elsewhere,
                house=house.seating(visible) if house else [],
                house_table=house.view(data.table, visible) if house and data.table else None,
                runs=self._run_views(room, actor.id, excluded, now), runs_available=runs_available(),
            ), floor is not None and floor.broken(actor.id)

    def _keep_answer(self, question: AnswerFloor, member: Member, answer: PartyAnswer) -> None:
        """Only the question being asked right now takes an answer. A late or early one is dropped."""
        key = question.question_for(str(answer.round_id), answer.index)
        if key and member.party_answers.get(key) != answer.side:
            member.party_answers = {**member.party_answers, key: answer.side}
            self.repo.flush()

    def _question_view(
        self, question: AnswerFloor | None, room: Room,
        rows: list[tuple[Member, Profile, PartyPresence]], viewer: str, people: list[PartyGuest],
        excluded: set[str], now: float,
    ) -> PartyQuestionView | None:
        if question is None:
            return None
        answers = {member.user_id: member.party_answers for member, _, _ in rows}
        moment = question.moment()
        blocked: set[tuple[str, str]] = set()
        if moment and moment.phase == "end":
            answers, blocked = self._may_match(room, answers, now)
        view = question.view(viewer, room.owner_id, answers, [p.id for p in people], blocked)
        if view.match and view.match.user_id in excluded:
            view.match = None
        return view

    def _may_match(
        self, room: Room, answers: dict[str, dict[str, int]], now: float,
    ) -> tuple[dict[str, dict[str, int]], set[tuple[str, str]]]:
        """Who can be told about each other. One list for everyone, so both of a pair hear the same."""
        assert room.party_zone
        out = self.repo.party_exclusions(room, room.party_zone, room.owner_id, now)
        left = {user_id: given for user_id, given in answers.items() if user_id not in out}
        return left, self.repo.circle_blocks(list(left))

    def party_question(
        self, actor: Identity, room_id: str, data: PartyQuestionAction,
    ) -> PartyQuestionView:
        """Start, move on or end the icebreaker everybody is walking to."""
        self._rate(actor, "party-question", 30)
        with self.session.begin():
            room, _ = self._party_guest(actor, room_id, data.zone, lock=True)
            now = time.time()
            self._party_access(actor, room, data.zone, now)
            question = AnswerFloor(room.party_question, now)
            round_id = str(data.round_id)
            if data.action == "start":
                if question.start(actor.id, room.owner_id, random.SystemRandom()):
                    self.repo.forget_party_answers(room.id)
            elif data.action == "skip":
                question.skip(actor.id, room.owner_id, round_id, data.index or 0)
            elif data.action == "stop":
                question.stop(actor.id, room.owner_id, round_id)
            else:
                question.allow(actor.id, room.owner_id, data.action == "allow")
            room.party_question = question.saved
            self.repo.flush()
            others = sorted(
                guest.user_id for guest, _, _ in self.repo.party_people(room.id, now - PARTY_VISIBLE)
                if guest.user_id != actor.id and lounge_open_to(Identity(guest.user_id, False))
            )
            if others:
                assert room.party_zone
                self.repo.notify_party_change(room.id, room.party_zone, actor.id, others)
            return question.view(actor.id, room.owner_id, {}, [], set())

    def party_keepsake(self, actor: Identity, room_id: str) -> PartyKeepsake:
        """The night so far, for one guest to take home. Reading it changes nothing."""
        self._rate(actor, "party-keepsake", 20)
        with self.session.begin():
            ended = self.repo.party_room(room_id)
            if ended and not ended.party_zone and self.repo.member(room_id, actor.id):
                # Ending a party also empties it. This tells its guests apart from someone removed.
                raise HTTPException(410, "This party has ended.")
            room, member = self._party_guest(actor, room_id, None)
            assert room.party_zone
            now = time.time()
            excluded = self._party_access(actor, room, room.party_zone, now)
            came = set(self.repo.party_guests_so_far(room.id)) - excluded
            answers, blocked = self._may_match(room, {
                guest.user_id: guest.party_answers
                for guest, _, _ in self.repo.party_people(room.id, now - PARTY_VISIBLE)
            }, now)
            match = agreement(actor.id, answers, blocked, QUESTIONS, room.id)
            return PartyKeepsake(
                zone=room.party_zone, arrived_at=member.joined_at, came=len(came | {actor.id}),
                won=sum(
                    not result.get("abandoned") and actor.id in (result.get("winners") or [])
                    for result in self.repo.party_results(room.id)
                ),
                match=None if match and match.user_id in excluded else match,
            )

    @staticmethod
    def _party_deck(room: Room, present: set[str]) -> PartyDeck:
        assert room.party_zone
        record = room.party_record or OPENING_RECORD[room.party_zone]
        # A pick starts on a bar of the shared beat, so dancing and music always agree.
        started = (room.party_record_at or room.created_at) // RECORD_BAR * RECORD_BAR
        return PartyDeck(
            record=None if record == SILENCE else cast(PartyRecord, record),
            pick_id=str(int(room.party_record_at * 1000)) if room.party_record_at else "opening",
            by=room.party_record_by if room.party_record_by in present else None,
            elapsed_ms=int(max(0, time.time() - started) * 1000) % RECORD_CYCLE,
        )

    def choose_party_record(
        self, actor: Identity, room_id: str, data: PartyRecordChoice,
    ) -> PartyDeck:
        """Anyone at the party can put a record on. One row holds it, so everyone hears one DJ."""
        self._rate(actor, "party-record", 20)
        with self.session.begin():
            room, _ = self._party_guest(actor, room_id, data.zone, lock=True)
            now = time.time()
            excluded = self._party_access(actor, room, data.zone, now)
            present = {
                guest.user_id
                for guest, _, _ in self.repo.party_people(room.id, now - PARTY_VISIBLE)
                if guest.user_id not in excluded
            }
            if (
                room.party_record_by not in (None, actor.id) and room.owner_id != actor.id
                and room.party_record_by in present
                and now - (room.party_record_at or 0) < RECORD_HOLD
            ):
                raise HTTPException(409, "Someone just picked this one. Give it a moment.")
            room.party_record = data.record or SILENCE
            room.party_record_at, room.party_record_by = now, actor.id
            others = [uid for uid in present if uid != actor.id and lounge_open_to(Identity(uid, False))]
            if others:
                assert room.party_zone
                self.repo.notify_party_change(room.id, room.party_zone, actor.id, others)
            self.repo.flush()
            return self._party_deck(room, present | {actor.id})

    def _pending_invites(self, room: Room, now: float, replacing: str) -> int:
        """Explicit username invites and unconsumed approvals share one bounded budget."""
        approvals = sum(
            key.startswith(APPROVED) and key != APPROVED + replacing and expiry > now
            for key, expiry in room.party_requests.items()
        )
        return len(self.repo.room_invites(room.id)) + approvals

    @staticmethod
    def _clear_entry(room: Room, user_id: str, now: float) -> None:
        if room.party_requests:
            room.party_requests = {
                key: expiry for key, expiry in room.party_requests.items()
                if expiry > now and key not in (user_id, APPROVED + user_id)
            }

    def request_party_entry(self, actor: Identity, data: JoinRoom) -> None:
        """Ask the host using a valid invitation, without granting any room visibility."""
        self._rate(actor, "party-request", 10)
        self._check_wrong_invites(actor)
        try:
            with self.session.begin():
                room = self.repo.invite(data.invite)
                if (
                    room is None or room.status == "closed"
                    or not room.party_zone or room.party_access != "approval"
                ):
                    raise _WrongInvite
                if room.party_locked:
                    raise HTTPException(409, PARTY_LOCKED)
                now = time.time()
                self._party_access(actor, room, room.party_zone, now)
                member = self.repo.member(room.id, actor.id)
                if member and member.active or self.repo.room_invite(room.id, actor.id):
                    return
                if len(self.repo.members(room.id)) >= room.party_limit:
                    raise HTTPException(409, "This room is full.")
                waiting = {u: t for u, t in room.party_requests.items() if t > now}
                if actor.id in waiting or APPROVED + actor.id in waiting:
                    return
                if sum(not key.startswith(APPROVED) for key in waiting) >= MAX_PENDING_INVITES:
                    raise HTTPException(409, "The host has too many requests waiting. Try later.")
                self.repo.save_profile(actor.id, data.name, data.avatar)
                room.party_requests = {**waiting, actor.id: now + DOOR_TTL}
                room.revision += 1
        except _WrongInvite:
            raise self._wrong_invite(actor, "This invitation is unavailable.") from None

    def review_party_entry(
        self, actor: Identity, room_id: str, data: PartyEntryReview,
    ) -> RoomView:
        """Grant one visitor ten minutes to join. The normal join rechecks the door."""
        self._rate(actor, "party-review", 40)
        with self.session.begin():
            room = self._room(room_id, actor, lock=True, host=True)
            target, now = str(data.user_id), time.time()
            if (
                not room.party_zone or room.party_access != "approval"
                or room.party_requests.get(target, 0) <= now
            ):
                raise HTTPException(404, "This request is no longer waiting.")
            if data.approve:
                if room.party_locked:
                    raise HTTPException(409, PARTY_LOCKED)
                if target in self._party_access(actor, room, room.party_zone, now):
                    raise HTTPException(403, "This guest cannot enter the party.")
                if len(self.repo.members(room_id)) >= room.party_limit:
                    raise HTTPException(409, "This room is full.")
                if self._pending_invites(room, now, target) >= MAX_PENDING_INVITES:
                    raise HTTPException(409, "Please wait for an invitation to be answered.")
            self._clear_entry(room, target, now)
            if data.approve:
                room.party_requests = {**room.party_requests, APPROVED + target: now + DOOR_TTL}
            room.revision += 1
            self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def join(self, actor: Identity, data: JoinRoom) -> RoomView:
        self._rate(actor, "join", 30)
        self._check_wrong_invites(actor)
        try:
            with self.session.begin():
                room = self.repo.invite(data.invite)
                if room is None or room.status == "closed":
                    # A wrong code and a closed room get one answer and one count.
                    raise _WrongInvite
                self._enter(room, actor, data)
                return room_view(self.repo, room, actor.id, self.cipher)
        except _WrongInvite:
            raise self._wrong_invite(
                actor, "This invite is invalid or has been replaced."
            ) from None

    def _enter(
        self, room: Room, actor: Identity, profile: ProfileInput | None = None,
        *, parent_id: str | None = None,
    ) -> None:
        """Bring a person into a locked, open room: by code, link or accepted invitation."""
        # Every door (a code, the invite link, /r/<code>, an invitation) comes here.
        if room.parent_party_id != parent_id:
            raise HTTPException(404, PARTY_UNAVAILABLE)
        if self.repo.active_ban("room", room.id, actor.id, time.time()):
            raise HTTPException(403, ROOM_BANNED)
        members = self.repo.members(room.id)
        existing = self.repo.member(room.id, actor.id)
        returning = bool(existing and existing.active)
        if room.party_zone is not None and not returning:
            if room.party_locked:
                raise HTTPException(409, PARTY_LOCKED)
            self._party_access(actor, room, room.party_zone, time.time())
            if room.party_access != "link":
                pending = self.repo.room_invite(room.id, actor.id)
                approved = (
                    room.party_access == "approval"
                    and room.party_requests.get(APPROVED + actor.id, 0) > time.time()
                )
                if not approved and (not pending or pending.invited_by != room.owner_id):
                    if room.party_access == "approval":
                        raise HTTPException(403, ASK_HOST)
                    raise HTTPException(403, "This party is open only to people the host invited.")
        refusal = self._solo_refusal(room)
        if refusal and not returning:
            # A solo table has one seat and nothing public to watch; an invite
            # replaced or shared by mistake must not add a silent spectator.
            raise HTTPException(409, refusal)
        if len(members) >= room.party_limit and not returning:
            raise HTTPException(409, "This room is full.")
        if profile is not None:
            self.repo.save_profile(actor.id, profile.name, profile.avatar)
        seated = (
            not room.party_hangout and room.status != "playing"
            and sum(m.seated for m, _ in members) < room.capacity
        )
        if not room.party_hangout and room.status != "playing" and not seated and not returning:
            # Friends can replace a lobby bot; never alter a running match.
            replacement = next((m for m, _ in reversed(members) if m.is_bot and m.seated), None)
            if replacement:
                replacement.active, replacement.seated, replacement.ready = False, False, False
                seated = True
        if existing:
            if not existing.active:
                existing.active, existing.seated, existing.ready = True, seated, seated
            existing.seen_at = time.time()
        else:
            self.repo.add(Member(room_id=room.id, user_id=actor.id, seated=seated, ready=seated))
        self._clear_entry(room, actor.id, time.time())
        # However they arrived, an invitation to this room has been answered.
        self.repo.delete_invite(room.id, actor.id)
        if room.starting_at is not None and seated:
            # Someone sat down mid-count: start the count again so they catch it.
            room.starting_at = time.time() + COUNTDOWN_SECONDS
        room.revision += 1
        self.repo.flush()

    def _seat_saved(self, room: Room) -> None:
        """Seat the people who saved the next seat during a match (C9), when it ends.

        A saved seat is a member without a seat who is ready. They sit down in the order
        they joined while seats are free; only people still here (seen in the last
        `CONNECTED_SECONDS`) take one, so nobody away blocks the next round. In a finished
        room they stay ready, which is their vote to play again; anyone left over keeps
        waiting and can take a seat that frees up later. Inside the room's lock.
        """
        members = self.repo.members(room.id)
        free = room.capacity - sum(member.seated for member, _ in members)
        now = time.time()
        for member, _ in members:
            if free <= 0:
                break
            if member.ready and not member.seated and not member.is_bot and now - member.seen_at < CONNECTED_SECONDS:
                member.seated = True
                free -= 1

    def invite_card(self, token: str) -> InviteCard:
        """Where a host's secret invite link leads, for its link preview (C11).

        Asked by the web server for a chat app's link fetcher, so nobody is signed in. Only
        the long secret link answers: a room code, a malformed or rotated link, a closed room
        and an 18+ room all get the same 404, so the card tells a guesser nothing.
        """
        if not INVITE_TOKEN.fullmatch(token):
            raise HTTPException(404, NO_CARD)
        with self.session.begin():
            room = self.repo.invite(token, lock=False)
            if (
                room is None or room.status == "closed" or room.party_hangout
                or room.party_access != "link" or adult_room(room.game_id, room.settings)
            ):
                raise HTTPException(404, NO_CARD)
            host = self.repo.profile(room.owner_id)
            seated = sum(member.seated for member, _ in self.repo.members(room.id))
            return InviteCard(
                game_id=room.game_id,
                host_name=host.name if host else "A friend",
                seats_left=max(0, room.capacity - seated),
                seats_total=room.capacity,
                playing=room.status == "playing",
            )

    def lookup(self, actor: Identity, invite: str) -> RoomLookup:
        """Where a code leads, only for someone already inside that room."""
        self._rate(actor, "lookup", 30)
        self._check_wrong_invites(actor)
        with self.session.begin():
            room = self.repo.invite(invite, lock=False)
            open_room = room is not None and room.status != "closed"
            member = self.repo.member(room.id, actor.id) if room else None
            if open_room and room and member and member.active and not member.is_bot:
                return RoomLookup(id=room.id, game_id=room.game_id, party_hangout=room.party_hangout)
        message = "No room of yours matches that code or invite."
        if open_room:
            # A friend's link opened before joining is not a wrong guess: the answer is
            # the same, but it spends none of the wrong-code allowance. It tells the
            # caller nothing a join with that code would not.
            raise HTTPException(404, message)
        # An unknown code and a closed room spend the same allowance as a failed join.
        raise self._wrong_invite(actor, message)

    def get(self, actor: Identity, room_id: str) -> RoomView:
        with self.session.begin():
            return room_view(self.repo, self._room(room_id, actor), actor.id, self.cipher)

    def screen(self, actor: Identity, room_id: str) -> ScreenView:
        """A member's shared-screen read: public state only, no side effects.

        It does not renew the member's presence, so a screen left open on a TV
        never keeps a player who walked away "connected".
        """
        with self.session.begin():
            room = self._room(room_id, actor)
            if room.party_hangout:
                raise HTTPException(409, PICK_FIRST)
            return screen_view(self.repo, room, actor.id)

    def heartbeat(self, actor: Identity, room_id: str) -> RoomView:
        with self.session.begin():
            room = self._room(room_id, actor)
            member = self._member(room_id, actor.id)
            member.seen_at = time.time()
            self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def ready(self, actor: Identity, room_id: str, ready: bool) -> RoomView:
        self._rate(actor, "ready")
        with self.session.begin():
            room = self._room(room_id, actor, lock=True)
            member = self._member(room_id, actor.id)
            if room.party_hangout:
                raise HTTPException(409, PICK_FIRST)
            if room.party_zone and actor.id in self.repo.party_table_guests(room.id):
                raise HTTPException(409, "Return to the main table before taking a seat.")
            if room.status == "playing":
                if member.seated:
                    raise HTTPException(409, "Wait until the current match finishes.")
                # Late arrivals (C9): "Save me the next seat" while a match runs. A member
                # without a seat who is ready is seated when the match ends, if a seat is free.
                member.ready, member.seen_at = ready, time.time()
                room.revision += 1
                self.repo.flush()
                return room_view(self.repo, room, actor.id, self.cipher)
            if not member.seated:
                if sum(m.seated for m, _ in self.repo.members(room_id)) >= room.capacity:
                    raise HTTPException(409, "Every seat is occupied.")
                member.seated = True
            member.ready, member.seen_at = ready, time.time()
            if not ready:
                room.starting_at = None
            elif room.status == "finished" and room.starting_at is None:
                # Rematch by vote: "Play again" is this ready. When the last seated player
                # votes, everyone's shared countdown starts without waiting for the host.
                self.repo.flush()
                try:
                    self._startable(room)
                except HTTPException:
                    pass
                else:
                    room.starting_at = time.time() + COUNTDOWN_SECONDS
            room.revision += 1
            self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def confirm_adult(self, actor: Identity, room_id: str) -> RoomView:
        """A member confirms they are 18 or older for this room's adult edition. Idempotent."""
        self._rate(actor, "adult-confirmation", 30)
        with self.session.begin():
            room = self._room(room_id, actor, lock=True)
            member = self._member(room_id, actor.id)
            # Only a room that asks records an answer; the first one is kept.
            if adult_room(room.game_id, room.settings) and member.adult_confirmed_at is None:
                member.adult_confirmed_at = time.time()
                self.repo.flush()
            # Only this member's own view changes: no revision or broadcast.
            return room_view(self.repo, room, actor.id, self.cipher)

    def configure(self, actor: Identity, room_id: str, data: RoomSettings) -> RoomView:
        values = self._settings(data.game_id, data.capacity, data.settings)
        with revocations() as revoked, self.session.begin():
            room = self._room(room_id, actor, lock=True, host=True)
            if room.status == "playing":
                raise HTTPException(
                    409, "Finish or abandon the current match before changing the game."
                )
            if room.party_hangout:
                raise HTTPException(409, "Open the first table from the party floor.")
            if (room.party_zone or room.parent_party_id) and zone_of(data.game_id) is None:
                raise HTTPException(409, "End the private party before choosing a solo game.")
            # A host agreed to one audience. Moving the game to another destination
            # needs a fresh listing, and never carries over the old table reservation.
            if zone_of(room.game_id) != zone_of(data.game_id):
                room.listed_at = None
                room.lounge_spot = None
            room.game_id, room.capacity, room.settings = data.game_id, data.capacity, values
            room.starting_at = None
            room.status, room.match_id = "lobby", None
            host = self._member(room_id, actor.id)
            if adult_room(data.game_id, values) and host.adult_confirmed_at is None:
                host.adult_confirmed_at = time.time()
            members = sorted(self.repo.members(room_id), key=lambda pair: pair[0].is_bot)
            bots_allowed = True
            if any(member.is_bot for member, _ in members):
                from app.bots import supports_bots

                bots_allowed = supports_bots(data.game_id)
            if room.party_zone and adult_room(data.game_id, values):
                held = [
                    m.user_id for m, _ in members
                    if held_back(data.game_id, values, m.adult_confirmed_at, m.is_bot)
                ]
                if held:
                    revoked.extend(self.repo.evict_party_voice(room_id, users=held))
            away = self.repo.party_table_guests(room.id) if room.party_zone else set()
            seats = data.capacity
            for member, _ in members:
                member.seated = (
                    member.user_id not in away and seats > 0 and (not member.is_bot or bots_allowed)
                )
                seats -= int(member.seated)
                member.ready = member.is_bot and member.seated
            room.revision += 1
            self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def start(self, actor: Identity, room_id: str) -> RoomView:
        self._rate(actor, "start", 20)
        with self.session.begin():
            room = self._room(room_id, actor, lock=True, host=True)
            self._start_match(room)
            return room_view(self.repo, room, actor.id, self.cipher)

    def countdown(self, actor: Identity, room_id: str, cancel: bool) -> RoomView:
        """Start (or restart) or stop the host's shared 3-2-1 before a match.

        Everyone in the room sees the same countdown in their room view (`starts_in`). When
        it ends, the host's page starts the match through `start`, which checks again.
        """
        self._rate(actor, "start", 20)
        with self.session.begin():
            room = self._room(room_id, actor, lock=True, host=True)
            if cancel:
                room.starting_at = None
            else:
                self._startable(room)
                room.starting_at = time.time() + COUNTDOWN_SECONDS
            room.revision += 1
            self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def _startable(self, room: Room) -> list[Member]:
        """The seated members, or a 409 saying why the match cannot start now."""
        if room.party_hangout:
            raise HTTPException(409, PICK_FIRST)
        if room.status == "playing":
            raise HTTPException(409, "A match is already in progress.")
        seated = [m for m, _ in self.repo.members(room.id) if m.seated]
        engine = ENGINES[room.game_id]
        if not engine.manifest.min_players <= len(seated) <= room.capacity or not all(
            (m.is_bot or m.ready and time.time() - m.seen_at < 45) for m in seated
        ):
            raise HTTPException(
                409,
                "Every seated player must be connected and ready, with enough players for this game.",
            )
        return seated

    def _start_match(self, room: Room, *, match_id: str | None = None) -> None:
        """Start inside the caller's locked transaction, including atomic quick play."""
        seated = self._startable(room)
        engine = ENGINES[room.game_id]
        room.starting_at = None
        players = [m.user_id for m in seated]
        offset = room.round_number % len(players)
        players = players[offset:] + players[:offset]
        match = Match(
            id=match_id or str(uuid4()), room_id=room.id, game_id=room.game_id,
            rules_version=engine.manifest.rules_version,
            state=engine.setup(players, room.settings), participants=players,
            bot_due_at=time.time() + BOT_DELAY_SECONDS,
        )
        self.repo.add(match)
        self.repo.flush()
        room.match_id, room.status = match.id, "playing"
        room.round_number += 1
        room.revision += 1
        for member in seated:
            member.ready = member.is_bot
        self.repo.flush()

    def move(self, actor: Identity, room_id: str, data: Move) -> RoomView:
        self._rate(actor, "move", 180)
        fingerprint = hashlib.sha256(data.model_dump_json().encode()).hexdigest()
        with self.session.begin():
            room = self._room(room_id, actor, lock=True)
            match = self.repo.match(room.match_id)
            if not match or match.id != str(data.match_id) or actor.id not in match.participants:
                raise HTTPException(409, "This match is no longer active for your player.")
            member = self._member(room_id, actor.id)
            if held_back(room.game_id, room.settings, member.adult_confirmed_at, member.is_bot):
                raise HTTPException(403, REFUSED)
            receipt = self.repo.receipt(match.id, str(data.action_id))
            if receipt:
                if receipt.actor_id != actor.id or receipt.fingerprint != fingerprint:
                    raise HTTPException(
                        409, "This action identifier was already used for another move."
                    )
                return room_view(self.repo, room, actor.id, self.cipher)
            if match.version != data.expected_version or room.status != "playing":
                raise HTTPException(
                    409, "The table changed while you were choosing. It is up to date now; choose again."
                )
            self._member(room_id, actor.id).seen_at = time.time()
            if not self._connected(room_id, match):
                raise HTTPException(409, "The table is paused while a player reconnects.")
            self._apply_action(room, match, actor.id, data.action, str(data.action_id), fingerprint)
            return room_view(self.repo, room, actor.id, self.cipher)

    def add_bots(self, actor: Identity, room_id: str, data: AddBots) -> RoomView:
        self._rate(actor, "bots", 30)
        if data.name is not None and data.count != 1:
            raise HTTPException(422, "A name can be given to one bot at a time.")
        with self.session.begin():
            room = self._room(room_id, actor, lock=True, host=True)
            if room.status == "playing":
                raise HTTPException(409, "Bots can be added between matches.")
            self._add_bots(room, [BotSeat(name=data.name, level=data.level)] * data.count)
            room.revision += 1
            return room_view(self.repo, room, actor.id, self.cipher)

    def update_bot(self, actor: Identity, room_id: str, bot_id: str, data: UpdateBot) -> RoomView:
        self._rate(actor, "bots", 30)
        if data.name is None and data.level is None:
            raise HTTPException(422, "Choose a new name or level for this bot.")
        with self.session.begin():
            room = self._room(room_id, actor, lock=True, host=True)
            if room.status == "playing":
                raise HTTPException(409, "Bots can be changed between matches.")
            bot = self.repo.member(room_id, bot_id)
            profile = self.repo.profile(bot_id) if bot and bot.active and bot.is_bot else None
            if bot is None or profile is None:
                raise HTTPException(404, "That bot is not at this table.")
            if data.name is not None:
                self._free_name(data.name, {
                    p.name.casefold() for m, p in self.repo.members(room_id) if m.user_id != bot_id
                })
                profile.name = data.name
            if data.level is not None:
                bot.bot_level = data.level
            room.revision += 1
            self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def drive_bots(self, actor: Identity, room_id: str, data: DriveBots) -> RoomView:
        self._rate(actor, "bot-drive", 180)
        with self.session.begin():
            room = self._room(room_id, actor, lock=True)
            match = self.repo.match(room.match_id)
            # Stale/concurrent drives are successful no-ops with the caller's
            # fresh view; no retry can advance the same expected version twice.
            if (
                not match
                or room.status != "playing"
                or match.id != str(data.match_id)
                or match.version != data.expected_version
            ):
                return room_view(self.repo, room, actor.id, self.cipher)
            self._member(room_id, actor.id).seen_at = time.time()
            if time.time() < match.bot_due_at or not self._connected(room_id, match):
                return room_view(self.repo, room, actor.id, self.cipher)
            bots = [
                m
                for m, _ in self.repo.members(room_id)
                if m.is_bot and m.seated and m.user_id in match.participants
            ]
            from app.bots import choose_action

            engine = ENGINES[match.game_id]
            # One bot move per drive, except simultaneous choices that are due
            # together (votes, predictions, quiz answers): those lock in as
            # separate saved moves in the same drive. See `joins_batch`.
            for step in range(len(bots)):
                if step and (match.state["phase"] == "finished"
                             or not joins_batch(engine, match.state, bots, BOT_DELAY_SECONDS)):
                    break
                selected = next_bot_view(engine, match.state, bots)
                if selected is None:
                    break
                bot_id, view = selected
                memory = self._bot_memory(match, bot_id)
                level = bot_level(next(m.bot_level for m in bots if m.user_id == bot_id))
                # A hard bot is the plain policy call it has always been.
                decision = (
                    choose_action(view, bot_id, memory)
                    if level == "hard"
                    else choose_action(view, bot_id, memory, level)
                )
                serialized = json.dumps(decision.memory, allow_nan=False)
                if len(serialized) > 16384:
                    raise HTTPException(
                        503, "This bot could not finish its move. Please try again."
                    )
                match.bot_memory = {**match.bot_memory, bot_id: decision.memory}
                action_id = str(uuid5(UUID(match.id), f"bot:{match.version}:{bot_id}"))
                fingerprint = hashlib.sha256(
                    decision.action.model_dump_json().encode()
                ).hexdigest()
                self._apply_action(room, match, bot_id, decision.action, action_id, fingerprint)
            return room_view(self.repo, room, actor.id, self.cipher)

    def chat(self, actor: Identity, room_id: str, data: ChatInput) -> RoomView:
        self._rate(actor, "chat", 20)
        body = data.body.strip()
        if not body or data.kind == "reaction" and body not in REACTIONS:
            raise HTTPException(422, "Choose a message or a supported reaction.")
        with self.session.begin():
            room = self._room(room_id, actor, lock=True)
            self.repo.add(
                Message(
                    id=str(uuid4()), room_id=room_id, user_id=actor.id, body=body, kind=data.kind
                )
            )
            room.revision += 1
            self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def _astrology_match(self, actor: Identity, room_id: str, match_id: str) -> None:
        with self.session.begin():
            room = self._room(room_id, actor)
            match = self.repo.match(room.match_id)
            if not match or match.game_id != "tarot" or match.participants != [actor.id]:
                raise HTTPException(404, "Your Tarot spread is unavailable.")
            if match.id != match_id:
                raise HTTPException(409, "This spread has changed. Open your current spread.")

    def astrology_places(
        self, actor: Identity, room_id: str, data: AstrologyPlaceSearch
    ) -> AstrologyPlaces:
        self._rate(actor, "astrology-places", 20)
        self._astrology_match(actor, room_id, data.match_id)
        try:
            return search_places(data.query)
        except GeocoderUnavailable:
            raise HTTPException(503, "City search is temporarily unavailable. Please try again.") from None

    def astrology_preview(
        self, actor: Identity, room_id: str, data: AstrologyPreviewInput
    ) -> AstrologyPreview:
        self._rate(actor, "astrology-chart", 10)
        self._astrology_match(actor, room_id, data.match_id)
        # Canonical place lookup and chart calculations occur after authorization
        # has committed and released its transaction; no external I/O holds a lock.
        try:
            place = resolve_place(data.astrology.place_id)
        except GeocoderUnavailable:
            raise HTTPException(503, "City lookup is temporarily unavailable. Please try again.") from None
        return calculate_chart(data.astrology, place)

    def saved_chance_session(self, actor: Identity, match_id: str) -> GameView:
        with self.session.begin():
            match = self.repo.match(match_id)
            if (
                match is None
                or match.game_id not in CHANCE_GAME_IDS
                or match.participants != [actor.id]
                or not match.result
                or match.result.get("abandoned")
                or match.state.get("phase") != "finished"
            ):
                raise HTTPException(404, "This session is unavailable to your player account.")
            return ENGINES[match.game_id].project_view(match.state, actor.id)

    def saved_reading(self, actor: Identity, match_id: str, *, style: ReadingStyle | None = None) -> SavedReadingView:
        # A room can move on or close without taking its participant's reading
        # away. The saved sole participant, not current membership, authorizes it.
        with self.session.begin():
            match = self.repo.match(match_id)
            if not match or match.game_id != "tarot" or match.participants != [actor.id]:
                raise HTTPException(404, "This reading is unavailable to your player session.")
            saved = self.repo.reading(match.id)
            room = self.repo.room(match.room_id)
            member = self.repo.member(match.room_id, actor.id)
            can_resume = bool(
                room and room.status != "closed" and room.match_id == match.id
                and member and member.active and not member.is_bot
            )
            status: Literal["complete", "generating", "incomplete", "unavailable"] = "incomplete"
            reading = None
            if saved and saved.status == "complete":
                try:
                    # Historical output uses the backwards-compatible stored
                    # parser, never the stricter fresh-generation validator.
                    reading = Reading.model_validate(saved.payload)
                    status = "complete"
                except ValidationError:
                    logging.getLogger("uvicorn.error").warning(
                        "games.reading_archive.invalid_payload"
                    )
                    status = "unavailable"
            elif saved and saved.status == "generating" and saved.lease_until > time.time():
                status = "generating"
            original = SavedReadingView(
                match_id=match.id,
                room_id=match.room_id,
                created_at=match.created_at,
                reading_style=saved_style(match.state, submitted=saved is not None),
                status=status,
                question=saved.question if saved else "",
                cards=ENGINES["tarot"].project_view(match.state, actor.id).community,
                reading=reading,
                can_resume=can_resume,
            )

        if not style or style == original.reading_style or original.reading is None:
            return original
        # Local matching can be CPU-intensive. Run it only after authorization
        # and after releasing the database transaction used to load the original.
        try:
            alternate = alternate_view(original.reading, style, [card.id for card in original.cards], original.question)
        except Exception:
            logging.getLogger("uvicorn.error").warning("games.reading_archive.alternate_unavailable")
            raise HTTPException(503, "Couldn’t open this reading style. Try again.") from None
        return original.model_copy(update={
            "reading_style": style, "original_reading_style": original.reading_style, "reading": alternate,
        })

    def reading(
        self, actor: Identity, room_id: str, data: ReadingInput | None = None
    ) -> ReadingView:
        with self.session.begin():
            room = self._room(room_id, actor, lock=bool(data))
            match = self.repo.match(room.match_id)
            if not match or match.game_id != "tarot" or match.participants != [actor.id]:
                raise HTTPException(404, "Your Tarot spread is unavailable.")
            if data and (match.id != data.match_id or len(match.state["picks"]) != 3):
                raise HTTPException(409, "Choose all three cards in your current spread first.")
            saved = self.repo.reading(match.id)
            style = saved_style(match.state, submitted=saved is not None)
            if saved and saved.status == "complete":
                return ReadingView(
                    reading_style=style,
                    status="complete",
                    question=saved.question,
                    reading=Reading.model_validate(saved.payload),
                )
            if saved and saved.status == "generating" and saved.lease_until > time.time():
                return ReadingView(
                    reading_style=style,
                    status="generating",
                    question=saved.question,
                    message="Writing your reading…",
                    astrology_chart=self._saved_astrology_chart(saved),
                    progress=self._saved_reading_progress(saved),
                )
            if not data:
                available = reading_available()
                failure = self._saved_reading_failure(saved) if available else None
                return ReadingView(
                    reading_style=style,
                    status="failed" if failure else "ready" if available else "unavailable",
                    message=failure.message if failure else "" if available else "Readings are unavailable.",
                    failure=failure,
                    question=saved.question if saved else "",
                    astrology_chart=self._saved_astrology_chart(saved),
                )
            if not reading_available():
                raise HTTPException(
                    503, "Readings are unavailable."
                )
            match_id = match.id
            # The saved draw: each drawn card's id and the orientation it landed in.
            orientations = drawn_orientations(match.state)
            cards = list(orientations)
            question = data.question.strip()
            self._check_reading_retry(saved, question)
            astrology_chart = self._saved_astrology_chart(saved) if data.reuse_saved_astrology else None
            if data.reuse_saved_astrology and astrology_chart is None:
                raise HTTPException(422, "No saved chart is available. Enter your birth details.")

        if data.astrology is not None:
            preview = self.astrology_preview(actor, room_id, AstrologyPreviewInput(
                match_id=match_id, astrology=data.astrology
            ))
            if preview.chart is None:
                raise HTTPException(422, preview.issue.model_dump() if preview.issue else "Check your birth details.")
            astrology_chart = preview.chart

        # Lookup/calculation completed without a lock. Recheck the exact match
        # and lease before reserving one combined Tarot/astrology generation.
        # Sessions retain objects across commits, so discard the earlier snapshot
        # before locking again; another request may have rematched or retried.
        self.session.expire_all()
        rate_failure = None
        with self.session.begin():
            room = self._room(room_id, actor, lock=True)
            if room.match_id != match_id:
                raise HTTPException(409, "This spread has changed. Open your current spread.")
            saved = self.repo.reading(match_id)
            style = saved_style(match.state, submitted=saved is not None)
            if saved and saved.status == "complete":
                return ReadingView(status="complete", question=saved.question, reading_style=style,
                                   reading=Reading.model_validate(saved.payload))
            if saved and saved.status == "generating" and saved.lease_until > time.time():
                return ReadingView(status="generating", question=saved.question, reading_style=style,
                                   message="Writing your reading…",
                                   astrology_chart=self._saved_astrology_chart(saved),
                                   progress=self._saved_reading_progress(saved))
            self._check_reading_retry(saved, question)
            # The private match outlives its room and keeps completed reading JSON backwards compatible.
            reading_style = data.reading_style if "reading_style" in data.model_fields_set else style
            if match.state.get("reading_style") != reading_style:
                match.state = {**match.state, "reading_style": reading_style}
            attempt = str(uuid4())
            if saved is None:
                saved = TarotReading(match_id=match_id)
                self.repo.add(saved)
            saved.status, saved.question = "generating", question
            saved.attempt_id, saved.lease_until = attempt, time.time() + 180
            saved.prompt_version = PROMPT_VERSION
            saved.payload = {"astrology_draft": astrology_chart.model_dump(mode="json")} if astrology_chart else None
            mode = ("both" if astrology_chart and len(astrology_chart.charts) == 2 else
                    astrology_chart.charts[0].system if astrology_chart else "ordinary")
            saved.payload = {
                **(saved.payload or {}),
                "_progress": ProgressState.begin(time.time(), mode).model_dump(mode="json"),
            }
            count = self.repo.rate(actor.id + ":tarot-reading", 3600)
            if count > 10:
                rate_failure = ReadingFailure(
                    code="rate_limited", message="Reading limit reached.",
                    retryable=True, retry_at=(int(time.time()) // 3600 + 1) * 3600,
                )
                saved.status = "failed"
                saved.payload = {**(saved.payload or {}), "failure": rate_failure.model_dump(mode="json")}

        if rate_failure:
            raise HTTPException(429, rate_failure.message)

        # The provider call deliberately runs without a database transaction or row lock.
        def reserve_attempt() -> None:
            with self.session.begin():
                count = self.repo.rate("tarot-provider-daily-budget", 86400)
            if count > settings().tarot_daily_limit:
                raise ReadingLimitError("The daily reading budget is exhausted.")

        last_progress = ProgressEvent("preparing")

        def report_progress(event: ProgressEvent) -> None:
            nonlocal last_progress
            last_progress = event
            self._update_reading_progress(room_id, match_id, attempt, event)

        try:
            result = generate_reading(
                cards, question, before_attempt=reserve_attempt, astrology_chart=astrology_chart,
                on_progress=report_progress, reading_style=reading_style,
                orientations=orientations,
            )
            report_progress(ProgressEvent(
                "saving", last_progress.provider, last_progress.attempt, last_progress.max_attempts,
            ))
        except Exception as error:
            failure = reading_failure(error)
            get_ai_logger().warning(
                "games.ai.failure model=%s error_type=%s validation_errors=%s",
                settings().tarot_model,
                type(error).__name__,
                error.error_count()
                if isinstance(error, ValidationError)
                else error.errors
                if isinstance(error, ReadingOutputError)
                else 0,
            )
            self.session.expire_all()
            with self.session.begin():
                self._room(room_id, actor, lock=True)
                saved = self.repo.reading(match_id)
                if saved and saved.attempt_id == attempt:
                    saved.status = "failed"
                    saved.payload = {**(saved.payload or {}), "failure": failure.model_dump(mode="json")}
            status = (429 if failure.code in {"rate_limited", "daily_limit"}
                      else 503 if failure.code == "unavailable" else 502)
            raise HTTPException(status, failure.message) from None
        self.session.expire_all()
        with self.session.begin():
            room = self._room(room_id, actor, lock=True)
            match = self.repo.match(match_id)
            saved = self.repo.reading(match_id)
            if (
                room.match_id != match_id
                or saved is None
                or match is None
                or saved.attempt_id != attempt
            ):
                raise HTTPException(409, "This spread has changed. Open your current spread.")
            saved.status, saved.payload = "complete", result.model_dump(mode="json")
            match.state = {**match.state, "phase": "finished", "message": "Your reading is ready."}
            match.version += 1
            match.result = {"winners": [], "scores": {actor.id: 0}}
            room.status, room.revision = "finished", room.revision + 1
            return ReadingView(status="complete", question=question, reading_style=reading_style, reading=result)

    def _update_reading_progress(
        self, room_id: str, match_id: str, attempt_id: str, event: ProgressEvent,
    ) -> None:
        # Each milestone is a short committed transaction. Network calls hold no
        # locks; a stale generation cannot rewrite a newer lease or rematch.
        self.session.expire_all()
        with self.session.begin():
            room = self.repo.room(room_id, lock=True)
            saved = self.repo.reading(match_id)
            now = time.time()
            if (room is None or room.match_id != match_id or saved is None
                    or saved.status != "generating" or saved.attempt_id != attempt_id
                    or saved.lease_until <= now):
                return
            current = ProgressState.model_validate((saved.payload or {})["_progress"])
            saved.payload = {
                **(saved.payload or {}),
                "_progress": current.advance(event, now).model_dump(mode="json"),
            }

    @staticmethod
    def _saved_reading_progress(saved: TarotReading) -> ReadingProgress:
        value = (saved.payload or {}).get("_progress")
        if value:
            try:
                return ProgressState.model_validate(value).view(time.time())
            except ValidationError:
                pass
        # An older running lease remains readable across this additive release.
        state = ProgressState.begin(max(0, saved.lease_until - 180))
        state.stage = "writing"
        return state.view(time.time())

    @staticmethod
    def _check_reading_retry(saved: TarotReading | None, question: str) -> None:
        failure = RoomService._saved_reading_failure(saved)
        if failure and failure.retry_at and failure.retry_at > time.time():
            raise HTTPException(429 if failure.retryable else 503, failure.message)
        if failure and failure.code == "blocked" and saved and question == saved.question:
            raise HTTPException(422, failure.message)

    @staticmethod
    def _saved_reading_failure(saved: TarotReading | None) -> ReadingFailure | None:
        if saved is None or saved.status != "failed":
            return None
        if isinstance(saved.payload, dict) and saved.payload.get("failure"):
            failure = ReadingFailure.model_validate(saved.payload["failure"])
            # Configuration can recover without rewriting a user's saved spread.
            if failure.code == "unavailable" and failure.retry_at and failure.retry_at <= time.time():
                return None
            return failure
        return ReadingFailure(code="temporary", message="Couldn't complete the reading.", retryable=True)

    @staticmethod
    def _saved_astrology_chart(saved: TarotReading | None) -> AstrologyChart | None:
        if saved and isinstance(saved.payload, dict) and saved.payload.get("astrology_draft"):
            return AstrologyChart.model_validate(saved.payload["astrology_draft"])
        return None

    def manage(self, actor: Identity, room_id: str, action: str) -> RoomView:
        self._rate(actor, "manage", 30)
        with revocations() as revoked, self.session.begin():
            room = self._room(
                room_id, actor, lock=True, host=action in {"abandon", "invite"},
                leaving=action == "leave",
            )
            previous_owner = room.owner_id
            members = self.repo.members(room_id)
            if action == "claim":
                host = self.repo.member(room_id, room.owner_id)
                if host and host.active and time.time() - host.seen_at < 90:
                    raise HTTPException(409, "The host can still reconnect.")
                if room.owner_id != actor.id:
                    # A listing is the host's own choice; a new host lists again if they wish.
                    room.listed_at = None
                    room.lounge_spot = None
                room.owner_id = actor.id
            elif action == "invite":
                if room.parent_party_id:
                    raise HTTPException(409, "Invite guests from the main party.")
                self._replace_invite(room)
            elif action == "abandon":
                match = self.repo.match(room.match_id)
                if match and room.status == "playing":
                    match.result = {"abandoned": True, "winners": [], "scores": {}}
                room.status, room.match_id = "lobby", None
                self._seat_saved(room)
                for member, _ in members:
                    member.ready = member.is_bot and member.seated
            elif action == "leave":
                if room.parent_party_id:
                    self._depart_table(room, actor.id)
                    # Withdrawal is available even after a block. No member list,
                    # chat, match or private projection crosses this boundary.
                    return RoomView(
                        id=room.id, name=room.name, code="", game_id=room.game_id,
                        owner_id=room.owner_id, capacity=room.capacity, settings={},
                        status=room.status, revision=room.revision, match_id=None,
                        match_version=None, members=[], messages=[], game=None,
                        paused=False, missing_players=[], watching_off=True,
                        parent_party_id=room.parent_party_id, party_slot=room.party_slot,
                    )
                departing = self._member(room_id, actor.id)
                departing.active = False
                if room.party_zone is not None:
                    departing.seated = departing.ready = False
                    self._leave_children(room, actor.id)
                    revoked.extend(self.repo.clear_party(room, actor.id))
                # A seat emptied mid-count: stop, so nobody starts a table short.
                room.starting_at = None
                humans = [m for m, _ in members if not m.is_bot and m.user_id != actor.id]
                if humans and room.party_zone and room.status == "playing":
                    match = self.repo.match(room.match_id)
                    if match and actor.id in match.participants:
                        self._release_seat(room, match, actor.id)
                if not humans:
                    match = self.repo.match(room.match_id)
                    if match and room.status == "playing":
                        match.result = {"abandoned": True, "winners": [], "scores": {}}
                    self._close(room, revoked)
                    for member, _ in members:
                        if member.is_bot:
                            member.active, member.seated, member.ready = False, False, False
                elif room.owner_id == actor.id:
                    remaining = [
                        m
                        for m, _ in members
                        if not m.is_bot and m.user_id != actor.id and time.time() - m.seen_at < 45
                    ]
                    if remaining or room.party_zone:
                        room.owner_id = (remaining or humans)[0].user_id
                        room.listed_at = None
                        room.lounge_spot = None
            if room.party_zone and previous_owner != room.owner_id:
                # A different host has different blocks and admission rights.
                room.party_requests = {}
                if room.party_access != "link":
                    self.repo.delete_room_invites(room_id)
                revoked.extend(self.repo.evict_party_voice(room_id))
            room.revision += 1
            self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def remove_member(
        self, actor: Identity, room_id: str, target: str, ban: bool = False
    ) -> RoomView:
        """The host removes a member at any time, optionally banning them from the room.

        Between matches the member simply leaves the table. During a match their
        seat follows `removal.seat_rule`: a bot takes it over, or the match ends as
        abandoned. A ban keeps them out by every door until the room closes, and
        any invitation waiting for them is withdrawn either way.
        """
        self._rate(actor, "manage", 30)
        if target == actor.id:
            raise HTTPException(409, "You can't remove yourself. Leave the room instead.")
        seat = "none"
        with revocations() as revoked, self.session.begin():
            room = self._room(room_id, actor, lock=True, host=True)
            victim = self.repo.member(room_id, target)
            match = self.repo.match(room.match_id) if room.status == "playing" else None
            playing = bool(match and target in match.participants)
            if victim and victim.is_bot:
                if ban:
                    raise HTTPException(422, "Bots can't be banned.")
                if playing:
                    raise HTTPException(409, "Bots can be removed between matches.")
            elif ban:
                if self.repo.profile(target) is None:
                    raise HTTPException(404, "No player found.")
                existing = self.repo.ban("room", room_id, target)
                if existing is None:
                    self.repo.add(LoungeBan(
                        id=str(uuid4()), scope="room", scope_id=room_id, user_id=target,
                        by_user_id=actor.id, created_at=time.time(),
                    ))
                else:
                    existing.by_user_id, existing.expires_at = actor.id, None
            if victim and victim.active:
                victim.active, victim.seated, victim.ready = False, False, False
                if room.party_zone is not None:
                    self._leave_children(room, target)
                    revoked.extend(self.repo.clear_party(room, target))
                self.repo.flush()
                if match and playing:
                    seat = self._release_seat(room, match, target)
            # Removing someone also withdraws any invitation still waiting for them.
            self.repo.delete_invite(room_id, target)
            room.revision += 1
            self.repo.flush()
            view = room_view(self.repo, room, actor.id, self.cipher)
        event_logger().info(
            "games.room.removed during_match=%s seat=%s banned=%s", seat != "none", seat, ban
        )
        return view

    def _bans(self, room_id: str) -> RoomBanList:
        return RoomBanList(bans=[
            RoomBanView(
                user_id=profile.id, name=profile.name, avatar=profile.avatar,
                created_at=ban.created_at,
            )
            for ban, profile in self.repo.room_bans(room_id)
        ])

    def bans(self, actor: Identity, room_id: str) -> RoomBanList:
        """The host's list of people banned from this room (bans end when it closes)."""
        with self.session.begin():
            self._room(room_id, actor, host=True)
            return self._bans(room_id)

    def unban(self, actor: Identity, room_id: str, target: str) -> RoomBanList:
        """Lift a room ban. They may join again with the code; nothing else changes."""
        self._rate(actor, "manage", 30)
        with self.session.begin():
            self._room(room_id, actor, lock=True, host=True)
            lifted = self.repo.lift_ban("room", room_id, target)
            view = self._bans(room_id)
        if lifted:
            event_logger().info("games.room.unbanned")
        return view

    def _release_seat(self, room: Room, match: Match, removed: str) -> str:
        """Hand a removed player's seat to a new bot, or end the match. Inside the lock."""
        if seat_rule(match.game_id) == "end":
            match.result = {"abandoned": True, "winners": [], "scores": {}}
            room.status, room.match_id = "lobby", None
            self._seat_saved(room)
            for member, _ in self.repo.members(room.id):
                member.ready = member.is_bot and member.seated
            return "end"
        (bot_id,) = self._add_bots(room, [BotSeat()])
        match.state = hand_seat(match.state, removed, bot_id)
        match.participants = [bot_id if p == removed else p for p in match.participants]
        match.bot_memory = {k: v for k, v in match.bot_memory.items() if k != removed}
        # Clients holding the old version refresh before their next move.
        match.version += 1
        bots = [
            m for m, _ in self.repo.members(room.id)
            if m.is_bot and m.seated and m.user_id in match.participants
        ]
        match.bot_due_at = time.time() + bot_delay(
            ENGINES[match.game_id], match.state, bots, BOT_DELAY_SECONDS
        )
        return "bot"

    @staticmethod
    def _own_profile(profile: Profile) -> OwnProfileView:
        return OwnProfileView(
            id=profile.id, name=profile.name, avatar=profile.avatar, username=profile.username,
            frame=worn_frame(profile.cosmetics), card_back=worn_card_back(profile.cosmetics),
            photo=profile.photo, photo_public=profile.photo_public,
        )

    def profile(self, actor: Identity, data: ProfileInput) -> OwnProfileView:
        self._rate(actor, "profile", 20)
        with self.session.begin():
            return self._own_profile(self.repo.save_profile(actor.id, data.name, data.avatar))

    def set_photo(self, actor: Identity, data: PhotoInput) -> OwnProfileView:
        """Save a photo, or change who sees the current one."""
        self._rate(actor, "photo", 20, 3600)
        if data.public and not actor.google_linked:
            raise HTTPException(403, "Connect Google to show your photo in public lounges.")
        try:
            image = read_photo(data.image) if data.image else None
        except BadPhoto:
            raise HTTPException(422, BAD_PHOTO) from None
        with self.session.begin():
            profile = self.repo.profile(actor.id)
            if profile is None:
                raise HTTPException(409, "Save your name before adding a photo.")
            if image is not None:
                self.repo.save_photo(profile, image)
            elif profile.photo is None:
                raise HTTPException(409, "Choose a photo first.")
            profile.photo_public = data.public
            view = self._own_profile(profile)
        event_logger().info("games.photo.saved new=%s public=%s", image is not None, data.public)
        return view

    def remove_photo(self, actor: Identity) -> OwnProfileView:
        """Delete the picture itself. It is gone from every room on its next refresh."""
        self._rate(actor, "photo", 20, 3600)
        with self.session.begin():
            profile = self.repo.profile(actor.id)
            if profile is None:
                raise HTTPException(404, "No player found.")
            self.repo.delete_photo(profile)
            return self._own_profile(profile)

    def photos(self, actor: Identity, data: PhotoRequest) -> PhotoList:
        self._rate(actor, "photos", 60)
        with self.session.begin():
            return PhotoList(photos=[
                PhotoView(id=photo.id, image=write_photo(photo.image))
                for photo in self.repo.photos([str(photo_id) for photo_id in data.ids], actor.id)
            ])

    def set_username(self, actor: Identity, username: str | None) -> OwnProfileView:
        self._rate(actor, "username", 20)
        if username is not None and (username in RESERVED_USERNAMES or username.startswith("bot")):
            raise HTTPException(422, "That username is reserved. Choose another.")
        try:
            with self.session.begin():
                profile = self.repo.profile(actor.id)
                if profile is None:
                    raise HTTPException(409, "Choose a display name before picking a username.")
                if profile.username == username:
                    return self._own_profile(profile)
                if username is not None and self.repo.profile_by_username(username) is not None:
                    raise HTTPException(409, "That username is taken.")
                # Rooms that have invited this player show the invitation by username.
                for room_id in self.repo.invited_rooms(actor.id):
                    room = self.repo.room(room_id, lock=True)
                    if room is None:
                        continue
                    if username is None:
                        # Nobody could see or cancel an invitation to a player with
                        # no username, so the ones still waiting are withdrawn.
                        self.repo.delete_invite(room_id, actor.id)
                    room.revision += 1
                profile.username = username
                self.repo.flush()
                return self._own_profile(profile)
        except IntegrityError:
            # Two people asked for the same free name at once; the first one has it.
            raise HTTPException(409, "That username is taken.") from None

    def search_players(self, actor: Identity, query: str) -> PlayerSearch:
        self._rate(actor, "player-search", 30)
        prefix = query.strip().removeprefix("@").lower()
        if not 2 <= len(prefix) <= 20 or any(
            c not in "abcdefghijklmnopqrstuvwxyz0123456789_" for c in prefix
        ):
            return PlayerSearch()
        with self.session.begin():
            return PlayerSearch(players=[
                PlayerHit(username=p.username, name=p.name, avatar=p.avatar)
                for p in self.repo.search_players(prefix, actor.id)
                if p.username
            ])

    def invite_player(self, actor: Identity, room_id: str, username: str) -> RoomView:
        self._rate(actor, "invite-player", 20, 3600)
        with self.session.begin():
            room = self._room(room_id, actor, lock=True)
            if room.status == "closed":
                raise HTTPException(409, "This room has closed.")
            if room.parent_party_id:
                raise HTTPException(409, "Invite guests from the main party.")
            if room.party_locked:
                raise HTTPException(409, PARTY_LOCKED)
            if room.party_access != "link" and actor.id != room.owner_id:
                raise HTTPException(403, "Only the party host can invite guests.")
            if refusal := self._solo_refusal(room):
                raise HTTPException(409, refusal)
            target = self.repo.profile_by_username(username)
            if target is None:
                raise HTTPException(404, "No player has that username.")
            if target.id == actor.id:
                raise HTTPException(409, "You are already in this room.")
            member = self.repo.member(room_id, target.id)
            if member and member.active:
                raise HTTPException(409, "That player is already in this room.")
            if self.repo.active_ban("room", room_id, target.id, time.time()):
                raise HTTPException(409, "That player can't join this room.")
            if self.repo.room_invite(room_id, target.id) is None:
                now = time.time()
                if self._pending_invites(room, now, target.id) >= MAX_PENDING_INVITES:
                    raise HTTPException(
                        409, "This room already has 20 invitations waiting. Cancel one first."
                    )
                # A deliberate username invitation replaces any temporary approval.
                # Cancelling it must leave no residual admission grant.
                self._clear_entry(room, target.id, now)
                self.repo.add(RoomInvite(room_id=room_id, user_id=target.id, invited_by=actor.id))
                room.revision += 1
                self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def _party_friends(self, actor: Identity, room: Room) -> PartyFriendsView:
        friends = FriendRepository(self.session).accepted(actor.id)
        return PartyFriendsView(asked=[
            profile.id for _, profile in self.repo.room_invites(room.id) if profile.id in friends
        ])

    def party_friends(self, actor: Identity, room_id: str) -> PartyFriendsView:
        with self.session.begin():
            room, _ = self._party_guest(actor, room_id, None)
            return self._party_friends(actor, room)

    def invite_party_friends(
        self, actor: Identity, room_id: str, data: PartyFriends,
    ) -> PartyFriendsView:
        """Ask friends over. Each gets an invitation at home and, if they chose it, one alert."""
        self._rate(actor, "party-friends", 30, 3600)
        chosen = list(dict.fromkeys(str(user_id) for user_id in data.user_ids))
        with push.alerts() as (pending, gone), self.session.begin():
            room, _ = self._party_guest(actor, room_id, None, lock=True)
            if room.party_locked and not data.cancel:
                raise HTTPException(409, PARTY_LOCKED)
            if room.party_access != "link" and actor.id != room.owner_id:
                raise HTTPException(403, "Only the party host can invite guests.")
            repo, now = FriendRepository(self.session), time.time()
            friends, asked = repo.accepted(actor.id), []
            for user_id in chosen:
                if user_id not in friends:
                    raise HTTPException(409, "You can only invite people who are your friends.")
                invite = self.repo.room_invite(room.id, user_id)
                if data.cancel:
                    if invite and actor.id in (room.owner_id, invite.invited_by):
                        self.repo.delete_invite(room.id, user_id)
                        room.revision += 1
                    continue
                member = self.repo.member(room.id, user_id)
                if (
                    invite or member and member.active
                    # Never say who is banned: this friend is just not marked as invited.
                    or self.repo.active_ban("room", room.id, user_id, now)
                    or not lounge_open_to(Identity(user_id, False))
                ):
                    continue
                if self._pending_invites(room, now, user_id) >= MAX_PENDING_INVITES:
                    raise HTTPException(
                        409, "This party already has 20 invitations waiting. Cancel one first."
                    )
                self._clear_entry(room, user_id, now)
                self.repo.add(RoomInvite(room_id=room.id, user_id=user_id, invited_by=actor.id))
                room.revision += 1
                self.repo.flush()
                if self.repo.rate(f"{actor.id}:{user_id}:alert", ALERT_QUIET_SECONDS) == 1:
                    asked.append(user_id)
            host = self.repo.profile(actor.id)
            assert host is not None and room.party_zone is not None
            pending.extend(
                push.Alert(
                    device.endpoint, device.p256dh, device.auth,
                    title=f"{host.name} invited you to a house party",
                    body=f"{ZONES[room.party_zone].name}. Tap to see your invitation.",
                )
                for device in repo.devices(asked)
            )
            self.repo.flush()
            view = self._party_friends(actor, room)
        if gone:
            with self.session.begin():
                repo.forget_devices(gone)
        return view

    def cancel_invite(self, actor: Identity, room_id: str, username: str) -> RoomView:
        self._rate(actor, "manage", 30)
        try:
            username = clean_username(username)
        except ValueError:
            raise HTTPException(404, "That invitation is no longer waiting.") from None
        with self.session.begin():
            room = self._room(room_id, actor, lock=True)
            target = self.repo.profile_by_username(username)
            pending = self.repo.room_invite(room_id, target.id) if target else None
            if pending is None:
                raise HTTPException(404, "That invitation is no longer waiting.")
            if actor.id not in (room.owner_id, pending.invited_by):
                raise HTTPException(
                    403, "Only the host or the player who sent this invitation can cancel it."
                )
            self.repo.delete_invite(room_id, pending.user_id)
            room.revision += 1
            self.repo.flush()
            return room_view(self.repo, room, actor.id, self.cipher)

    def accept_invitation(self, actor: Identity, room_id: str) -> RoomView:
        self._rate(actor, "join", 30)
        with self.session.begin():
            room = self.repo.room(room_id, lock=True)
            if (
                room is None
                or room.status == "closed"
                or self.repo.room_invite(room_id, actor.id) is None
            ):
                raise HTTPException(404, "This invitation is no longer available.")
            # The same door as a code: same seats, bot replacement and full-room rules.
            self._enter(room, actor)
            return room_view(self.repo, room, actor.id, self.cipher)

    def decline_invitation(self, actor: Identity, room_id: str) -> MeView:
        self._rate(actor, "manage", 30)
        with self.session.begin():
            room = self.repo.room(room_id, lock=True)
            if room and self.repo.delete_invite(room_id, actor.id):
                room.revision += 1
            self.repo.flush()
            return self._me(actor)

    # Secret Santa's private links. A token is derived from the saved draw, never
    # stored, and neither a token, a name nor a pairing is ever written to a log.
    def santa_links(self, actor: Identity, room_id: str) -> SantaLinks:
        """Every person's link, for the organiser of the room's current draw only."""
        self._rate(actor, "santa-links")
        with self.session.begin():
            room = self._room(room_id, actor)
            match = self.repo.match(room.match_id)
            if match is None or match.game_id != "secret-santa":
                raise HTTPException(409, "Start a Secret Santa table and draw the names first.")
            if match.participants != [actor.id]:
                raise HTTPException(404, "This room is unavailable to your player session.")
            if not SecretSantaEngine.is_drawn(match.state):
                raise HTTPException(409, "Draw the names first. The links appear after the draw.")
            secret, number = settings().app_secret, match.state["draw_number"]
            return SantaLinks(links=[
                SantaLink(id=person["id"], name=person["name"],
                          token=link_token(secret, match.id, number, person["id"]))
                for person in match.state["people"]
            ])

    def santa_reveal(self, actor: Identity, token: str) -> SantaReveal:
        """One person's own draw, for whoever holds that person's current link.

        The link is the permission: any signed-in session may use it, the organiser
        need not be present and the room may have closed. A token that is malformed,
        forged, from an earlier draw or for nobody gets one answer and one count.
        """
        self._rate(actor, "santa-reveal", 30)
        self._check_wrong_invites(actor, SANTA_MISSES, SANTA_SLOW_DOWN)
        named = read_token(token)
        if named is not None:
            with self.session.begin():
                reveal = self._open_santa_link(*named, token)
            if reveal is not None:
                return reveal
        raise self._wrong_invite(actor, SANTA_NO_LINK, SANTA_MISSES, SANTA_SLOW_DOWN)

    def _open_santa_link(self, match_id: str, person_id: str, token: str) -> SantaReveal | None:
        match = self.repo.match(match_id)
        if match is None or match.game_id != "secret-santa":
            return None
        # Every move holds this row lock, so the draw cannot change between checking
        # the link and recording that it was opened.
        room = self.repo.room(match.room_id, lock=True)
        self.session.refresh(match)
        draw = SecretSantaEngine.private_draw(match.state, person_id)
        if draw is None or not opens(token, link_token(
            settings().app_secret, match.id, match.state["draw_number"], person_id
        )):
            return None
        opened = SecretSantaEngine.mark_opened(match.state, person_id)
        if opened is not None:
            # The organiser's table shows who has looked. That is all it learns: no
            # receipt or activity entry is written, so nothing else records the visit.
            match.state = opened
            # The match version is the organiser's move counter and stays as it is, so
            # a move they are in the middle of is not refused because someone looked.
            # The room revision alone tells their open table to refresh.
            if room is not None and room.status != "closed" and room.match_id == match.id:
                room.revision += 1
            self.repo.flush()
        return SantaReveal.model_validate(draw)

    # Player progress and earned rewards. Nothing here takes a number from the
    # client: XP, level, streak and badges are recomputed from saved results, and a
    # reward is redeemed or worn only when that computation says it is earned.
    def _progress(
        self, actor: Identity, tz_offset: int, cosmetics: Cosmetics,
        facts: list[MatchFact] | None = None,
    ) -> ProgressView:
        if facts is None:
            facts = self._match_facts(actor)
        return build_progress(actor.id, facts, time.time(), tz_offset, cosmetics)

    def _match_facts(self, actor: Identity) -> list[MatchFact]:
        return [
            MatchFact(
                game_id=game_id,
                created_at=created_at,
                winners=tuple(w for w in result.get("winners") or [] if isinstance(w, str)),
                participants=tuple(p for p in participants if isinstance(p, str)),
                abandoned=bool(result.get("abandoned")),
            )
            for game_id, created_at, result, participants in self.repo.played(actor.id)
        ]

    def progress(self, actor: Identity, tz_offset: int = 0) -> ProgressView:
        """The caller's own progress. A player who has not played yet is at level 1."""
        self._rate(actor, "progress")
        with self.session.begin():
            profile = self.repo.profile(actor.id)
            return self._progress(
                actor, tz_offset, read_cosmetics(profile.cosmetics if profile else None)
            )

    def redeem_reward(self, actor: Identity, reward_id: str, tz_offset: int = 0) -> ProgressView:
        self._rate(actor, "rewards", 30)
        if reward_id not in REWARD_BY_ID:
            raise HTTPException(404, "There is no reward with that name.")
        with self.session.begin():
            profile = self.repo.lock_profile(actor.id)
            cosmetics = read_cosmetics(profile.cosmetics if profile else None)
            facts = self._match_facts(actor)
            view = self._progress(actor, tz_offset, cosmetics, facts)
            reward = next(r for r in view.rewards if r.id == reward_id)
            if reward.state == "locked" or profile is None:
                raise HTTPException(
                    409, f"{reward.name} is not earned yet. {reward.requirement} first."
                )
            if reward.state == "redeemed":
                return view
            cosmetics = Cosmetics(
                cosmetics.claimed | {reward_id}, cosmetics.frame, cosmetics.card_back
            )
            profile.cosmetics = stored_cosmetics(cosmetics)
            self.repo.flush()
            return self._progress(actor, tz_offset, cosmetics, facts)

    def wear(self, actor: Identity, data: CosmeticsInput, tz_offset: int = 0) -> ProgressView:
        self._rate(actor, "cosmetics", 30)
        for chosen, kind, wording in (
            (data.frame, "frame", "a frame"), (data.card_back, "card_back", "a card back"),
        ):
            if chosen is not None and (
                chosen not in REWARD_BY_ID or REWARD_BY_ID[chosen].kind != kind
            ):
                raise HTTPException(422, f"Choose {wording} from your rewards.")
        with self.session.begin():
            profile = self.repo.profile(actor.id)
            # Rooms are locked before the profile, the order a join uses, and only
            # when the frame everyone sees is about to change.
            rooms = (
                self.repo.lock_open_rooms(actor.id)
                if profile is not None and worn_frame(profile.cosmetics) != data.frame else []
            )
            profile = self.repo.lock_profile(actor.id)
            cosmetics = read_cosmetics(profile.cosmetics if profile else None)
            facts = self._match_facts(actor)
            view = self._progress(actor, tz_offset, cosmetics, facts)
            states = {reward.id: reward for reward in view.rewards}
            for chosen in (data.frame, data.card_back):
                if chosen is not None and states[chosen].state != "redeemed":
                    raise HTTPException(
                        409,
                        f"Redeem {states[chosen].name} before wearing it."
                        if states[chosen].state == "available"
                        else f"{states[chosen].name} is not earned yet. "
                             f"{states[chosen].requirement} first.",
                    )
            if profile is None:
                # Nothing to take off: a player with no profile wears nothing.
                return view
            changed = cosmetics.frame != data.frame
            cosmetics = Cosmetics(cosmetics.claimed, data.frame, data.card_back)
            profile.cosmetics = stored_cosmetics(cosmetics)
            if changed:
                # Tables showing this player's seat pick up the new frame.
                for room in rooms:
                    room.revision += 1
            self.repo.flush()
            return self._progress(actor, tz_offset, cosmetics, facts)

    def me(self, actor: Identity) -> MeView:
        with self.session.begin():
            return self._me(actor)

    def _me(self, actor: Identity) -> MeView:
        profile = self.repo.profile(actor.id)
        return MeView(
            profile=self._own_profile(profile) if profile else None,
            anonymous=actor.anonymous,
            rooms=[
                RoomSummary(
                    id=r.id,
                    name=r.name,
                    game_id=r.game_id,
                    status=r.status,
                    players=count,
                    capacity=r.party_limit if r.party_hangout else r.capacity,
                    party_hangout=r.party_hangout,
                )
                for r, count in self.repo.recent_rooms(actor.id)
            ],
            history=[
                MatchSummary(
                    id=m.id,
                    room_id=m.room_id,
                    game_id=m.game_id,
                    winners=m.result["winners"],
                    score=saved_player_score(m, actor.id),
                    created_at=m.created_at,
                )
                for m in self.repo.history(actor.id)
                if m.result is not None
                and actor.id in m.participants
                and not m.result.get("abandoned")
            ],
            # Enough to recognise and answer an invitation; never the room's code or token.
            invitations=[
                InvitationView(
                    room_id=room.id,
                    room_name=room.name,
                    game_id=room.game_id,
                    from_name=sender.name,
                    from_avatar=sender.avatar,
                    players=seated,
                    capacity=room.party_limit if room.party_hangout else room.capacity,
                    party_hangout=room.party_hangout,
                    created_at=invite.created_at,
                )
                for invite, room, sender, seated in self.repo.invitations(actor.id)
            ],
        )
