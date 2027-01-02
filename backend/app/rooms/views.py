import time

from cryptography.fernet import Fernet
from pydantic import ValidationError

from app.core.contracts import GameView
from app.games.registry import ENGINES
from app.lounge.zones import is_listed
from app.models import Match, Member, Room
from app.rooms.adult_content import held_back, redact
from app.rooms.bots import next_bot_view, seated_bots
from app.rooms.photos import photo_for
from app.rooms.progress import worn_frame
from app.rooms.public_actions import PUBLIC_ACTIONS
from app.rooms.repository import Repository
from app.rooms.schemas import (
    CHEERS_SHOWN,
    BotLevel,
    CheerView,
    DoorGuest,
    MemberView,
    MessageView,
    PendingInviteView,
    PublicActionView,
    PublicMoveView,
    RoomView,
    ScreenView,
)

# The viewer a shared screen is projected for. Player ids are UUIDs, so no seat
# can ever be this one, and every engine projects a viewer without a seat as a
# watcher: the table everyone at it can see, and no one's private hand.
SCREEN_VIEWER = "shared-screen"


# The host's shared start countdown, and how long a lapsed one (the host's page went
# away before starting) still shows as "starting" before the lobby comes back.
COUNTDOWN_SECONDS = 3.0
COUNTDOWN_GRACE = 5.0
# A member seen this recently is "connected". The service starts and moves matches by the same rule.
CONNECTED_SECONDS = 45


def connected(member: Member, now: float) -> bool:
    return member.is_bot or now - member.seen_at < CONNECTED_SECONDS


def countdown_left(room: Room, now: float) -> float | None:
    """Seconds left in the start countdown, 0 while the host's start is due, else None."""
    if room.starting_at is None or room.status == "playing":
        return None
    left = room.starting_at - now
    if left < -COUNTDOWN_GRACE:
        return None
    return round(max(0.0, left), 2)


def bot_level(stored: str | None) -> BotLevel:
    """A bot's playing level. Bots seated before levels existed play the full policy."""
    return "easy" if stored == "easy" else "medium" if stored == "medium" else "hard"


def _members(members: list, now: float, strangers: bool) -> list[MemberView]:
    return [
        MemberView(
            id=p.id,
            name=p.name,
            avatar=p.avatar,
            # The one thing about a player's rewards that others see.
            frame=None if m.is_bot else worn_frame(p.cosmetics),
            photo=None if m.is_bot else photo_for(p, strangers),
            ready=m.ready,
            seated=m.seated,
            connected=connected(m, now),
            last_seen=m.seen_at,
            is_bot=m.is_bot,
            bot_level=bot_level(m.bot_level) if m.is_bot else None,
        )
        for m, p in members
    ]


def _activity(repo: Repository, match_id: str) -> list[PublicMoveView]:
    activity = []
    for value in repo.public_activity(match_id):
        try:
            activity.append(PublicMoveView.model_validate(value))
        except ValidationError:
            # Legacy receipts have no history. A malformed optional record
            # must not expose raw data or prevent loading the saved table.
            continue
    return activity


def _missing(members: list, match: Match | None, room: Room, now: float) -> list[str]:
    """Seated players whose presence lease ran out; the match pauses for them."""
    if not match or room.status != "playing":
        return []
    return [
        p
        for p in match.participants
        if not any(m.user_id == p and connected(m, now) for m, _ in members)
    ]


def _held_back(repo: Repository, room: Room, user_id: str) -> bool:
    # Read the membership directly: a member who just left is no longer active,
    # but the response to their leave must stay redacted too.
    viewer = repo.member(room.id, user_id)
    return held_back(
        room.game_id, room.settings,
        viewer.adult_confirmed_at if viewer else None, viewer.is_bot if viewer else False,
    )


def room_view(repo: Repository, room: Room, user_id: str, cipher: Fernet) -> RoomView:
    members = repo.members(room.id)
    match = repo.match(room.match_id)
    participant = bool(match and user_id in match.participants)
    now = time.time()
    missing = _missing(members, match, room, now)
    game = (
        ENGINES[match.game_id].project_view(match.state, user_id)
        if match and participant
        else None
    )
    # An adult edition stays out of this response until the viewer has confirmed.
    adult_required = _held_back(repo, room, user_id)
    if game and adult_required:
        game = redact(game)
    bots = seated_bots(members, match) if match else []
    pending_bot = bool(
        match
        and participant
        and room.status == "playing"
        and not missing
        and next_bot_view(ENGINES[match.game_id], match.state, bots)
    )
    cue = (
        repo.public_action(match.id, match.version)
        if match and participant and match.game_id in PUBLIC_ACTIONS and match.version > 1 else None
    )
    activity = _activity(repo, match.id) if match and participant else []
    # The leave response is a last snapshot, no longer a pass to the party.
    still_here = any(member.user_id == user_id and not member.is_bot for member, _ in members)
    return RoomView(
        id=room.id,
        name=room.name,
        code="" if room.parent_party_id else room.code,
        game_id=room.game_id,
        owner_id=room.owner_id,
        capacity=room.capacity,
        settings=room.settings,
        status=room.status,
        revision=room.revision,
        match_id=room.match_id,
        match_version=match.version if match else None,
        members=_members(members, now, strangers=room.met_strangers),
        messages=[
            MessageView(
                id=m.id, user_id=m.user_id, body=m.body, kind=m.kind, created_at=m.created_at
            )
            for m in repo.messages(room.id)
        ],
        game=game,
        paused=bool(missing),
        missing_players=missing,
        invite_token=cipher.decrypt(room.invite_ciphertext.encode()).decode()
        if room.owner_id == user_id and not room.parent_party_id
        else None,
        # A restricted guest list and pending requests are private to the host.
        pending_invites=[
            PendingInviteView(username=p.username, name=p.name, avatar=p.avatar)
            for _, p in repo.room_invites(room.id)
            if p.username
        ][:20] if room.party_access == "link" or room.owner_id == user_id and still_here else [],
        party_requests=[
            DoorGuest(id=p.id, name=p.name, avatar=p.avatar)
            for p in repo.requested_guests(room, now)
        ] if room.owner_id == user_id and still_here and room.party_access == "approval" else [],
        party_limit=room.party_limit if still_here and room.party_zone else None,
        party_access=room.party_access if still_here and room.party_zone else None,
        party_hangout=room.party_hangout and still_here,
        bot_pending=pending_bot,
        bot_due_at=match.bot_due_at if match and pending_bot else None,
        last_action=PublicActionView.model_validate(cue) if cue else None,
        activity=activity,
        adult_confirmation_required=adult_required,
        parent_party_id=room.parent_party_id,
        party_slot=room.party_slot,
        party_zone=room.party_zone if still_here else None,
        party_doors=room.party_doors if still_here and room.party_zone else [],
        party_locked=room.party_locked if still_here else False,
        listed=is_listed(room.game_id, room.listed_at, room.lounge_spot),
        watching_off=not room.watchable,
        starts_in=countdown_left(room, time.time()),
        cheers=_cheers(repo, room, user_id, now),
    )


def screen_table(game_id: str, state: dict) -> GameView:
    """The table as a watcher with no seat sees it, with no controls.

    Some public actions (catching a missed UNO) are offered to anyone, so they
    are dropped here rather than relying on each engine.
    """
    view = ENGINES[game_id].project_view(state, SCREEN_VIEWER)
    return view.model_copy(update={"actions": [], "hand": []})


# How long a cheer from the rail stays in the views: long enough for every client's
# one-second refresh to catch it; each client shows a cheer once, by its id.
CHEER_SECONDS = 10


def _cheers(repo: Repository, room: Room, user_id: str, now: float) -> list[CheerView]:
    return [
        CheerView(id=m.id, emoji=m.body)
        for m in repo.cheers(room.id, user_id, now - CHEER_SECONDS, CHEERS_SHOWN)
    ]


def screen_view(repo: Repository, room: Room, user_id: str) -> ScreenView:
    """The room as a shared screen shows it: public state only.

    The table is the engine's projection for `SCREEN_VIEWER`, a viewer with no
    seat, so the member who opened the screen gets none of their own hand,
    ticket, dice or answers, and nobody's moves can be made from it. The
    room's 18+ hold applies to the member who asked, exactly as in `room_view`.
    """
    members = repo.members(room.id)
    match = repo.match(room.match_id)
    now = time.time()
    game = screen_table(match.game_id, match.state) if match else None
    adult_required = _held_back(repo, room, user_id)
    if game and adult_required:
        game = redact(game)
    cue = (
        repo.public_action(match.id, match.version)
        if match and match.game_id in PUBLIC_ACTIONS and match.version > 1 else None
    )
    missing = _missing(members, match, room, now)
    return ScreenView(
        id=room.id,
        name=room.name,
        code="" if room.parent_party_id else room.code,
        game_id=room.game_id,
        owner_id=room.owner_id,
        capacity=room.capacity,
        settings=room.settings,
        status=room.status,
        revision=room.revision,
        match_id=room.match_id,
        match_version=match.version if match else None,
        members=_members(members, now, strangers=room.met_strangers),
        game=game,
        paused=bool(missing),
        missing_players=missing,
        last_action=PublicActionView.model_validate(cue) if cue else None,
        activity=_activity(repo, match.id) if match else [],
        adult_confirmation_required=adult_required,
        cheers=_cheers(repo, room, user_id, now),
    )
