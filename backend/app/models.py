from __future__ import annotations

import time
from typing import Any

from sqlalchemy import JSON, Boolean, Float, ForeignKey, Integer, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    __abstract__ = True
    __table_args__ = {"schema": "games"}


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


class Room(Base):
    __tablename__ = "rooms"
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
    # When this person said they are 18 or older for this room's adult edition.
    # NULL until then; the room view holds adult text back from them while NULL.
    adult_confirmed_at: Mapped[float | None] = mapped_column(Float, nullable=True)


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


class Payment(Base):
    """One checkout for a product. Card, UPI and bank details never reach this table."""

    __tablename__ = "payments"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    profile_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), index=True)
    product: Mapped[str] = mapped_column(String(32))
    provider: Mapped[str] = mapped_column(String(16))
    # "test" until live payments are reviewed and approved.
    mode: Mapped[str] = mapped_column(String(8))
    order_id: Mapped[str] = mapped_column(String(64), unique=True)
    provider_payment_id: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    amount_paise: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(3))
    # created → paid → refunded; created → failed, and a failed order can still be paid later.
    status: Mapped[str] = mapped_column(String(16), default="created")
    created_at: Mapped[float] = mapped_column(Float, default=time.time)
    paid_at: Mapped[float | None] = mapped_column(Float, nullable=True)
    refunded_at: Mapped[float | None] = mapped_column(Float, nullable=True)


class PaymentEvent(Base):
    """Each provider webhook event applied once: delivery is at-least-once."""

    __tablename__ = "payment_events"
    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    type: Mapped[str] = mapped_column(String(48))
    body_sha256: Mapped[str] = mapped_column(String(64))
    received_at: Mapped[float] = mapped_column(Float, default=time.time)


class Entitlement(Base):
    """What a profile bought. Written only by the billing service."""

    __tablename__ = "entitlements"
    profile_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), primary_key=True)
    product: Mapped[str] = mapped_column(String(32), primary_key=True)
    status: Mapped[str] = mapped_column(String(16))
    payment_id: Mapped[str] = mapped_column(ForeignKey("games.payments.id"))
    granted_at: Mapped[float] = mapped_column(Float, default=time.time)
    revoked_at: Mapped[float | None] = mapped_column(Float, nullable=True)


class FastReading(Base):
    """One fast-reading slot per Tarot spread: reserved while it is written, then used or released."""

    __tablename__ = "tarot_fast_readings"
    match_id: Mapped[str] = mapped_column(ForeignKey("games.matches.id"), primary_key=True)
    profile_id: Mapped[str] = mapped_column(ForeignKey("games.profiles.id"), index=True)
    status: Mapped[str] = mapped_column(String(16))
    reserved_at: Mapped[float] = mapped_column(Float)
    used_at: Mapped[float | None] = mapped_column(Float, nullable=True)
    model: Mapped[str | None] = mapped_column(String(48), nullable=True)
