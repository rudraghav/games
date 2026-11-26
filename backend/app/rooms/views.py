import time

from cryptography.fernet import Fernet
from pydantic import ValidationError

from app.games.registry import ENGINES
from app.models import Room
from app.rooms.adult_content import held_back, redact
from app.rooms.bots import next_bot_view
from app.rooms.progress import worn_frame
from app.rooms.public_actions import PUBLIC_ACTIONS
from app.rooms.repository import Repository
from app.rooms.schemas import (
    BotLevel,
    MemberView,
    MessageView,
    PendingInviteView,
    PublicActionView,
    PublicMoveView,
    RoomView,
)


def bot_level(stored: str | None) -> BotLevel:
    """A bot's playing level. Bots seated before levels existed play the full policy."""
    return "easy" if stored == "easy" else "medium" if stored == "medium" else "hard"


def room_view(repo: Repository, room: Room, user_id: str, cipher: Fernet) -> RoomView:
    members = repo.members(room.id)
    match = repo.match(room.match_id)
    participant = bool(match and user_id in match.participants)
    now = time.time()
    missing = (
        [
            p
            for p in match.participants
            if not any(m.user_id == p and (m.is_bot or now - m.seen_at < 45) for m, _ in members)
        ]
        if match and room.status == "playing"
        else []
    )
    game = (
        ENGINES[match.game_id].project_view(match.state, user_id)
        if match and participant
        else None
    )
    # An adult edition stays out of this response until the viewer has confirmed.
    # Read the membership directly: a member who just left is no longer active,
    # but the response to their leave must stay redacted too.
    viewer = repo.member(room.id, user_id)
    adult_required = held_back(
        room.game_id, room.settings,
        viewer.adult_confirmed_at if viewer else None, viewer.is_bot if viewer else False,
    )
    if game and adult_required:
        game = redact(game)
    bots = [
        m for m, _ in members if m.is_bot and m.seated and match and m.user_id in match.participants
    ]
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
    activity = []
    if match and participant:
        for value in repo.public_activity(match.id):
            try:
                activity.append(PublicMoveView.model_validate(value))
            except ValidationError:
                # Legacy receipts have no history. A malformed optional record
                # must not expose raw data or prevent loading the saved table.
                continue
    return RoomView(
        id=room.id,
        name=room.name,
        code=room.code,
        game_id=room.game_id,
        owner_id=room.owner_id,
        capacity=room.capacity,
        settings=room.settings,
        status=room.status,
        revision=room.revision,
        match_id=room.match_id,
        match_version=match.version if match else None,
        members=[
            MemberView(
                id=p.id,
                name=p.name,
                avatar=p.avatar,
                # The one thing about a player's rewards that others see.
                frame=None if m.is_bot else worn_frame(p.cosmetics),
                ready=m.ready,
                seated=m.seated,
                connected=m.is_bot or now - m.seen_at < 45,
                last_seen=m.seen_at,
                is_bot=m.is_bot,
                bot_level=bot_level(m.bot_level) if m.is_bot else None,
            )
            for m, p in members
        ],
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
        if room.owner_id == user_id
        else None,
        # Only members receive a room view, so only they see who has been asked.
        pending_invites=[
            PendingInviteView(username=p.username, name=p.name, avatar=p.avatar)
            for _, p in repo.room_invites(room.id)
            if p.username
        ][:20],
        bot_pending=pending_bot,
        bot_due_at=match.bot_due_at if match and pending_bot else None,
        last_action=PublicActionView.model_validate(cue) if cue else None,
        activity=activity,
        adult_confirmation_required=adult_required,
    )
