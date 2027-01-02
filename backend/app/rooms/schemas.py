from typing import Any, Literal, Self, get_args
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.contracts import Action, CardView, GameView
from app.games.tarot.reading import Reading
from app.games.tarot.style import ReadingStyle
from app.rooms.party_types import (
    PARTY_SPACES,
    RECORD_CYCLE,
    ROOM_REACH,
    ROUND_QUESTIONS,
    RUN_SEATS,
    WIDE,
    WIDE_REACH,
    HouseTable,
    PartyAccess,
    PartyCue,
    PartyDance,
    PartyHeld,
    PartyRecord,
    PartyZone,
)
from app.rooms.photos import PHOTO_LETTERS


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")


# The room-wide ceiling. Each game is still bounded by its own manifest's
# min_players/max_players; these only cap what any room can ask for.
ROOM_SEATS = 20
ROOM_BOTS = ROOM_SEATS - 1
# Everyone a room holds: its seats plus room for watchers.
ROOM_MEMBERS = ROOM_SEATS + 10
# Enough for a table at once; a full lounge asks a few times, a few pictures each.
PHOTOS_AT_ONCE = 12

# "hard" is each game's full policy; "medium" and "easy" make deliberate slips.
BotLevel = Literal["easy", "medium", "hard"]


def readable_name(value: str) -> str:
    value = " ".join(value.split())
    if not value or any(ord(c) < 32 for c in value):
        raise ValueError("Choose a readable display name.")
    return value


def clean_username(value: str) -> str:
    """A handle people can be found by: 3 to 20 of a-z, 0-9 and underscore."""
    value = value.strip().removeprefix("@").lower()
    if not 3 <= len(value) <= 20 or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789_" for c in value):
        raise ValueError("Use 3 to 20 letters, numbers or underscores.")
    return value


class ProfileInput(Request):
    name: str = Field(min_length=1, max_length=30)
    avatar: int = Field(default=0, ge=0, le=7)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return readable_name(value)


class UsernameInput(Request):
    username: str = Field(min_length=3, max_length=21)

    @field_validator("username")
    @classmethod
    def clean(cls, value: str) -> str:
        return clean_username(value)


class BotSeat(Request):
    """One bot the host seats: an optional name of their own and how well it plays."""

    name: str | None = Field(default=None, min_length=1, max_length=30)
    level: BotLevel = "hard"

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        return None if value is None else readable_name(value)


def _no_default(schema: dict[str, Any]) -> None:
    """A field omitted from responses when false has no default for clients to assume."""
    schema.pop("default", None)


class CreateRoom(ProfileInput):
    party_zone: PartyZone | None = None
    party_limit: int = Field(
        default=ROOM_MEMBERS, ge=2, le=ROOM_MEMBERS, strict=True, json_schema_extra=_no_default,
    )
    party_access: PartyAccess = Field(default="link", json_schema_extra=_no_default)
    party_hangout: bool = Field(default=False, strict=True, json_schema_extra=_no_default)
    # A game-free room reserves a registry key, never a match or a seat.
    game_id: str = Field(default="uno", json_schema_extra=_no_default)
    room_name: str = Field(default="Game night", min_length=1, max_length=60)
    capacity: int = Field(default=4, ge=1, le=ROOM_SEATS)
    settings: dict[str, bool] = Field(default_factory=dict)
    bots: int = Field(default=0, ge=0, le=ROOM_BOTS)
    # When given, these seats replace the plain `bots` count.
    bot_seats: list[BotSeat] | None = Field(default=None, max_length=ROOM_BOTS)

    @model_validator(mode="after")
    def check_door(self) -> "CreateRoom":
        if not self.party_hangout and "game_id" not in self.model_fields_set:
            raise ValueError("Choose a game for this room.")
        if not self.party_zone and (
            self.party_limit != ROOM_MEMBERS or self.party_access != "link" or self.party_hangout
        ):
            raise ValueError("Choose a destination for your party.")
        if self.party_hangout and (
            self.game_id != "uno" or self.settings or self.bots or self.bot_seats
        ):
            raise ValueError("Choose your first game before setting rules or adding bots.")
        return self


class QuickPlay(Request):
    request_id: UUID
    bot_count: int | None = Field(default=None, ge=0, le=ROOM_BOTS, strict=True)


class JoinRoom(ProfileInput):
    invite: str = Field(min_length=6, max_length=100)


class RoomSettings(Request):
    game_id: str
    capacity: int = Field(ge=1, le=ROOM_SEATS)
    settings: dict[str, bool] = Field(default_factory=dict)


class PartySettings(Request):
    """A null destination ends the private party and unlocks the door."""

    zone: PartyZone | None
    locked: bool = Field(strict=True)
    party_limit: int | None = Field(default=None, ge=2, le=ROOM_MEMBERS, strict=True)
    party_access: PartyAccess | None = None
    # Spaces joined to this one by a door. Leave it out to keep the doors as they are.
    doors: list[PartyZone] | None = Field(default=None, max_length=PARTY_SPACES - 1)

    @model_validator(mode="after")
    def distinct_doors(self) -> "PartySettings":
        doors = self.doors or []
        if len(set(doors)) != len(doors) or self.zone in doors or (doors and self.zone is None):
            raise ValueError("Choose different spaces to join together.")
        return self


class PartyEntryReview(Request):
    user_id: UUID
    approve: bool = Field(strict=True)


class PartyTableVisit(Request):
    zone: PartyZone


class PartyPlace(PartyTableVisit):
    """Where a guest stands. Each space has its own size."""

    x: float = Field(ge=-WIDE_REACH[0], le=WIDE_REACH[0], allow_inf_nan=False, strict=True)
    z: float = Field(ge=-WIDE_REACH[1], le=WIDE_REACH[1], allow_inf_nan=False, strict=True)

    @model_validator(mode="after")
    def on_the_floor(self) -> Self:
        if self.zone not in WIDE and (abs(self.x) > ROOM_REACH[0] or abs(self.z) > ROOM_REACH[1]):
            raise ValueError("That is outside this space.")
        return self


class PartyArrival(PartyPlace):
    """Where a guest comes out after walking through a door."""


class PartyTableOpen(PartyTableVisit):
    slot: int = Field(ge=0, le=3, strict=True)
    game_id: str = Field(pattern=r"^[a-z][a-z0-9-]{0,31}$")
    capacity: int = Field(ge=2, le=ROOM_SEATS, strict=True)


class PartyAnswer(Request):
    """The half of the floor this guest stands on, or walks to, for one question of one round."""

    round_id: UUID
    index: int = Field(ge=0, lt=ROUND_QUESTIONS, strict=True)
    side: Literal[0, 1]


class PartyQuestionAction(Request):
    """Run the icebreaker: start a round, move it on, end it, or say who may start one."""

    zone: PartyZone
    action: Literal["start", "skip", "stop", "allow", "disallow"]
    round_id: UUID | None = None
    # The question being skipped, so two quick taps skip one.
    index: int | None = Field(default=None, ge=0, lt=ROUND_QUESTIONS, strict=True)

    @model_validator(mode="after")
    def fields_for_action(self) -> "PartyQuestionAction":
        if (self.action in ("skip", "stop")) != (self.round_id is not None) or (
            (self.action == "skip") != (self.index is not None)
        ):
            raise ValueError("Check the question and try again.")
        return self


class PartyPulse(PartyPlace):
    # The last complete, member-specific directory this tab received.
    tables_revision: int | None = Field(default=None, ge=0, strict=True)
    held: PartyHeld | None = None
    dance: PartyDance | None = None
    cue: PartyCue | None = None
    # Who a wave is for. Without one it is for everybody.
    cue_to: UUID | None = None
    answer: PartyAnswer | None = None
    voice_id: UUID | None = None
    # The house table this guest has open, playing or watching.
    table: HouseTable | None = None


class HousePoint(Request):
    """A place on the table's own drawing. Pool aims may point past the rail."""

    x: float = Field(ge=-100, le=840, allow_inf_nan=False)
    y: float = Field(ge=-100, le=532, allow_inf_nan=False)


class HouseAction(Request):
    """Sit down, throw, or stand up at one of the tables in the space this guest is in."""

    table: HouseTable
    action: Literal["sit", "leave", "shoot", "pass", "again"]
    # Which game and which throw this answers, so a late or repeated request cannot play twice.
    round: int | None = Field(default=None, ge=0, strict=True)
    turns: int | None = Field(default=None, ge=0, strict=True)
    aim: HousePoint | None = None
    force: float | None = Field(default=None, ge=0, le=1, allow_inf_nan=False)

    @model_validator(mode="after")
    def fields_for_action(self) -> "HouseAction":
        if (
            (self.action == "shoot") != (self.aim is not None and self.force is not None)
            or (self.action in ("shoot", "pass")) != (self.turns is not None)
            or (self.action in ("shoot", "pass", "again")) != (self.round is not None)
        ):
            raise ValueError("Check the table and try again.")
        return self


class PartyRunAction(Request):
    """Start or join a Last Local run with friends at this party, or leave it."""

    zone: PartyZone
    action: Literal["open", "join", "play", "rest", "leave"]
    run_id: UUID | None = None
    # The pass being handed back. An old tab cannot take a newer one out of the run.
    link: UUID | None = None

    @model_validator(mode="after")
    def fields_for_action(self) -> "PartyRunAction":
        if (self.action == "open") != (self.run_id is None) or (
            (self.action == "leave") != (self.link is not None)
        ):
            raise ValueError("Check the run and try again.")
        return self


class PartyFriends(Request):
    """Ask friends to a party, or take the invitation back."""

    user_ids: list[UUID] = Field(min_length=1, max_length=20)
    cancel: bool = False


class PartyFriendsView(BaseModel):
    """Which of your friends have an invitation to this party waiting."""

    asked: list[str]


class PartyRecordChoice(Request):
    """Put a record on for everyone. Null stops the music."""

    zone: PartyZone
    record: PartyRecord | None


# The most people in one conversation. From five up, the web app offers to split it.
CIRCLE_MEMBERS = 8


class PartyCircleAction(Request):
    zone: PartyZone
    action: Literal[
        "invite", "accept", "decline", "cancel", "leave", "send", "join", "split", "open", "close",
    ]
    # The circle you are in now. An offer or an open circle is named by who hosts it instead.
    circle_id: UUID | None = None
    target_id: UUID | None = None
    offer_id: UUID | None = None
    text: str | None = Field(default=None, min_length=1, max_length=160, repr=False)

    @field_validator("text")
    @classmethod
    def readable(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = " ".join(value.split())
        if not value or any(ord(c) < 32 or 0x202A <= ord(c) <= 0x202E for c in value):
            raise ValueError("Enter a short message.")
        return value

    @model_validator(mode="after")
    def fields_for_action(self) -> "PartyCircleAction":
        if (
            (self.action == "send") != (self.text is not None)
            or (self.action in ("accept", "decline")) != (self.offer_id is not None)
            or (self.action in ("invite", "join", "split") and self.target_id is None)
            or (
                self.action not in ("invite", "cancel", "join", "split")
                and self.target_id is not None
            )
            or (self.action == "join" and self.circle_id is not None)
            or (
                self.action in ("send", "leave", "cancel", "split", "open", "close")
                and self.circle_id is None
            )
        ):
            raise ValueError("Check your circle and try again.")
        return self


class PartyCircleNote(BaseModel):
    id: str
    user_id: str
    text: str = Field(max_length=160, repr=False)


class PartyCircleOffer(BaseModel):
    id: str
    host_id: str
    member_ids: list[str] = Field(min_length=1, max_length=CIRCLE_MEMBERS - 1)


class PartyCircleGroup(BaseModel):
    """A conversation as anyone across the room sees it. Never its identity, notes or invitations."""

    host_id: str
    member_ids: list[str] = Field(min_length=2, max_length=CIRCLE_MEMBERS)
    open: bool


class PartyCircleView(BaseModel):
    id: str | None = None
    host_id: str | None = None
    member_ids: list[str] = Field(default_factory=list, max_length=CIRCLE_MEMBERS)
    # Anyone at the party may walk up and join, and people nearby can hear it.
    open: bool = False
    pending_id: str | None = None
    offer: PartyCircleOffer | None = None
    notes: list[PartyCircleNote] = Field(default_factory=list, max_length=8, repr=False)


class PartyVoiceJoin(Request):
    circle_id: UUID | None = None
    zone: PartyZone
    confirmed_adult: bool = Field(strict=True)

    @field_validator("confirmed_adult")
    @classmethod
    def confirmed(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Voice is for adults who confirm they are 18 or older.")
        return value


class PartyVoiceLeave(Request):
    zone: PartyZone
    voice_id: UUID


class PartyVoiceGrant(BaseModel):
    url: str
    token: str = Field(repr=False)
    voice_id: str
    # Whether this pass also lets the guest show their camera to the same people.
    camera: bool = False


class PartyVoicePeer(BaseModel):
    user_id: str
    voice_id: str


class Ready(Request):
    ready: bool


class Countdown(Request):
    # True stops a running countdown; false (the default) starts or restarts it.
    cancel: bool = False


class AddBots(Request):
    count: int = Field(default=1, ge=1, le=ROOM_BOTS)
    level: BotLevel = "hard"
    # A name of the host's choosing; only for a single bot.
    name: str | None = Field(default=None, min_length=1, max_length=30)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        return None if value is None else readable_name(value)


class UpdateBot(Request):
    name: str | None = Field(default=None, min_length=1, max_length=30)
    level: BotLevel | None = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        return None if value is None else readable_name(value)


class RoomInviteInput(Request):
    username: str = Field(min_length=3, max_length=21)

    @field_validator("username")
    @classmethod
    def clean(cls, value: str) -> str:
        return clean_username(value)


class DriveBots(Request):
    match_id: UUID
    expected_version: int = Field(ge=1)


class Move(Request):
    match_id: UUID
    action_id: UUID
    expected_version: int = Field(ge=1)
    action: Action


class ChatInput(Request):
    body: str = Field(min_length=1, max_length=300)
    kind: Literal["message", "reaction"] = "message"


class ProfileView(BaseModel):
    id: str
    name: str
    avatar: int
    # An avatar frame the player earned and chose to wear. Everyone at the table sees it.
    frame: str | None = None
    # The id of a photo the reader may see (`POST /v1/photos`), or None for initials.
    photo: str | None = None


class PhotoInput(Request):
    """A square JPEG as base64. Without one, only who may see the current photo changes."""

    image: str | None = Field(default=None, min_length=1, max_length=PHOTO_LETTERS)
    # Shown to strangers in public lounges too. Needs a Google account and an adult's word.
    public: bool = False
    confirmed_adult: bool = False

    @model_validator(mode="after")
    def adults_only_in_public(self) -> "PhotoInput":
        if self.public and not self.confirmed_adult:
            raise ValueError("Showing your photo to strangers is for adults who confirm they are 18 or older.")
        return self


class PhotoRequest(Request):
    ids: list[UUID] = Field(min_length=1, max_length=PHOTOS_AT_ONCE)


class PhotoView(BaseModel):
    id: str
    # A 256 x 256 JPEG, as base64.
    image: str


class PhotoList(BaseModel):
    """The photos the reader may see. One they may not see is left out, without a reason."""

    photos: list[PhotoView]


class PartyGuest(ProfileView):
    x: float
    z: float
    held: PartyHeld | None
    dance: PartyDance | None = None
    cue: PartyCue | None
    cue_id: str | None
    # This wave is for the guest reading it. Nobody else is told who a wave was for.
    cue_for_you: bool = False


class PartyElsewhere(ProfileView):
    """Someone in another of the party's linked spaces: who and where, never what they are doing."""

    zone: PartyZone
    # Set while the host calls everyone over, so guests behind another door hear about it.
    calling: str | None = None


class PartyTableView(BaseModel):
    """Admission summary for one rug. No names, invitation, chat or match data."""

    id: str
    slot: int = Field(ge=0, le=3)
    game_id: str
    capacity: int = Field(ge=1, le=ROOM_SEATS)
    seated: int = Field(ge=0, le=ROOM_SEATS)
    status: str = Field(pattern=r"^(lobby|playing|finished)$")
    joined: bool
    my_seat: bool
    can_close: bool


class PartyOrigin(BaseModel):
    """A room backing a social gathering has no active main game yet."""

    party_hangout: bool = Field(
        default=False, exclude_if=lambda value: not value, json_schema_extra=_no_default,
    )


class HouseSpot(BaseModel):
    x: float
    y: float


class HouseBall(HouseSpot):
    id: int


class HouseDart(BaseModel):
    seat: int = Field(ge=0, le=1)
    at: HouseSpot


class HouseMatch(BaseModel):
    """Everything on the table. Nothing in these four games is hidden from anyone."""

    game: HouseTable
    turn: int = Field(ge=0, le=1)
    scores: list[int] = Field(min_length=2, max_length=2)
    turns: int = Field(ge=0)
    result: Literal[0, 1, "draw"] | None
    cups: list[list[int]] = Field(min_length=2, max_length=2)
    darts: list[HouseDart] = Field(max_length=6)
    balls: list[HouseBall] = Field(max_length=8)
    last: str


class HouseShot(BaseModel):
    """The latest throw, so every screen can replay it from the table before it."""

    seat: int = Field(ge=0, le=1)
    turns: int = Field(ge=0)
    aim: HouseSpot
    force: float


class HouseSeating(BaseModel):
    """Who is at one table, for the map and the guide."""

    table: HouseTable
    seats: list[str | None] = Field(min_length=2, max_length=2)
    queue: list[str] = Field(max_length=6)
    # Changes with every new game at this table.
    round: int = Field(ge=0)
    scores: list[int] = Field(min_length=2, max_length=2)
    turn: int | None
    over: bool


class HouseTableView(HouseSeating):
    match: HouseMatch | None
    shot: HouseShot | None
    # The player whose turn it is has been quiet long enough to pass.
    idle: bool


class PartyRunSeat(BaseModel):
    user_id: str
    name: str
    # Only the people in a run learn each other's names on its channel.
    link: str | None


class PartyRun(BaseModel):
    """Friends playing Last Local together. The first seat hosts it."""

    id: str
    seats: list[PartyRunSeat] = Field(min_length=1, max_length=RUN_SEATS)
    playing: bool


class PartyRunGrant(BaseModel):
    """A one-minute pass to one run's data channel, for the tab that asked."""

    url: str
    token: str
    link: str
    run: PartyRun


class PartyDeck(BaseModel):
    """What the DJ is playing. Every guest starts at the same moment of the same record."""

    record: PartyRecord | None
    # Changes with every pick, so putting the same record on again is still news.
    pick_id: str
    # Who chose it, while they are here to see. Nobody chose the opening record.
    by: str | None
    elapsed_ms: int = Field(ge=0, lt=RECORD_CYCLE)


class PartyAgreement(BaseModel):
    """One other guest who stood where you stood. Sent only to the two of you."""

    user_id: str
    agreed: int = Field(ge=1)
    of: int = Field(ge=1)


class PartyQuestionView(BaseModel):
    """What the whole floor is answering. The server's clock decides when each part ends."""

    # The host can always start a round. This says whether every guest may.
    guests_may_start: bool = False
    round_id: str | None = None
    # "ask" while people walk, "result" once the answers are in, "end" after the last question.
    phase: Literal["ask", "result", "end"] | None = None
    index: int = Field(default=0, ge=0, lt=ROUND_QUESTIONS)
    total: int = ROUND_QUESTIONS
    text: str | None = None
    options: list[str] = Field(default_factory=list, max_length=2)
    ends_in_ms: int = Field(default=0, ge=0)
    # Whether this guest may skip or stop it.
    can_run: bool = False
    # Your own answer so far. The others stay out until the time is up.
    side: Literal[0, 1] | None = None
    # Who stood where, among the people you can see. Empty until the result.
    sides: list[list[str]] = Field(default_factory=list, max_length=2)
    match: PartyAgreement | None = None


class PartyKeepsake(BaseModel):
    """What one guest takes home. Counts and one name, all of it something they already saw."""

    zone: PartyZone
    arrived_at: float
    # Everyone who came, except anyone hidden from this guest.
    came: int = Field(ge=1)
    won: int = Field(ge=0)
    match: PartyAgreement | None


class PartyView(PartyOrigin):
    tables_omitted: bool = Field(
        default=False, exclude_if=lambda value: not value, json_schema_extra=_no_default,
    )
    circle: PartyCircleView | None = None
    # Every conversation in this space with two or more people in it.
    circles: list[PartyCircleGroup] = Field(default_factory=list, max_length=ROOM_MEMBERS // 2)
    # The icebreaker, while one runs. Never the questions still to come.
    question: PartyQuestionView | None = None
    beat_ms: int | None = Field(default=None, ge=0, lt=8000)
    deck: PartyDeck | None = None
    tables: list[PartyTableView] = Field(default_factory=list, max_length=4)
    # Every linked space, the main one first. Empty when the party has a single space.
    spaces: list[PartyZone] = Field(default_factory=list, max_length=PARTY_SPACES)
    elsewhere: list[PartyElsewhere] = Field(default_factory=list, max_length=ROOM_MEMBERS)
    # This space's own tables with someone at them, and the one this guest has open.
    house: list[HouseSeating] = Field(default_factory=list, max_length=4)
    house_table: HouseTableView | None = None
    # Last Local runs friends are in, and whether this server can connect a new one.
    runs: list[PartyRun] = Field(default_factory=list, max_length=6)
    runs_available: bool
    zone: PartyZone
    owner_id: str
    revision: int
    people: list[PartyGuest] = Field(max_length=ROOM_MEMBERS)
    voice_available: bool
    # None with no current voice consent. [] means connected but alone.
    voice_peers: list[PartyVoicePeer] | None


class OwnProfileView(ProfileView):
    """A player's own profile. The username is never part of another player's view of them."""

    username: str | None = None
    photo_public: bool = False
    # The card back this player chose for their own screen.
    card_back: str | None = None


class StreakView(BaseModel):
    """Days in a row with at least one finished game, counted in the player's own day."""

    current: int = Field(ge=0)
    best: int = Field(ge=0)
    played_today: bool


class ProgressTotals(BaseModel):
    games: int = Field(ge=0)
    wins: int = Field(ge=0)
    different_games: int = Field(ge=0)
    with_friends: int = Field(ge=0)


class BadgeView(BaseModel):
    id: str
    name: str
    description: str
    earned: bool
    # Progress toward the badge, capped at the goal.
    value: int = Field(ge=0)
    goal: int = Field(ge=1)


class RewardView(BaseModel):
    """A cosmetic earned by playing. `locked` until its requirement is met, then
    `available` to redeem, then `redeemed` and free to wear."""

    id: str
    kind: Literal["frame", "card_back"]
    name: str
    requirement: str
    state: Literal["locked", "available", "redeemed"]
    equipped: bool
    value: int = Field(ge=0)
    goal: int = Field(ge=1)


class ProgressView(BaseModel):
    """A player's own progress, worked out from their finished games. Private to them."""

    xp: int = Field(ge=0)
    level: int = Field(ge=1)
    # XP at which this level began and at which the next begins.
    level_xp: int = Field(ge=0)
    next_level_xp: int = Field(ge=1)
    streak: StreakView
    totals: ProgressTotals
    badges: list[BadgeView] = Field(default_factory=list, max_length=40)
    rewards: list[RewardView] = Field(default_factory=list, max_length=40)


class CosmeticsInput(Request):
    """What to wear. None takes a frame off or returns to the standard card back."""

    frame: str | None = Field(default=None, max_length=32)
    card_back: str | None = Field(default=None, max_length=32)


class PlayerHit(BaseModel):
    """A player found by username. Carries no account or room identifier."""

    username: str
    name: str
    avatar: int


class PlayerSearch(BaseModel):
    players: list[PlayerHit] = Field(default_factory=list, max_length=8)


class MemberView(ProfileView):
    ready: bool
    seated: bool
    connected: bool
    last_seen: float
    is_bot: bool = False
    bot_level: BotLevel | None = None


class PendingInviteView(BaseModel):
    """Someone invited to this room by username who has not answered yet."""

    username: str
    name: str
    avatar: int


class InvitationView(PartyOrigin):
    """An invitation waiting for the signed-in player."""

    room_id: str
    room_name: str
    game_id: str
    from_name: str
    from_avatar: int
    players: int
    capacity: int
    created_at: float


class SantaLink(BaseModel):
    """One person's private Secret Santa link. Only the organiser receives these."""

    id: str
    name: str
    token: str = Field(min_length=20, max_length=120)


class SantaLinks(BaseModel):
    links: list[SantaLink] = Field(default_factory=list, max_length=30)


class SantaReveal(BaseModel):
    """What one person's private link shows: their own draw and the event, nothing else."""

    title: str
    # Days since 1 January 2020, or None when no date is set.
    day: int | None = None
    location: str = ""
    budget: str = ""
    giver_name: str
    recipient_name: str


class InviteCard(BaseModel):
    """What a host's secret invite link shows in a chat app's link preview (house-party C11).

    Only the long link answers, never a room code (a million codes can be scanned), and never
    for a closed or 18+ room: the web server draws the card from these and nothing else.
    """

    game_id: str
    host_name: str
    seats_left: int
    seats_total: int
    playing: bool


class RoomLookup(PartyOrigin):
    """Where a room code or invite leads for a player who is already in that room."""

    id: str
    game_id: str


class MessageView(BaseModel):
    id: str
    user_id: str
    body: str
    kind: str
    created_at: float


# The reactions a room offers; watchers cheer from the rail with the same six.
Reaction = Literal["❤️", "😂", "🔥", "👏", "😮", "🎉"]
REACTIONS: tuple[str, ...] = get_args(Reaction)
CHEERS_SHOWN = 12


class CheerView(BaseModel):
    """A cheer someone watching from the lounge sent the table. It names nobody."""

    id: str
    emoji: str


class PublicActionView(BaseModel):
    version: int = Field(ge=2)
    actor_id: str
    type: str
    amount: int | None = Field(default=None, ge=0)


class PublicMoveView(BaseModel):
    """A committed public description, never a stored submitted action."""

    version: int = Field(ge=2)
    actor_id: str
    type: str
    label: str = Field(min_length=1, max_length=160)
    targets: list[str] = Field(default_factory=list, max_length=10)
    amount: int | None = Field(default=None, ge=0)
    cards: list[CardView] = Field(default_factory=list, max_length=12)
    destination: str | None = Field(default=None, max_length=80)
    count: int | None = Field(default=None, ge=0)


class RoomBanView(BaseModel):
    """Someone the host banned from this room. Shown to the host only."""

    user_id: str
    name: str
    avatar: int
    created_at: float


class RoomBanList(BaseModel):
    bans: list[RoomBanView]


class DoorGuest(BaseModel):
    id: str
    name: str
    avatar: int


class RoomView(PartyOrigin):
    id: str
    name: str
    code: str
    game_id: str
    owner_id: str
    capacity: int
    settings: dict[str, bool]
    status: str
    revision: int
    match_id: str | None
    match_version: int | None
    members: list[MemberView]
    messages: list[MessageView]
    game: GameView | None
    paused: bool
    missing_players: list[str]
    invite_token: str | None = None
    pending_invites: list[PendingInviteView] = Field(default_factory=list, max_length=20)
    bot_pending: bool = False
    bot_due_at: float | None = None
    last_action: PublicActionView | None = None
    activity: list[PublicMoveView] = Field(default_factory=list, max_length=80)
    # True while the room uses an adult (18+) edition this viewer has not confirmed:
    # `game` then carries no adult text. Omitted when false, so the schema lists
    # no default and generated clients type it as optional.
    adult_confirmation_required: bool = Field(
        default=False,
        exclude_if=lambda value: not value,
        json_schema_extra=_no_default,
    )
    # A side table returns to the shared floor. It has no door of its own.
    parent_party_id: str | None = Field(
        default=None, exclude_if=lambda value: value is None, json_schema_extra=_no_default,
    )
    party_slot: int | None = Field(
        default=None, ge=1, le=3, exclude_if=lambda value: value is None,
        json_schema_extra=_no_default,
    )
    # Only room members learn about the private party. Never included on ScreenView.
    party_zone: PartyZone | None = Field(
        default=None, exclude_if=lambda value: value is None, json_schema_extra=_no_default,
    )
    party_doors: list[PartyZone] = Field(
        default_factory=list, max_length=PARTY_SPACES - 1, exclude_if=lambda value: not value,
        json_schema_extra=_no_default,
    )
    party_limit: int | None = Field(
        default=None, ge=2, le=ROOM_MEMBERS, exclude_if=lambda value: value is None,
        json_schema_extra=_no_default,
    )
    party_access: PartyAccess | None = Field(
        default=None, exclude_if=lambda value: value is None, json_schema_extra=_no_default,
    )
    party_requests: list[DoorGuest] = Field(
        default_factory=list, max_length=20, exclude_if=lambda value: not value,
        json_schema_extra=_no_default,
    )
    party_locked: bool = Field(
        default=False, exclude_if=lambda value: not value, json_schema_extra=_no_default,
    )
    # True while the host lists this room in the lounge's table directory
    # (`POST /v1/rooms/{id}/listing`). Omitted when false, like the field above.
    listed: bool = Field(
        default=False,
        exclude_if=lambda value: not value,
        json_schema_extra=_no_default,
    )
    # True when the host switched off "Allow watching" for the lounge table
    # (`POST /v1/rooms/{id}/watching`). Omitted while watching is allowed.
    watching_off: bool = Field(
        default=False,
        exclude_if=lambda value: not value,
        json_schema_extra=_no_default,
    )
    # Seconds left in the host's shared 3-2-1 start countdown (`POST /v1/rooms/{id}/countdown`).
    # Omitted when none runs. Relative, so a phone with a wrong clock still counts right.
    starts_in: float | None = Field(
        default=None,
        exclude_if=lambda value: value is None,
        json_schema_extra=_no_default,
    )
    # Cheers from people watching from the lounge in the last few seconds, oldest
    # first (`POST /v1/lounge/zones/{zone}/tables/{table}/cheers`). Omitted when none.
    cheers: list[CheerView] = Field(
        default_factory=list,
        max_length=CHEERS_SHOWN,
        exclude_if=lambda value: not value,
        json_schema_extra=_no_default,
    )


class ScreenView(BaseModel):
    """A room for a shared screen (a TV or laptop everyone can see).

    It carries only what a non-seated watcher may see: the engine's projection
    for a viewer who holds no seat, with no actions, and none of the requesting
    member's own hand, ticket, dice or answers. There is no chat, invite token,
    pending invitation or bot schedule.
    """

    id: str
    name: str
    code: str
    game_id: str
    owner_id: str
    capacity: int
    settings: dict[str, bool]
    status: str
    revision: int
    match_id: str | None
    match_version: int | None
    members: list[MemberView]
    game: GameView | None
    paused: bool
    missing_players: list[str]
    last_action: PublicActionView | None = None
    activity: list[PublicMoveView] = Field(default_factory=list, max_length=80)
    # The same 18+ hold as the room view: while the requesting member has not
    # confirmed, `game` carries no adult text.
    adult_confirmation_required: bool = Field(
        default=False,
        exclude_if=lambda value: not value,
        json_schema_extra=_no_default,
    )
    # Cheers from people watching from the lounge in the last few seconds, oldest
    # first (`POST /v1/lounge/zones/{zone}/tables/{table}/cheers`). Omitted when none.
    cheers: list[CheerView] = Field(
        default_factory=list,
        max_length=CHEERS_SHOWN,
        exclude_if=lambda value: not value,
        json_schema_extra=_no_default,
    )


class RoomSummary(PartyOrigin):
    id: str
    name: str
    game_id: str
    status: str
    players: int
    capacity: int


class MatchSummary(BaseModel):
    id: str
    room_id: str
    game_id: str
    winners: list[str]
    score: int
    created_at: float


class SavedReadingView(BaseModel):
    """One participant's saved spread, independent of the room's current match."""

    match_id: str
    room_id: str
    created_at: float
    status: Literal["complete", "generating", "incomplete", "unavailable"]
    reading_style: ReadingStyle = Field(default_factory=lambda: "classic")
    original_reading_style: ReadingStyle | None = Field(default=None, exclude_if=lambda value: value is None)
    question: str
    cards: list[CardView] = Field(max_length=3)
    reading: Reading | None
    can_resume: bool


class MeView(BaseModel):
    profile: OwnProfileView | None
    anonymous: bool
    rooms: list[RoomSummary]
    history: list[MatchSummary]
    invitations: list[InvitationView] = Field(default_factory=list, max_length=20)
