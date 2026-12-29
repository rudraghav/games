from sqlalchemy import and_, delete, func, or_, select

from app.models import Friendship, LoungeBlock, Member, Profile, PushDevice
from app.rooms.repository import Repository


def pair(a: str, b: str) -> tuple[str, str]:
    """Two people have one row between them, whoever asked."""
    return (a, b) if a < b else (b, a)


class FriendRepository(Repository):
    def friendship(self, a: str, b: str, *, lock: bool = False) -> Friendship | None:
        return self.session.get(Friendship, pair(a, b), with_for_update=lock or None)

    def end_friendship(self, a: str, b: str) -> None:
        low, high = pair(a, b)
        self.session.execute(delete(Friendship).where(
            Friendship.low_id == low, Friendship.high_id == high,
        ))

    def friendships(self, user_id: str) -> list[tuple[Friendship, Profile]]:
        return [
            (friendship, profile)
            for friendship, profile in self.session.execute(
                select(Friendship, Profile)
                .join(Profile, or_(
                    and_(Friendship.low_id == user_id, Profile.id == Friendship.high_id),
                    and_(Friendship.high_id == user_id, Profile.id == Friendship.low_id),
                ))
                .where(or_(Friendship.low_id == user_id, Friendship.high_id == user_id))
                .order_by(func.lower(Profile.name), Profile.id)
            )
        ]

    def accepted(self, user_id: str) -> set[str]:
        return {
            profile.id for friendship, profile in self.friendships(user_id)
            if friendship.accepted_at is not None
        }

    def together(self, a: str, b: str) -> bool:
        """In one room right now, as people: the only time one may ask the other."""
        mine = select(Member.room_id).where(Member.user_id == a, Member.active.is_(True))
        return bool(self.session.scalar(select(
            select(Member.room_id).where(
                Member.user_id == b, Member.active.is_(True), Member.is_bot.is_(False),
                Member.room_id.in_(mine),
            ).exists()
        )))

    def kept_apart(self, a: str, b: str) -> bool:
        return bool(self.session.scalar(select(
            select(LoungeBlock.blocker_id).where(or_(
                and_(LoungeBlock.blocker_id == a, LoungeBlock.blocked_id == b),
                and_(LoungeBlock.blocker_id == b, LoungeBlock.blocked_id == a),
            )).exists()
        )))

    def devices(self, user_ids: list[str]) -> list[PushDevice]:
        return list(self.session.scalars(
            select(PushDevice).where(PushDevice.user_id.in_(user_ids))
            .order_by(PushDevice.created_at, PushDevice.id)
        ))

    def forget_devices(self, endpoints: list[str], user_id: str | None = None) -> None:
        stmt = delete(PushDevice).where(PushDevice.endpoint.in_(endpoints))
        if user_id is not None:
            stmt = stmt.where(PushDevice.user_id == user_id)
        self.session.execute(stmt)
