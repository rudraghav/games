"""Who may act in a room. The rooms and lounge services check it the same way."""

from fastapi import HTTPException

from app.models import Member, Room
from app.rooms.repository import Repository


def active_member(
    repo: Repository, room_id: str, user_id: str, *, lock: bool = False,
) -> tuple[Room, Member]:
    """The room and this person's place in it, or a 404 that never says which was missing."""
    room = repo.room(room_id, lock)
    member = repo.member(room_id, user_id)
    if room is None or member is None or not member.active or member.is_bot:
        raise HTTPException(404, "This room is unavailable to your player session.")
    return room, member


def require_host(room: Room, user_id: str) -> None:
    if room.owner_id != user_id:
        raise HTTPException(403, "Only the host can do that.")
