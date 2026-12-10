"""Wire types for `/v1/lounge`. The web client's types are generated from these."""

from datetime import date
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.plain_text import collapse, has_hidden_characters, has_link
from app.rooms.schemas import ProfileView, RoomView

ReportReason = Literal["harassment", "hate", "sexual", "spam", "cheating", "other"]
REPORT_MESSAGES = 20
# The longest chat bubble, in characters after spaces are collapsed.
SAY_LENGTH = 140
# The longest guestbook line, in characters after spaces are collapsed.
GUESTBOOK_LENGTH = 80
# How many days the guestbook counts visits for, today included.
GUESTBOOK_DAYS = 7


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _user_id(value: str) -> str:
    """A person's id in its canonical form. Bots (`bot:…`) are not people here."""
    try:
        return str(UUID(value))
    except ValueError:
        raise ValueError("Choose a person.") from None


class ZoneTableView(BaseModel):
    id: str
    cushions: int


class ZoneView(BaseModel):
    id: str
    name: str
    # The most people one instance of this zone holds.
    capacity: int
    # People holding a live ticket for this zone, across all its instances.
    people: int
    # Whether the caller may enter now (the lounge is open to them and no ban holds).
    may_enter: bool
    # The caller's own ban from this zone, if one holds: shown to them alone, so they
    # are told about the ban instead of "not open yet". `banned_until` is null for a
    # ban that lasts until a moderator lifts it.
    banned: bool = False
    banned_until: float | None = None
    # The zone's tables in the order listed rooms take them, and the games played at them.
    tables: list[ZoneTableView] = []
    games: list[str] = []


class ZoneList(BaseModel):
    zones: list[ZoneView]


class TicketView(BaseModel):
    """A pass to one zone instance's private Realtime channel."""

    zone: str
    instance: int
    # The private channel to join: `lounge:{zone}:{instance}`.
    topic: str
    # The caller's own private channel on this instance, where chat bubbles arrive:
    # `{topic}:to:{user id}`. Only they may join it, while the ticket lives.
    inbox: str
    # Unix seconds. The Realtime policy refuses this channel after it.
    expires_at: float
    # Renew this often (seconds) while staying; well before `expires_at`.
    renew_after: int
    # What everyone in the zone sees for the caller.
    profile: ProfileView


def _omit_default(schema: dict[str, Any]) -> None:
    """A field left out of responses when empty has no default for clients to assume."""
    schema.pop("default", None)


class TableResult(BaseModel):
    """The match a listed table just finished, shown until the next round starts.

    Only for a table people may watch (the same names a watcher sees), never for an
    18+ room, and left out for a viewer who shares a block with a winner.
    """

    # The winners' display names; empty when the match had no winner.
    winners: list[str] = Field(default_factory=list, max_length=4)


class TableView(BaseModel):
    """A listed room in a zone's directory. Nothing about any member but the host,
    except the winners of a match that just finished there (`result`)."""

    code: str
    name: str
    game_id: str
    seats_taken: int
    seats_total: int
    # "open": a lobby or between matches, so a newcomer can take a free seat next.
    status: Literal["open", "playing"]
    host_name: str
    listed_at: float
    # The lounge table this room is drawn at; null when every table is taken.
    spot: str | None = None
    # Whether people in the zone may watch this table's public view.
    watchable: bool = True
    # The match this table just finished, while it waits for the next round. Omitted otherwise.
    result: TableResult | None = Field(
        default=None, exclude_if=lambda value: value is None, json_schema_extra=_omit_default
    )


class TableList(BaseModel):
    zone: str
    tables: list[TableView]


class ListingInput(Request):
    listed: bool


class ListingView(BaseModel):
    room_id: str
    listed: bool
    # The zone whose directory shows the room while it is listed (null: none yet).
    zone: str | None
    # The host's "Allow watching" switch.
    watchable: bool = True


class WatchingInput(Request):
    allowed: bool


class StartedTableView(BaseModel):
    """A room created at a lounge table and listed there."""

    zone: str
    spot: str
    room: RoomView


class BlockInput(Request):
    user_id: str = Field(min_length=1, max_length=64)

    @field_validator("user_id")
    @classmethod
    def person(cls, value: str) -> str:
        return _user_id(value)


class BlockedView(BaseModel):
    user_id: str
    name: str
    avatar: int
    created_at: float


class BlockList(BaseModel):
    blocks: list[BlockedView]


class ReportMessage(Request):
    """One text message the reporter saw near the person they report."""

    user_id: str = Field(min_length=1, max_length=64)
    body: str = Field(min_length=1, max_length=300)
    sent_at: float


class ReportInput(Request):
    user_id: str = Field(min_length=1, max_length=64)
    # Exactly one of zone or room_id: where it happened.
    zone: str | None = Field(default=None, max_length=32)
    room_id: str | None = Field(default=None, max_length=36)
    reason: ReportReason
    note: str = Field(default="", max_length=500)
    # Zone reports only: up to 20 recent nearby text messages, oldest first. A room
    # report ignores this and stores the room's own last 20 messages instead.
    messages: list[ReportMessage] = Field(default_factory=list, max_length=REPORT_MESSAGES)

    @field_validator("user_id")
    @classmethod
    def person(cls, value: str) -> str:
        return _user_id(value)


class ReportReceipt(BaseModel):
    id: str
    created_at: float


class ReportView(BaseModel):
    id: str
    reporter_id: str
    target_id: str
    # Display names as they are now (null when a profile no longer exists).
    reporter_name: str | None = None
    target_name: str | None = None
    zone: str | None
    room_id: str | None
    reason: ReportReason
    note: str
    context: list[ReportMessage]
    created_at: float


class ReportList(BaseModel):
    reports: list[ReportView]


class PeopleList(BaseModel):
    """Who holds a live ticket for the caller's zone instance, as the server knows them.

    Receivers show a presence entry only when its key is here, with these names and
    avatars, never the ones a client claims. People who share a block with the
    caller (either way) are left out.
    """

    zone: str
    instance: int
    # Whether the caller moderates the lounge (may remove from the zone and ban).
    moderator: bool
    people: list[ProfileView]


class SayInput(Request):
    body: str = Field(min_length=1, max_length=400)

    @field_validator("body")
    @classmethod
    def plain(cls, value: str) -> str:
        if has_hidden_characters(value):
            raise ValueError("A message can't contain line breaks or control characters.")
        value = collapse(value)
        if not value:
            raise ValueError("Write something to say.")
        if len(value) > SAY_LENGTH:
            raise ValueError(f"Say it in {SAY_LENGTH} characters or fewer.")
        if has_link(value):
            raise ValueError("A message can't contain a link.")
        return value


class LoungeMessageView(BaseModel):
    """A chat bubble, with the sender the server verified."""

    id: str
    zone: str
    instance: int
    user_id: str
    body: str
    sent_at: float


class SayView(BaseModel):
    message: LoungeMessageView
    # Only without Realtime (local development): who may receive it, so the local
    # transport can relay it. Always null where Realtime delivers it.
    relay_to: list[str] | None = None


class ZoneMemberInput(Request):
    user_id: str = Field(min_length=1, max_length=64)

    @field_validator("user_id")
    @classmethod
    def person(cls, value: str) -> str:
        return _user_id(value)


class ZoneBanInput(ZoneMemberInput):
    reason: str | None = Field(default=None, max_length=200)
    # Lift the ban automatically after this many minutes (at most 90 days); omit for
    # a ban that stays until a moderator lifts it.
    minutes: int | None = Field(default=None, ge=1, le=60 * 24 * 90)


class ZoneBanView(BaseModel):
    zone: str
    user_id: str
    expires_at: float | None
    # Tickets removed by this kick or ban (0 when the person was not in the zone).
    removed: int


class ZoneBanEntry(BaseModel):
    user_id: str
    name: str
    avatar: int
    # The moderator's own note, if they wrote one.
    reason: str | None
    created_at: float
    # Null: until a moderator lifts it.
    expires_at: float | None


class ZoneBanList(BaseModel):
    """Bans in force for a zone, newest first (moderators only)."""

    zone: str
    bans: list[ZoneBanEntry]


class ZoneKickView(BaseModel):
    zone: str
    user_id: str
    removed: int


class CheerInput(Request):
    """A cheer from the rail: one of the room's six reactions, sent to a lounge table."""

    emoji: Literal["❤️", "😂", "🔥", "👏", "😮", "🎉"]


class EnterInput(Request):
    """Entering a zone. `day` is the visitor's own calendar day, for the guestbook's counts."""

    day: date | None = None


class GuestbookInput(Request):
    """One line in a zone's guestbook, signed on the signer's own calendar day."""

    body: str = Field(min_length=1, max_length=400)
    day: date

    @field_validator("body")
    @classmethod
    def plain(cls, value: str) -> str:
        # The same rules as a chat bubble, shorter.
        if has_hidden_characters(value):
            raise ValueError("A line can't contain line breaks or control characters.")
        value = collapse(value)
        if not value:
            raise ValueError("Write something to sign.")
        if len(value) > GUESTBOOK_LENGTH:
            raise ValueError(f"Sign in {GUESTBOOK_LENGTH} characters or fewer.")
        if has_link(value):
            raise ValueError("A line can't contain a link.")
        return value


class GuestbookEntryView(BaseModel):
    """A signed line, with the signer's lounge name as it is now."""

    id: str
    user_id: str
    name: str
    avatar: int
    frame: str | None = None
    body: str
    day: date
    mine: bool


class GuestbookDayView(BaseModel):
    """How many people came on one day: a count, never who."""

    day: date
    visitors: int


class GuestbookView(BaseModel):
    zone: str
    # The last seven days, today first, each with how many people came.
    days: list[GuestbookDayView]
    # The newest lines from those days, newest first; never from someone who shares a block
    # with the reader.
    entries: list[GuestbookEntryView]
    # The reader's own line for today, if they signed it.
    own: GuestbookEntryView | None = None
    # A lounge moderator may remove any line; everyone else only their own.
    moderator: bool
