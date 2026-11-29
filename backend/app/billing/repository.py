"""SQL for payments, entitlements and fast-reading slots. No business rules here."""

from __future__ import annotations

from sqlalchemy import and_, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import Entitlement, FastReading, Payment, PaymentEvent, Profile


class BillingRepository:
    def __init__(self, session: Session):
        self.session = session

    def profile(self, profile_id: str) -> Profile | None:
        return self.session.get(Profile, profile_id)

    def entitlement(self, profile_id: str, product: str, *, lock: bool = False) -> Entitlement | None:
        statement = select(Entitlement).where(
            Entitlement.profile_id == profile_id, Entitlement.product == product,
        )
        return self.session.scalar(statement.with_for_update() if lock else statement)

    def lock_profile(self, profile_id: str) -> None:
        """Serialize one person's purchases and slot reservations, entitled or not."""
        self.session.execute(select(Profile.id).where(Profile.id == profile_id).with_for_update())

    def open_order(self, profile_id: str, product: str, mode: str) -> Payment | None:
        return self.session.scalar(
            select(Payment).where(
                Payment.profile_id == profile_id, Payment.product == product,
                Payment.mode == mode, Payment.status.in_(("created", "failed")),
            ).order_by(Payment.created_at.desc()).limit(1)
        )

    def payment_by_order(self, order_id: str, *, lock: bool = True) -> Payment | None:
        statement = select(Payment).where(Payment.order_id == order_id)
        return self.session.scalar(statement.with_for_update() if lock else statement)

    def payment_by_provider_id(self, provider_payment_id: str, *, lock: bool = True) -> Payment | None:
        statement = select(Payment).where(Payment.provider_payment_id == provider_payment_id)
        return self.session.scalar(statement.with_for_update() if lock else statement)

    def record_event(self, event_id: str, event_type: str, body_sha256: str) -> bool:
        """Insert the event once. False when this event id was already applied."""
        inserted = self.session.execute(
            insert(PaymentEvent)
            .values(event_id=event_id, type=event_type, body_sha256=body_sha256)
            .on_conflict_do_nothing(index_elements=[PaymentEvent.event_id])
            .returning(PaymentEvent.event_id)
        ).scalar_one_or_none()
        return inserted is not None

    def slot(self, match_id: str) -> FastReading | None:
        return self.session.scalar(select(FastReading).where(FastReading.match_id == match_id).with_for_update())

    def counted_slots(
        self, profile_id: str, *, used_since: float, reserved_since: float, exclude_match: str | None = None,
    ) -> list[FastReading]:
        """Slots that count against the rolling window: used in it, or still being written."""
        conditions = [
            FastReading.profile_id == profile_id,
            or_(
                and_(FastReading.status == "used", FastReading.used_at > used_since),
                and_(FastReading.status == "reserved", FastReading.reserved_at > reserved_since),
            ),
        ]
        if exclude_match:
            conditions.append(FastReading.match_id != exclude_match)
        return list(self.session.scalars(select(FastReading).where(*conditions)))

    def add(self, value: object) -> None:
        self.session.add(value)
