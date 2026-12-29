import time
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import Identity
from app.friends import push
from app.friends.repository import FriendRepository, pair
from app.friends.schemas import (
    MAX_DEVICES,
    MAX_FRIENDS,
    AlertSettings,
    DeviceInput,
    DeviceRemoval,
    FriendInput,
    FriendList,
    FriendView,
)
from app.models import Friendship, Profile, PushDevice
from app.rooms.photos import photo_for
from app.rooms.progress import worn_frame
from app.rooms.service import spend_rate

MAX_WAITING = 50
NOT_NOW = "You can’t add this person right now."


def friend_view(profile: Profile) -> FriendView:
    return FriendView(
        id=profile.id, name=profile.name, avatar=profile.avatar,
        frame=worn_frame(profile.cosmetics), photo=photo_for(profile, strangers=False),
    )


class FriendService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.repo = FriendRepository(session)

    def _rate(self, actor: Identity, scope: str, maximum: int, seconds: int = 60) -> None:
        spend_rate(self.session, self.repo, actor, scope, maximum, seconds)

    def _list(self, actor: Identity) -> FriendList:
        rows = self.repo.friendships(actor.id)
        return FriendList(
            friends=[friend_view(p) for f, p in rows if f.accepted_at is not None][:MAX_FRIENDS],
            # A stranger's photo stays theirs until you accept.
            requests=[
                friend_view(p).model_copy(update={"photo": None})
                for f, p in rows if f.accepted_at is None and f.asked_by != actor.id
            ][:MAX_WAITING],
            asked=[p.id for f, p in rows if f.accepted_at is None and f.asked_by == actor.id],
            alerts=AlertSettings(
                key=push.public_key(), devices=len(self.repo.devices([actor.id])),
            ),
        )

    def friends(self, actor: Identity) -> FriendList:
        with self.session.begin():
            return self._list(actor)

    def ask(self, actor: Identity, data: FriendInput) -> FriendList:
        """Ask someone in your room, or say yes to someone who asked you."""
        self._rate(actor, "friend-ask", 30, 3600)
        other = str(data.user_id)
        if other == actor.id:
            raise HTTPException(422, "You can’t add yourself.")
        try:
            with self.session.begin():
                # The same order as blocks and voice, so an accept can't cross a block.
                self.repo.lock_voice(actor.id, other)
                if self.repo.profile(actor.id) is None or self.repo.kept_apart(actor.id, other):
                    raise HTTPException(409, NOT_NOW)
                known = self.repo.friendship(actor.id, other, lock=True)
                rows = self.repo.friendships(actor.id)
                if sum(f.accepted_at is not None for f, _ in rows) >= MAX_FRIENDS:
                    raise HTTPException(409, f"You can have at most {MAX_FRIENDS} friends.")
                if known is None:
                    if not self.repo.together(actor.id, other):
                        raise HTTPException(409, NOT_NOW)
                    for user_id in (actor.id, other):
                        waiting = sum(
                            f.accepted_at is None and (f.asked_by == actor.id)
                            == (user_id == actor.id)
                            for f, _ in self.repo.friendships(user_id)
                        )
                        if waiting >= MAX_WAITING:
                            raise HTTPException(409, NOT_NOW)
                    low, high = pair(actor.id, other)
                    self.repo.add(Friendship(
                        low_id=low, high_id=high, asked_by=actor.id, created_at=time.time(),
                    ))
                elif known.accepted_at is None and known.asked_by != actor.id:
                    known.accepted_at = time.time()
                self.repo.flush()
                return self._list(actor)
        except IntegrityError:
            # They asked each other at the same moment. The first row stands; asking again accepts.
            raise HTTPException(409, "They just asked you too. Try once more.") from None

    def remove(self, actor: Identity, user_id: str) -> FriendList:
        """Decline, withdraw or end. The other person is not told."""
        self._rate(actor, "friend-remove", 60)
        with self.session.begin():
            self.repo.end_friendship(actor.id, user_id)
            return self._list(actor)

    def add_device(self, actor: Identity, data: DeviceInput) -> FriendList:
        self._rate(actor, "alert-device", 20)
        if push.public_key() is None:
            raise HTTPException(409, "Alerts are not available here yet.")
        if not push.known_service(data.endpoint):
            raise HTTPException(422, "This browser’s alert service isn’t supported.")
        push.check_keys(data.p256dh, data.auth)
        with self.session.begin():
            if self.repo.profile(actor.id) is None:
                raise HTTPException(409, "Choose a display name first.")
            # A shared computer alerts only the person who turned it on last.
            self.repo.forget_devices([data.endpoint])
            old = self.repo.devices([actor.id])
            self.repo.forget_devices([d.endpoint for d in old[:max(0, len(old) - MAX_DEVICES + 1)]])
            self.repo.add(PushDevice(
                id=str(uuid4()), user_id=actor.id, endpoint=data.endpoint,
                p256dh=data.p256dh, auth=data.auth, created_at=time.time(),
            ))
            self.repo.flush()
            return self._list(actor)

    def remove_device(self, actor: Identity, data: DeviceRemoval) -> FriendList:
        self._rate(actor, "alert-device", 20)
        with self.session.begin():
            self.repo.forget_devices([data.endpoint], actor.id)
            return self._list(actor)
