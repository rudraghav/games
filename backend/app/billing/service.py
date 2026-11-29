"""Buying fast Tarot readings, and the rolling 7-day slots they unlock.

The server is the only source of an entitlement: it is granted from a Razorpay
payment our server confirmed (checkout signature + payment fetch, or a signed
webhook), and both paths share one idempotent fulfilment. Nothing the browser
sends can grant, extend or count a fast reading.
"""

from __future__ import annotations

import hashlib
import json
import time
from typing import Any
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.ai_logging import get_ai_logger
from app.auth import Identity
from app.billing import razorpay
from app.billing.repository import BillingRepository
from app.billing.schemas import CheckoutView, FastReadingsView, VerifyPayment
from app.models import Entitlement, FastReading, Payment
from app.rooms.repository import Repository as RoomRepository
from app.settings import settings

PRODUCT = "tarot_fast_lifetime"
MODE = "test"  # Live mode is a separate, reviewed change (docs/TAROT_PAID_TIER_PLAN.md).
WINDOW_SECONDS = 7 * 86400
# A slot being written counts until its reading's lease ends, like the reading itself.
SLOT_LEASE_SECONDS = 180
CAPTURE_EVENTS = {"payment.captured", "order.paid"}


def _log(event: str, **fields: object) -> None:
    # Metadata only: never names, emails, card or UPI details, or signatures.
    get_ai_logger().info("games.billing.%s %s", event, json.dumps(fields, sort_keys=True))


class FastReadingSlots:
    """Slot bookkeeping inside the caller's open transaction (the Tarot reading service)."""

    def __init__(self, session: Session):
        self.repo = BillingRepository(session)

    def window(self, profile_id: str, now: float) -> tuple[int, float | None]:
        counted = self.repo.counted_slots(
            profile_id, used_since=now - WINDOW_SECONDS, reserved_since=now - SLOT_LEASE_SECONDS,
        )
        used_at = [slot.used_at for slot in counted if slot.status == "used" and slot.used_at]
        full = len(counted) >= settings().tarot_paid_weekly_limit
        return len(counted), (min(used_at) + WINDOW_SECONDS if full and used_at else None)

    def reserve(self, profile_id: str, match_id: str, now: float | None = None) -> bool:
        """Take a slot for this spread, or say no. Never raises for an ordinary reader."""
        if not settings().gemini_paid_api_key:
            return False
        now = time.time() if now is None else now
        # One person's starts are serialized here, so two tabs cannot both take the last slot.
        self.repo.lock_profile(profile_id)
        entitlement = self.repo.entitlement(profile_id, PRODUCT)
        if entitlement is None or entitlement.status != "active":
            return False
        slot = self.repo.slot(match_id)
        if slot is not None and slot.status == "used":
            return False
        counted = self.repo.counted_slots(
            profile_id, used_since=now - WINDOW_SECONDS, reserved_since=now - SLOT_LEASE_SECONDS,
            exclude_match=match_id,
        )
        if len(counted) >= settings().tarot_paid_weekly_limit:
            return False
        if slot is None:
            self.repo.add(FastReading(match_id=match_id, profile_id=profile_id, status="reserved", reserved_at=now))
        else:
            # A retry of this spread reuses its own slot rather than taking another.
            slot.status, slot.reserved_at, slot.used_at, slot.model = "reserved", now, None, None
        return True

    def finish(self, match_id: str, model: str | None) -> None:
        slot = self.repo.slot(match_id)
        if slot is not None and slot.status == "reserved":
            slot.status, slot.used_at, slot.model = "used", time.time(), (model or "")[:48] or None

    def release(self, match_id: str) -> None:
        slot = self.repo.slot(match_id)
        if slot is not None and slot.status == "reserved":
            slot.status = "released"


class BillingService:
    def __init__(self, session: Session):
        self.session = session
        self.repo = BillingRepository(session)

    # Reading ------------------------------------------------------------------

    def status(self, actor: Identity) -> FastReadingsView:
        config = settings()
        with self.session.begin():
            entitlement = self.repo.entitlement(actor.id, PRODUCT)
            entitled = entitlement is not None and entitlement.status == "active"
            used, next_slot = FastReadingSlots(self.session).window(actor.id, time.time()) if entitled else (0, None)
            return FastReadingsView(
                on_sale=razorpay.configured(),
                fast_reader=bool(config.gemini_paid_api_key),
                google_linked=actor.google_linked,
                entitled=entitled,
                price_paise=config.tarot_fast_price_paise,
                used=used,
                limit=config.tarot_paid_weekly_limit,
                next_slot_at=next_slot,
                granted_at=entitlement.granted_at if entitled and entitlement else None,
            )

    # Buying -------------------------------------------------------------------

    def checkout(self, actor: Identity) -> CheckoutView:
        config = settings()
        if not razorpay.configured():
            raise HTTPException(503, "Fast readings are not on sale yet.")
        if not actor.google_linked:
            raise HTTPException(403, "Sign in with Google to buy fast readings.")
        with self.session.begin():
            count = RoomRepository(self.session).rate(actor.id + ":billing-checkout", 3600)
        if count > 10:
            raise HTTPException(429, "Please wait a little before trying again.")
        with self.session.begin():
            self.repo.lock_profile(actor.id)
            self._check_can_buy(actor)
            existing = self.repo.open_order(actor.id, PRODUCT, MODE)
            if existing is not None and existing.amount_paise == config.tarot_fast_price_paise:
                return self._checkout_view(existing)
        payment_id = str(uuid4())
        try:
            # Network call outside any transaction or row lock.
            order = razorpay.create_order(
                config.tarot_fast_price_paise, payment_id, {"profile_id": actor.id, "product": PRODUCT},
            )
        except razorpay.RazorpayError:
            _log("order_failed")
            raise HTTPException(502, "Checkout is unavailable right now. Try again shortly.") from None
        if order.get("amount") != config.tarot_fast_price_paise or order.get("currency") != "INR":
            _log("order_mismatch")
            raise HTTPException(502, "Checkout is unavailable right now. Try again shortly.")
        with self.session.begin():
            self.repo.lock_profile(actor.id)
            self._check_can_buy(actor)
            payment = Payment(
                id=payment_id, profile_id=actor.id, product=PRODUCT, provider="razorpay", mode=MODE,
                order_id=order["id"], amount_paise=config.tarot_fast_price_paise, currency="INR",
                status="created",
            )
            self.repo.add(payment)
            _log("order_created", payment=payment_id)
            return self._checkout_view(payment)

    def _check_can_buy(self, actor: Identity) -> None:
        if self.repo.profile(actor.id) is None:
            raise HTTPException(409, "Choose your name and avatar first.")
        entitlement = self.repo.entitlement(actor.id, PRODUCT)
        if entitlement is not None and entitlement.status == "active":
            raise HTTPException(409, "You already have lifetime fast readings.")

    @staticmethod
    def _checkout_view(payment: Payment) -> CheckoutView:
        return CheckoutView(
            order_id=payment.order_id, key_id=settings().razorpay_key_id,
            amount_paise=payment.amount_paise, name="Games",
            description="Lifetime fast Tarot readings",
        )

    def verify(self, actor: Identity, data: VerifyPayment) -> FastReadingsView:
        """The browser's checkout result. Only a payment Razorpay confirms can grant access."""
        if not razorpay.configured():
            raise HTTPException(503, "Fast readings are not on sale yet.")
        with self.session.begin():
            payment = self.repo.payment_by_order(data.order_id, lock=False)
            if payment is None or payment.profile_id != actor.id:
                raise HTTPException(404, "That checkout was not found.")
            order_id = payment.order_id
        # Our stored order id, never the one the browser echoes back.
        if not razorpay.payment_signature_valid(
            order_id, data.payment_id, data.signature, settings().razorpay_key_secret,
        ):
            _log("signature_rejected", source="checkout")
            raise HTTPException(400, "The payment could not be confirmed.")
        try:
            remote = razorpay.fetch_payment(data.payment_id)
        except razorpay.RazorpayError:
            raise HTTPException(502, "Razorpay is not answering. Your payment is safe; check again shortly.") from None
        with self.session.begin():
            self._capture(order_id, remote, source="checkout")
        return self.status(actor)

    def webhook(self, body: bytes, signature: str | None, event_id: str | None) -> None:
        if not razorpay.configured():
            raise HTTPException(503, "Payments are not configured.")
        if not razorpay.webhook_signature_valid(body, signature, settings().razorpay_webhook_secret):
            _log("signature_rejected", source="webhook")
            raise HTTPException(400, "Invalid signature.")
        if not event_id or len(event_id) > 64:
            raise HTTPException(400, "Missing event id.")
        try:
            event = json.loads(body)
        except ValueError:
            raise HTTPException(400, "Invalid body.") from None
        kind = event.get("event") if isinstance(event, dict) else None
        if not isinstance(kind, str):
            raise HTTPException(400, "Invalid body.")
        payload = event.get("payload") if isinstance(event.get("payload"), dict) else {}
        with self.session.begin():
            # Recording and applying share one transaction: a failure retries cleanly.
            if not self.repo.record_event(event_id, kind[:48], hashlib.sha256(body).hexdigest()):
                _log("event_duplicate", type=kind)
                return
            payment_entity = _entity(payload, "payment")
            if kind in CAPTURE_EVENTS and payment_entity:
                order_id = payment_entity.get("order_id")
                if isinstance(order_id, str):
                    self._capture(order_id, payment_entity, source="webhook")
            elif kind == "payment.failed" and payment_entity:
                self._mark_failed(payment_entity)
            elif kind == "refund.processed":
                self._refund(_entity(payload, "refund"), payment_entity)
            else:
                _log("event_ignored", type=kind)

    # Fulfilment (inside an open transaction) -------------------------------------

    def _capture(self, order_id: str, entity: dict[str, Any], *, source: str) -> None:
        """Grant access once for a captured payment of this order. Safe to repeat."""
        found = self.repo.payment_by_order(order_id, lock=False)
        if found is None:
            _log("capture_unknown_order", source=source)
            return
        self.repo.lock_profile(found.profile_id)
        payment = self.repo.payment_by_order(order_id)
        assert payment is not None
        if payment.status in {"paid", "duplicate", "refunded"}:
            return
        if entity.get("order_id") != payment.order_id:
            _log("capture_mismatch", payment=payment.id, check="order", source=source)
            if source == "checkout":
                raise HTTPException(400, "The payment could not be confirmed.")
            return
        if entity.get("status") != "captured":
            # Authorized but not yet captured: the capture webhook finishes it.
            _log("capture_pending", payment=payment.id, source=source)
            return
        if entity.get("amount") != payment.amount_paise or entity.get("currency") != payment.currency:
            _log("capture_mismatch", payment=payment.id, check="amount", source=source)
            if source == "checkout":
                raise HTTPException(400, "The payment could not be confirmed.")
            return
        provider_id = entity.get("id")
        if not isinstance(provider_id, str) or not razorpay.PAYMENT_ID.fullmatch(provider_id):
            _log("capture_mismatch", payment=payment.id, check="payment_id", source=source)
            return
        now = time.time()
        payment.provider_payment_id, payment.paid_at = provider_id, now
        entitlement = self.repo.entitlement(payment.profile_id, PRODUCT, lock=True)
        if entitlement is not None and entitlement.status == "active":
            # A second checkout paid as well: keep it visible for the owner to refund.
            payment.status = "duplicate"
            _log("capture_duplicate", payment=payment.id, source=source)
            return
        payment.status = "paid"
        if entitlement is None:
            self.repo.add(Entitlement(
                profile_id=payment.profile_id, product=PRODUCT, status="active",
                payment_id=payment.id, granted_at=now,
            ))
        else:
            entitlement.status, entitlement.payment_id = "active", payment.id
            entitlement.granted_at, entitlement.revoked_at = now, None
        _log("granted", payment=payment.id, source=source)

    def _mark_failed(self, entity: dict[str, Any]) -> None:
        order_id = entity.get("order_id")
        payment = self.repo.payment_by_order(order_id) if isinstance(order_id, str) else None
        if payment is not None and payment.status == "created":
            payment.status = "failed"
            _log("payment_failed", payment=payment.id)

    def _refund(self, refund: dict[str, Any] | None, entity: dict[str, Any] | None) -> None:
        provider_id = (refund or {}).get("payment_id") or (entity or {}).get("id")
        if not isinstance(provider_id, str):
            _log("refund_unknown_payment")
            return
        payment = self.repo.payment_by_provider_id(provider_id, lock=False)
        if payment is None:
            _log("refund_unknown_payment")
            return
        refunded = (refund or {}).get("amount")
        full = (entity or {}).get("status") == "refunded" or (
            isinstance(refunded, int) and refunded >= payment.amount_paise
        )
        if not full:
            # A partial refund keeps access; the owner decides any further step.
            _log("refund_partial", payment=payment.id)
            return
        self.repo.lock_profile(payment.profile_id)
        payment = self.repo.payment_by_provider_id(provider_id)
        assert payment is not None
        if payment.status == "refunded":
            return
        was_paid = payment.status == "paid"
        payment.status, payment.refunded_at = "refunded", time.time()
        entitlement = self.repo.entitlement(payment.profile_id, PRODUCT, lock=True)
        if was_paid and entitlement is not None and entitlement.payment_id == payment.id:
            entitlement.status, entitlement.revoked_at = "revoked", time.time()
        _log("refunded", payment=payment.id, revoked=was_paid)


def _entity(payload: dict[str, Any], name: str) -> dict[str, Any] | None:
    wrapper = payload.get(name)
    entity = wrapper.get("entity") if isinstance(wrapper, dict) else None
    return entity if isinstance(entity, dict) else None
