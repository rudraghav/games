"""Private party values shared by the request, position and guest projections."""

from typing import Literal, NamedTuple

PartyZone = Literal["salon", "terrace", "garden", "reef", "stars", "dunes", "frat"]
PartyAccess = Literal["link", "named", "approval"]
# The private door map holds expiry timestamps for requests (UUID keys) and
# one-use approvals (prefixed UUIDs). An approval is never a durable invitation.
APPROVED = "approved:"
PartyHeld = Literal["chai", "coffee", "soda", "sweet"]
PartyDance = Literal["sway", "bounce", "spin"]
PartyCue = Literal["wave", "cheer", "landmark", "gather"]


class VoiceRemoval(NamedTuple):
    room_id: str
    zone: str
    voice_id: str
    circle_id: str | None = None
