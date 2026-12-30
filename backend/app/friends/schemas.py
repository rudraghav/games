from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, Field

from app.rooms.schemas import Request

MAX_FRIENDS = 200
MAX_DEVICES = 5


class FriendInput(Request):
    user_id: UUID


class FriendView(BaseModel):
    """Who a friend is. Never where they are, or whether they are online."""

    id: str
    name: str
    avatar: int
    frame: str | None = None
    photo: str | None = None


class AlertSettings(BaseModel):
    # The server's public push key. Null when alerts are not set up here.
    key: str | None
    # How many of this player's browsers get alerts.
    devices: int


class FriendList(BaseModel):
    friends: list[FriendView] = Field(max_length=MAX_FRIENDS)
    # People who asked to be friends, waiting for an answer.
    requests: list[FriendView] = Field(max_length=50)
    # People this player asked, still waiting.
    asked: list[str] = Field(max_length=50)
    alerts: AlertSettings


Base64Url = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]+$")]
# Plain printable letters only, as in every real address of a push service.
Endpoint = Annotated[str, Field(min_length=20, max_length=1024, pattern=r"^https://[!-~]+$")]


class DeviceInput(Request):
    """One browser's push subscription, as the browser's own push service issued it."""

    endpoint: Endpoint
    p256dh: Base64Url = Field(min_length=87, max_length=87)
    auth: Base64Url = Field(min_length=22, max_length=22)


class DeviceRemoval(Request):
    endpoint: Endpoint

