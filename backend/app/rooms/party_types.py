"""Private party values shared by the request, position and guest projections."""

from typing import Literal, NamedTuple, TypedDict

PartyZone = Literal[
    "salon", "terrace", "garden", "reef", "stars", "dunes", "frat", "beach", "fair", "lodge",
]
# How far a guest can stand from the middle of the map, along x and z. The rooms seen from above
# are larger. The web's layout test checks that every floor fits.
ROOM_REACH = (18, 12)
WIDE_REACH = (32, 23)
WIDE: frozenset[PartyZone] = frozenset({"beach", "fair", "lodge"})
PartyAccess = Literal["link", "named", "approval"]
# The private door map holds expiry timestamps for requests (UUID keys) and
# one-use approvals (prefixed UUIDs). An approval is never a durable invitation.
APPROVED = "approved:"
PartyHeld = Literal["chai", "coffee", "soda", "sweet"]
PartyDance = Literal["sway", "bounce", "spin"]
# The party's one shared record. Names and files live with the player in the web app.
PartyRecord = Literal[
    "house-warming", "terrace-gold", "baraat-bass", "monsoon-dub", "night-bus-home",
    "courtyard", "afterglow",
]
# What is already playing when the first guest arrives.
OPENING_RECORD: dict[PartyZone, PartyRecord] = {
    "salon": "night-bus-home", "terrace": "monsoon-dub", "garden": "night-bus-home",
    "reef": "monsoon-dub", "stars": "house-warming", "dunes": "baraat-bass", "frat": "terrace-gold",
    "beach": "monsoon-dub", "fair": "terrace-gold", "lodge": "house-warming",
}
SILENCE = "off"
# Every record fits this many milliseconds a whole number of times (64 s and 24 s loops), so the
# position can wrap without a jump.
RECORD_CYCLE = 192_000
# Seconds in one bar at 120 BPM.
RECORD_BAR = 2
# A guest's pick keeps the floor this long before another guest can change it.
RECORD_HOLD = 20
# A party is at most this many spaces with doors between them, the main one included.
PARTY_SPACES = 3
# The tables friends can play each other at, and which of them stand in each space.
HouseTable = Literal["pong", "flip", "pool", "darts"]
HOUSES: dict[PartyZone, tuple[HouseTable, ...]] = {
    "frat": ("pong", "flip", "pool", "darts"),
    "beach": ("pong", "pool"),
    "fair": ("pong", "flip", "darts"),
    "lodge": ("pool", "darts"),
}
PartyCue = Literal["wave", "cheer", "landmark", "gather"]
# Questions in one round of "Walk your answer".
ROUND_QUESTIONS = 6


class PartyRoundSaved(TypedDict):
    id: str
    # Who started it. They and the host can move it on.
    by: str
    # The questions in order. Only the one being asked ever leaves the server.
    questions: list[str]
    # The clock: this question was asked at this moment, and the rest follow from it.
    index: int
    since: float


class PartyQuestionSaved(TypedDict, total=False):
    # Whether the host lets every guest start a round.
    guests: bool
    round: PartyRoundSaved | None
    # Questions this party has already had, so a second round is new.
    asked: list[str]


# Friends in one Last Local run. The first seat is the host, whose browser runs the game.
RUN_SEATS = 4


class PartyRunSeatSaved(TypedDict):
    user: str
    # This player's name on the run's data channel. A new one for every pass.
    link: str


class PartyRunSaved(TypedDict):
    id: str
    playing: bool
    seats: list[PartyRunSeatSaved]


class VoiceRemoval(NamedTuple):
    room_id: str
    zone: str
    voice_id: str
    circle_id: str | None = None
