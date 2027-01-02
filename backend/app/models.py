from __future__ import annotations

import time
from datetime import date
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    Float,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    LargeBinary,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, validates

from app.rooms.party_types import (
    PartyAccess,
    PartyCue,
    PartyDance,
    PartyHeld,
    PartyQuestionSaved,
    PartyRunSaved,
    PartyZone,
    VoiceRemoval,
)


class Base(DeclarativeBase):
    __abstract__ = True
    __table_args__: Any = {"schema": "games"}


class Profile(Base):
    __tablename__ = "profiles"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    name: Mapped[str] = mapped_column(String(30))
    avatar: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[float] = mapped_column(Float, default=time.time)
    # A handle friends can search for. Stored lowercase; only its owner sees it
    # outside player search and room invitations.
    username: Mapped[str | None] = mapped_column(String(20), unique=True, nullable=True)
    # Rewards this player redeemed and what they wear: {"claimed": [ids], "frame": id
    # or None, "card_back": id or None}. Written only by the rewards service.
    cosmetics: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, server_default="{}")
    # The current photo's id (its picture is in `profile_photos`), and whether strangers in
    # public lounges may see it. People in the player's own rooms always may.
    photo: Mapped[str | None] = mapped_column(String(36), nullable=True)
    photo_public: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")


class ProfilePhoto(Base):
    """One small square picture per player, apart from the profile so lists stay light."""

    __tablename__ = "profile_photos"
    __table_args__ = (
        CheckConstraint("octet_length(image) <= 49152", name="profile_photo_size"),
        {"schema": "games"},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), unique=True)
    image: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[float] = mapped_column(Float, default=time.time)


class Room(Base):
    __tablename__ = "rooms"
    __table_args__ = (
        CheckConstraint("party_zone IS NULL OR listed_at IS NULL", name="party_not_listed"),
        CheckConstraint("party_zone IS NOT NULL OR NOT party_locked", name="party_lock_active"),
        CheckConstraint("party_limit BETWEEN 2 AND 30", name="party_limit_bounds"),
        CheckConstraint("party_access IN ('link', 'named', 'approval')", name="party_door_policy"),
        CheckConstraint(
            "NOT party_hangout OR (party_zone IS NOT NULL AND status = 'lobby' AND match_id IS NULL)",
            name="party_hangout_lobby",
        ),
        CheckConstraint(
            "(parent_party_id IS NULL AND party_slot IS NULL) OR "
            "(parent_party_id IS NOT NULL AND parent_party_id <> id AND party_slot IS NOT NULL "
            "AND party_slot BETWEEN 1 AND 3 AND party_zone IS NULL "
            "AND listed_at IS NULL AND lounge_spot IS NULL)",
            name="party_table_private",
        ),
        Index(
            "uq_open_party_slot", "parent_party_id", "party_slot", unique=True,
            postgresql_where=text("parent_party_id IS NOT NULL AND status <> 'closed'"),
            sqlite_where=text("parent_party_id IS NOT NULL AND status <> 'closed'"),
        ),
        {"schema": "games"},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    code: Mapped[str] = mapped_column(String(8), unique=True)
    name: Mapped[str] = mapped_column(String(60))
    owner_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"))
    game_id: Mapped[str] = mapped_column(String(32))
    settings: Mapped[dict[str, bool]] = mapped_column(JSON, default=dict)
    capacity: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(16), default="lobby")
    revision: Mapped[int] = mapped_column(Integer, default=1)
    round_number: Mapped[int] = mapped_column(Integer, default=0)
    match_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    invite_hash: Mapped[str] = mapped_column(String(64), unique=True)
    invite_ciphertext: Mapped[str] = mapped_column(String(256))
    created_at: Mapped[float] = mapped_column(Float, default=time.time)
    # When the host listed this room in the lounge; NULL means private (the default).
    # Only listed rooms appear in a zone's table directory.
    listed_at: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Set for good the first time a room is listed. Ending the listing does not ask the people who
    # came in to leave, so a private photo stays hidden in this room from then on.
    was_listed: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # Zone and table (e.g. "gard:t3"); prefix alone takes any free table. Salon: "t3"/NULL.
    lounge_spot: Mapped[str | None] = mapped_column(String(8), nullable=True)
    # The host's "Allow watching": people in the lounge zone may read the public view.
    watchable: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    # A private party uses this room's membership, never a public lounge instance.
    party_zone: Mapped[PartyZone | None] = mapped_column(String(32), nullable=True)
    party_locked: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    party_limit: Mapped[int] = mapped_column(Integer, default=30, server_default="30")
    party_access: Mapped[PartyAccess] = mapped_column(String(8), default="link", server_default="link")
    party_hangout: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # Bounded, short-lived requests (user id to expiry). Never broadcast or sent to other guests.
    party_requests: Mapped[dict[str, float]] = mapped_column(JSON, default=dict, server_default="{}")
    # The one record everyone hears: NULL is the space's opening record, "off" is silence.
    # Spaces joined to the main one by a door, for this party only.
    party_doors: Mapped[list[PartyZone]] = mapped_column(JSON, default=list, server_default="[]")
    # Who is at each Frat House table, and the game between them. Empty when nobody plays.
    house_tables: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, server_default="{}")
    # Friends in each Last Local run at this party. Empty when nobody plays together.
    arcade_runs: Mapped[list[PartyRunSaved]] = mapped_column(JSON, default=list, server_default="[]")
    # "Walk your answer": who may start it, the round being asked and what has been asked.
    party_question: Mapped[PartyQuestionSaved] = mapped_column(
        JSON, default=dict, server_default="{}",
    )
    party_record: Mapped[str | None] = mapped_column(String(24), nullable=True)
    party_record_at: Mapped[float | None] = mapped_column(Float, nullable=True)
    party_record_by: Mapped[str | None] = mapped_column(String(36), nullable=True)
    # The main table is the original room. Extra rooms keep their parent even
    # after closing, so their internal code can never become an invitation.
    parent_party_id: Mapped[str | None] = mapped_column(
        ForeignKey("games.rooms.id", name="fk_rooms_parent_party"), nullable=True,
    )
    party_slot: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # When the host's shared start countdown ends (server seconds); NULL when none runs.
    starting_at: Mapped[float | None] = mapped_column(Float, nullable=True)

    @validates("listed_at")
    def _remember_listing(self, _: str, value: float | None) -> float | None:
        if value is not None or self.listed_at is not None:
            self.was_listed = True
        return value

    @property
    def met_strangers(self) -> bool:
        """Whether people nobody here invited may be, or have been, in this room."""
        return bool(self.was_listed) or self.listed_at is not None

    def unlist(self) -> None:
        """End the public listing and give up its lounge table."""
        self.listed_at = None
        self.lounge_spot = None


class Member(Base):
    __tablename__ = "room_members"
    room_id: Mapped[str] = mapped_column(
        ForeignKey("games.rooms.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), primary_key=True)
    ready: Mapped[bool] = mapped_column(Boolean, default=False)
    seated: Mapped[bool] = mapped_column(Boolean, default=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_bot: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # "easy", "medium" or "hard" for a bot. NULL is the full policy (shown as hard).
    bot_level: Mapped[str | None] = mapped_column(String(8), nullable=True)
    joined_at: Mapped[float] = mapped_column(Float, default=time.time)
    seen_at: Mapped[float] = mapped_column(Float, default=time.time)
    # Which side of the floor they walked to, by question. Cleared when the party ends. Other
    # guests see a side only while everyone is standing on it.
    party_answers: Mapped[dict[str, int]] = mapped_column(JSON, default=dict, server_default="{}")
    # When this person said they are 18 or older for this room's adult edition.
    # NULL until then; the room view holds adult text back from them while NULL.
    adult_confirmed_at: Mapped[float | None] = mapped_column(Float, nullable=True)

    def stand_down(self) -> None:
        """Out of the room: not here, not seated and not ready."""
        self.active = self.seated = self.ready = False


class PartyPresence(Base):
    """One replaceable position per member. Never projected onto game or watch channels."""

    __tablename__ = "party_presence"
    __table_args__ = (
        ForeignKeyConstraint(
            ["room_id", "user_id"], ["games.room_members.room_id", "games.room_members.user_id"],
            ondelete="CASCADE",
        ),
        CheckConstraint(
            "(voice_id IS NULL) = (voice_seen_at IS NULL)", name="party_voice_active",
        ),
        CheckConstraint(
            "dance IS NULL OR dance IN ('sway', 'bounce', 'spin')", name="party_dance_step",
        ),
        CheckConstraint(
            "circle_state IS NULL OR circle_id IS NOT NULL", name="party_circle_has_id",
        ),
        Index(
            "ix_party_voice_user", "user_id", postgresql_where=text("voice_id IS NOT NULL"),
        ),
        {"schema": "games"},
    )
    room_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    # Which linked space this guest is in. Empty means the party's main space.
    annex: Mapped[PartyZone | None] = mapped_column(String(32), nullable=True)
    x: Mapped[float] = mapped_column(Float)
    z: Mapped[float] = mapped_column(Float)
    held: Mapped[PartyHeld | None] = mapped_column(String(12), nullable=True)
    seen_at: Mapped[float] = mapped_column(Float)
    dance: Mapped[PartyDance | None] = mapped_column(String(6), nullable=True)
    cue: Mapped[PartyCue | None] = mapped_column(String(12), nullable=True)
    cue_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    cue_at: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Who the latest wave was for. Only that guest is told.
    cue_to: Mapped[str | None] = mapped_column(String(36), nullable=True)
    voice_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    voice_seen_at: Mapped[float | None] = mapped_column(Float, nullable=True)
    # The private circle this voice lease was granted in. Empty on the open floor, where an
    # open circle talks too.
    voice_circle: Mapped[str | None] = mapped_column(String(36), nullable=True)
    # All members carry the circle's identity. Only the leader holds the
    # ephemeral roster and notes. The others hold their place, so the circle can go
    # on without its leader. Replace the JSON value on each change.
    circle_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    circle_state: Mapped[dict[str, Any] | None] = mapped_column(
        JSON(none_as_null=True), nullable=True,
    )

    def end_voice(self, zone: str | None) -> list[VoiceRemoval]:
        """Clear this guest's voice lease. Returns what the relay must now disconnect, if anything."""
        ended = (
            [VoiceRemoval(self.room_id, zone, self.voice_id, self.voice_circle)]
            if zone and self.voice_id else []
        )
        self.voice_id = self.voice_seen_at = self.voice_circle = None
        return ended


class RoomInvite(Base):
    """A member asked this player, found by username, to join the room."""

    __tablename__ = "room_invites"
    room_id: Mapped[str] = mapped_column(
        ForeignKey("games.rooms.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[str] = mapped_column(
        ForeignKey("games.profiles.id"), primary_key=True, index=True
    )
    invited_by: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"))
    created_at: Mapped[float] = mapped_column(Float, default=time.time)


class Match(Base):
    __tablename__ = "matches"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    room_id: Mapped[str] = mapped_column(
        ForeignKey("games.rooms.id", ondelete="CASCADE"), index=True
    )
    game_id: Mapped[str] = mapped_column(String(32))
    rules_version: Mapped[str] = mapped_column(String(16))
    version: Mapped[int] = mapped_column(Integer, default=1)
    state: Mapped[dict[str, Any]] = mapped_column(JSON)
    participants: Mapped[list[str]] = mapped_column(JSON)
    result: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    bot_memory: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, server_default="{}")
    bot_due_at: Mapped[float] = mapped_column(Float, default=0, server_default="0")
    created_at: Mapped[float] = mapped_column(Float, default=time.time)


class Receipt(Base):
    __tablename__ = "action_receipts"
    match_id: Mapped[str] = mapped_column(
        ForeignKey("games.matches.id", ondelete="CASCADE"), primary_key=True
    )
    action_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    actor_id: Mapped[str] = mapped_column(String(36))
    fingerprint: Mapped[str] = mapped_column(String(64))
    response: Mapped[dict[str, Any]] = mapped_column(JSON)


class Message(Base):
    __tablename__ = "messages"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    room_id: Mapped[str] = mapped_column(
        ForeignKey("games.rooms.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"))
    body: Mapped[str] = mapped_column(String(300))
    kind: Mapped[str] = mapped_column(String(16), default="message")
    created_at: Mapped[float] = mapped_column(Float, default=time.time)


class RateBucket(Base):
    __tablename__ = "rate_buckets"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    window: Mapped[int] = mapped_column(Integer, primary_key=True)
    count: Mapped[int] = mapped_column(Integer, default=1)


class TarotReading(Base):
    __tablename__ = "tarot_readings"
    match_id: Mapped[str] = mapped_column(ForeignKey("games.matches.id"), primary_key=True)
    status: Mapped[str] = mapped_column(String(16), default="generating")
    question: Mapped[str] = mapped_column(String(400))
    attempt_id: Mapped[str] = mapped_column(String(36))
    lease_until: Mapped[float] = mapped_column(Float)
    payload: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    prompt_version: Mapped[str] = mapped_column(String(32))


class LoungeTicket(Base):
    """A short-lived pass to one lounge zone instance's Realtime channel.

    The Realtime policy lets a user join and send on `topic` only while their row
    is unexpired, so deleting it (a kick or ban) or letting it lapse ends access.
    One ticket per person: entering another zone replaces it.
    """

    __tablename__ = "lounge_tickets"
    __table_args__ = (
        Index("ix_games_lounge_tickets_zone_instance", "zone", "instance", "expires_at"),
        {"schema": "games"},
    )
    user_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), primary_key=True)
    zone: Mapped[str] = mapped_column(String(32))
    instance: Mapped[int] = mapped_column(Integer)
    topic: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[float] = mapped_column(Float)
    created_at: Mapped[float] = mapped_column(Float, default=time.time)


class LoungeMessage(Base):
    """One recent chat bubble in a zone instance, kept only as report context.

    Bounded: the newest 20 per instance (`topic`), and nothing older than an hour.
    Bubbles are delivered over Realtime; this copy is never read back to people.
    """

    __tablename__ = "lounge_messages"
    __table_args__ = (
        Index("ix_games_lounge_messages_topic_sent", "topic", "sent_at"),
        CheckConstraint("char_length(body) <= 140", name="lounge_messages_body"),
        {"schema": "games"},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    topic: Mapped[str] = mapped_column(String(64))
    user_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), index=True)
    body: Mapped[str] = mapped_column(String(140))
    sent_at: Mapped[float] = mapped_column(Float, index=True)


class LoungeBan(Base):
    """A person kept out of one lounge zone or one room, until `expires_at` (NULL: until lifted)."""

    __tablename__ = "lounge_bans"
    __table_args__ = (
        CheckConstraint("scope IN ('zone', 'room')", name="lounge_bans_scope"),
        Index("ix_games_lounge_bans_scope", "scope", "scope_id", "user_id", unique=True),
        {"schema": "games"},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    scope: Mapped[str] = mapped_column(String(8))
    scope_id: Mapped[str] = mapped_column(String(36))
    user_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), index=True)
    by_user_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"))
    reason: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_at: Mapped[float] = mapped_column(Float, default=time.time)
    expires_at: Mapped[float | None] = mapped_column(Float, nullable=True)


class LoungeBlock(Base):
    """One person chose not to see or hear another in the lounge."""

    __tablename__ = "lounge_blocks"
    blocker_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), primary_key=True)
    blocked_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), primary_key=True)
    created_at: Mapped[float] = mapped_column(Float, default=time.time)


class Friendship(Base):
    """Two people and one row, lower id first. Pending until the one who was asked accepts."""

    __tablename__ = "friendships"
    __table_args__ = (
        CheckConstraint("low_id < high_id", name="friendship_order"),
        CheckConstraint("asked_by IN (low_id, high_id)", name="friendship_asker"),
        {"schema": "games"},
    )
    low_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), primary_key=True)
    high_id: Mapped[str] = mapped_column(
        ForeignKey("games.profiles.id"), primary_key=True, index=True
    )
    asked_by: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"))
    created_at: Mapped[float] = mapped_column(Float, default=time.time)
    accepted_at: Mapped[float | None] = mapped_column(Float, nullable=True)


class PushDevice(Base):
    """A browser whose owner asked to be alerted. Its address and keys never leave the server."""

    __tablename__ = "push_devices"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), index=True)
    endpoint: Mapped[str] = mapped_column(String(1024), unique=True)
    p256dh: Mapped[str] = mapped_column(String(87))
    auth: Mapped[str] = mapped_column(String(22))
    created_at: Mapped[float] = mapped_column(Float, default=time.time)


class LoungeVisit(Base):
    """Someone came to a lounge zone on a day: their own calendar day, as their device said.

    One row per person, zone and day, kept eight days and read only as counts (the
    guestbook's "14 people came Friday"), never as who came.
    """

    __tablename__ = "lounge_visits"
    __table_args__ = (Index("ix_games_lounge_visits_day", "day"), {"schema": "games"})
    zone: Mapped[str] = mapped_column(String(32), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    user_id: Mapped[str] = mapped_column(
        ForeignKey("games.profiles.id"), primary_key=True, index=True
    )


class LoungeGuestbookEntry(Base):
    """One line someone signed in a zone's guestbook: one a day per person, kept 30 days."""

    __tablename__ = "lounge_guestbook"
    __table_args__ = (
        UniqueConstraint("zone", "user_id", "day", name="lounge_guestbook_one_a_day"),
        Index("ix_games_lounge_guestbook_zone_signed", "zone", "signed_at"),
        CheckConstraint("char_length(body) BETWEEN 1 AND 80", name="lounge_guestbook_body"),
        {"schema": "games"},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    zone: Mapped[str] = mapped_column(String(32))
    user_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), index=True)
    # The signer's own calendar day, as their device said (within a day of the server's).
    day: Mapped[date] = mapped_column(Date)
    body: Mapped[str] = mapped_column(String(80))
    signed_at: Mapped[float] = mapped_column(Float, index=True)


class LoungeReport(Base):
    """A report about a person in a zone or a room. Readable by the owner only."""

    __tablename__ = "lounge_reports"
    __table_args__ = (
        CheckConstraint(
            "reason IN ('harassment', 'hate', 'sexual', 'spam', 'cheating', 'other')",
            name="lounge_reports_reason",
        ),
        CheckConstraint("char_length(note) <= 500", name="lounge_reports_note"),
        CheckConstraint("(zone IS NULL) <> (room_id IS NULL)", name="lounge_reports_place"),
        {"schema": "games"},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    reporter_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), index=True)
    target_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), index=True)
    zone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    # No foreign key: a report outlives the room it was made in.
    room_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    reason: Mapped[str] = mapped_column(String(16))
    note: Mapped[str] = mapped_column(String(500), default="")
    # At most 20 recent messages: [{"user_id", "body", "sent_at"}]. Text only.
    context: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    created_at: Mapped[float] = mapped_column(Float, default=time.time, index=True)
