"""Private party values shared by the request, position and guest projections."""

from typing import Literal, NamedTuple

PartyZone = Literal["salon", "terrace", "garden", "reef", "stars", "dunes", "frat"]
PartyHeld = Literal["chai", "coffee", "soda", "sweet"]
PartyDance = Literal["sway", "bounce", "spin"]
PartyCue = Literal["wave", "cheer", "landmark", "gather"]


class VoiceRemoval(NamedTuple):
    room_id: str
    zone: str
    voice_id: str
    circle_id: str | None = None
