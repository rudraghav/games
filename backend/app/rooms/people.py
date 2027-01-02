"""How one person is shown to others: the same five fields in rooms, parties, lounges and friends."""

from typing import TypedDict

from app.models import Profile
from app.rooms.photos import photo_for
from app.rooms.progress import worn_frame


class Shown(TypedDict):
    id: str
    name: str
    avatar: int
    frame: str | None
    photo: str | None


def shown(profile: Profile, *, strangers: bool) -> Shown:
    """`strangers`: people this player never invited may be looking, so hide a private photo."""
    return Shown(
        id=profile.id, name=profile.name, avatar=profile.avatar,
        frame=worn_frame(profile.cosmetics), photo=photo_for(profile, strangers),
    )
