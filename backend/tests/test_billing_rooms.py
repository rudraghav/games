"""Entitlement, webhook and rolling-quota checks against a disposable local database.

Razorpay is never called: its two HTTP calls are replaced with synthetic answers and
every key is a synthetic TEST value. Readings use stub writers, never a provider.
"""

import hashlib
import hmac
import json
import threading
import time
from uuid import uuid4

import jwt
import pytest
from fastapi.testclient import TestClient
from room_helpers import create, player, require_isolated
from sqlalchemy import delete, select, update
from test_astrology_rooms import completed

from app.billing import razorpay
from app.billing.service import PRODUCT, WINDOW_SECONDS, FastReadingSlots
from app.db import sessions
from app.games.tarot.reading import with_reader
from app.main import app
from app.models import Entitlement, FastReading, Payment, RateBucket
from app.settings import settings

KEY_SECRET, WEBHOOK_SECRET = "synthetic-key-secret", "synthetic-webhook-secret"
PRICE = 500000


@pytest.fixture
def client(monkeypatch):
    require_isolated()
    config = settings()
    for name, value in {
        "payments_enabled": True, "razorpay_key_id": "rzp_test_Synthetic1",
        "razorpay_key_secret": KEY_SECRET, "razorpay_webhook_secret": WEBHOOK_SECRET,
        "gemini_paid_api_key": "synthetic-paid-key", "tarot_fast_price_paise": PRICE,
        "tarot_paid_weekly_limit": 10,
    }.items():
        monkeypatch.setattr(config, name, value)
    with TestClient(app) as client:
        yield client


@pytest.fixture
def razorpay_api(monkeypatch):
    """Synthetic Razorpay: orders it created and payments it would report."""
    state = {"orders": [], "payments": {}}

    def create_order(amount, receipt, notes):
        order = {"id": "order_" + uuid4().hex[:14], "amount": amount, "currency": "INR",
                 "receipt": receipt, "notes": notes}
        state["orders"].append(order)
        return order

    def fetch_payment(payment_id):
        return state["payments"][payment_id]

    monkeypatch.setattr(razorpay, "create_order", create_order)
    monkeypatch.setattr(razorpay, "fetch_payment", fetch_payment)
    return state


def signed_in(providers=("google",), anonymous=False):
    token = jwt.encode({
        "sub": str(uuid4()), "aud": "games-dev", "iss": "games-local", "exp": int(time.time()) + 3600,
        "is_anonymous": anonymous, "app_metadata": {"providers": list(providers)},
    }, settings().app_secret, algorithm="HS256")
    return {"Authorization": f"Bearer {token}"}


def spread(client, headers):
    """A new solo Tarot spread with three cards chosen; also creates the profile."""
    room = create(client, headers, "tarot", 1)
    path = f"/v1/rooms/{room['id']}"
    assert client.put(path + "/ready", headers=headers, json={"ready": True}).status_code == 200
    room = client.post(path + "/start", headers=headers).json()
    for index in range(3):
        room = client.post(path + "/actions", headers=headers, json={
            "match_id": room["match_id"], "expected_version": room["match_version"],
            "action_id": str(uuid4()), "action": {"type": "pick", "choice": str(index)},
        }).json()
    return room, path


def profile_id(client, headers):
    return client.get("/v1/me", headers=headers).json()["profile"]["id"]


def pay_signature(order_id, payment_id):
    return hmac.new(KEY_SECRET.encode(), f"{order_id}|{payment_id}".encode(), hashlib.sha256).hexdigest()


def captured(order, payment_id=None, **changes):
    return {"id": payment_id or "pay_" + uuid4().hex[:14], "order_id": order["order_id"],
            "amount": order["amount_paise"], "currency": "INR", "status": "captured", **changes}


def webhook(client, event, payload, *, event_id=None, secret=WEBHOOK_SECRET, body=None):
    raw = body if body is not None else json.dumps({"event": event, "payload": payload}).encode()
    signature = hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
    return client.post("/v1/billing/razorpay/webhook", content=raw, headers={
        "X-Razorpay-Signature": signature, "X-Razorpay-Event-Id": event_id or "evt_" + uuid4().hex[:14],
        "Content-Type": "application/json",
    })


def buy(client, razorpay_api, headers):
    """Checkout and confirm through the browser path."""
    order = client.post("/v1/billing/tarot-fast/checkout", headers=headers).json()
    payment = captured(order)
    razorpay_api["payments"][payment["id"]] = payment
    response = client.post("/v1/billing/tarot-fast/verify", headers=headers, json={
        "order_id": order["order_id"], "payment_id": payment["id"],
        "signature": pay_signature(order["order_id"], payment["id"]),
    })
    assert response.status_code == 200, response.text
    return order, payment, response.json()


def entitlement(owner):
    with sessions()() as session:
        return session.scalar(select(Entitlement).where(Entitlement.profile_id == owner, Entitlement.product == PRODUCT))


# Who can buy -----------------------------------------------------------------------


def test_only_a_google_linked_account_can_open_checkout(client, razorpay_api):
    guest = player(client)
    spread(client, guest)
    assert client.post("/v1/billing/tarot-fast/checkout", headers=guest).status_code == 403
    email = signed_in(providers=("email",))
    spread(client, email)
    assert client.post("/v1/billing/tarot-fast/checkout", headers=email).status_code == 403
    status = client.get("/v1/billing/tarot-fast", headers=email).json()
    assert status["google_linked"] is False and status["entitled"] is False
    assert razorpay_api["orders"] == []


@pytest.mark.parametrize("changes", [{"payments_enabled": False}, {"razorpay_key_id": "rzp_live_Synthetic1"}])
def test_checkout_is_closed_unless_enabled_on_test_keys(client, razorpay_api, monkeypatch, changes):
    for name, value in changes.items():
        monkeypatch.setattr(settings(), name, value)
    google = signed_in()
    spread(client, google)
    assert client.post("/v1/billing/tarot-fast/checkout", headers=google).status_code == 503
    assert client.get("/v1/billing/tarot-fast", headers=google).json()["on_sale"] is False
    assert razorpay_api["orders"] == []


def test_checkout_reuses_one_open_order_with_the_server_price(client, razorpay_api):
    google = signed_in()
    spread(client, google)
    first = client.post("/v1/billing/tarot-fast/checkout", headers=google).json()
    second = client.post("/v1/billing/tarot-fast/checkout", headers=google).json()
    assert first == second and first["amount_paise"] == PRICE and first["key_id"].startswith("rzp_test_")
    assert len(razorpay_api["orders"]) == 1
    assert razorpay_api["orders"][0]["notes"]["product"] == PRODUCT


# Confirming a payment ----------------------------------------------------------------


def test_a_verified_capture_grants_once_and_blocks_a_second_purchase(client, razorpay_api):
    google = signed_in()
    spread(client, google)
    order, payment, status = buy(client, razorpay_api, google)
    assert status["entitled"] is True and status["used"] == 0 and status["limit"] == 10
    again = client.post("/v1/billing/tarot-fast/verify", headers=google, json={
        "order_id": order["order_id"], "payment_id": payment["id"],
        "signature": pay_signature(order["order_id"], payment["id"]),
    })
    assert again.status_code == 200 and again.json()["entitled"] is True
    assert client.post("/v1/billing/tarot-fast/checkout", headers=google).status_code == 409
    with sessions()() as session:
        rows = session.scalars(select(Payment).where(Payment.order_id == order["order_id"])).all()
        assert [(row.status, row.provider_payment_id, row.mode) for row in rows] == [("paid", payment["id"], "test")]


@pytest.mark.parametrize("problem", ["signature", "amount", "currency", "order", "authorized"])
def test_a_payment_that_does_not_match_grants_nothing(client, razorpay_api, problem):
    google = signed_in()
    spread(client, google)
    order = client.post("/v1/billing/tarot-fast/checkout", headers=google).json()
    payment = captured(order, **{
        "amount": {"amount": 100}, "currency": {"currency": "USD"}, "order": {"order_id": "order_Somebodyelse1"},
        "authorized": {"status": "authorized"},
    }.get(problem, {}))
    razorpay_api["payments"][payment["id"]] = payment
    signature = pay_signature(order["order_id"], payment["id"])
    if problem == "signature":
        signature = pay_signature(order["order_id"], "pay_Different12345")
    response = client.post("/v1/billing/tarot-fast/verify", headers=google, json={
        "order_id": order["order_id"], "payment_id": payment["id"], "signature": signature,
    })
    # An authorized payment is not an error: the capture webhook finishes it later.
    assert response.status_code == (200 if problem == "authorized" else 400)
    assert client.get("/v1/billing/tarot-fast", headers=google).json()["entitled"] is False


def test_nobody_can_confirm_another_persons_order(client, razorpay_api):
    buyer, other = signed_in(), signed_in()
    spread(client, buyer)
    spread(client, other)
    order = client.post("/v1/billing/tarot-fast/checkout", headers=buyer).json()
    payment = captured(order)
    razorpay_api["payments"][payment["id"]] = payment
    response = client.post("/v1/billing/tarot-fast/verify", headers=other, json={
        "order_id": order["order_id"], "payment_id": payment["id"],
        "signature": pay_signature(order["order_id"], payment["id"]),
    })
    assert response.status_code == 404
    assert client.get("/v1/billing/tarot-fast", headers=other).json()["entitled"] is False


# Webhooks -----------------------------------------------------------------------------


def test_webhooks_need_the_exact_signed_body(client, razorpay_api):
    google = signed_in()
    spread(client, google)
    order = client.post("/v1/billing/tarot-fast/checkout", headers=google).json()
    payload = {"payment": {"entity": captured(order)}}
    assert webhook(client, "order.paid", payload, secret="wrong-secret").status_code == 400
    raw = json.dumps({"event": "order.paid", "payload": payload}).encode()
    signature = hmac.new(WEBHOOK_SECRET.encode(), raw, hashlib.sha256).hexdigest()
    tampered = raw.replace(str(PRICE).encode(), b"100")
    response = client.post("/v1/billing/razorpay/webhook", content=tampered, headers={
        "X-Razorpay-Signature": signature, "X-Razorpay-Event-Id": "evt_Tampered1234",
    })
    assert response.status_code == 400
    missing_id = client.post("/v1/billing/razorpay/webhook", content=raw, headers={"X-Razorpay-Signature": signature})
    assert missing_id.status_code == 400
    assert client.get("/v1/billing/tarot-fast", headers=google).json()["entitled"] is False


def test_repeated_and_reordered_capture_events_grant_exactly_once(client, razorpay_api):
    google = signed_in()
    spread(client, google)
    owner = profile_id(client, google)
    order = client.post("/v1/billing/tarot-fast/checkout", headers=google).json()
    payload = {"payment": {"entity": captured(order)}}
    assert webhook(client, "payment.captured", payload, event_id="evt_Captured12345").status_code == 204
    granted = entitlement(owner)
    assert granted is not None and granted.status == "active"
    # The same delivery again, then the other capture event, then the browser path.
    assert webhook(client, "payment.captured", payload, event_id="evt_Captured12345").status_code == 204
    assert webhook(client, "order.paid", payload, event_id="evt_Orderpaid12345").status_code == 204
    entity = payload["payment"]["entity"]
    razorpay_api["payments"][entity["id"]] = entity
    assert client.post("/v1/billing/tarot-fast/verify", headers=google, json={
        "order_id": order["order_id"], "payment_id": entity["id"],
        "signature": pay_signature(order["order_id"], entity["id"]),
    }).status_code == 200
    again = entitlement(owner)
    assert again is not None and again.granted_at == granted.granted_at and again.payment_id == granted.payment_id


def test_a_full_refund_revokes_and_a_partial_refund_keeps_access(client, razorpay_api):
    google = signed_in()
    spread(client, google)
    _order, payment, _status = buy(client, razorpay_api, google)
    partial = {"refund": {"entity": {"id": "rfnd_Partial12345", "payment_id": payment["id"], "amount": 1000}},
               "payment": {"entity": {**payment, "status": "captured"}}}
    assert webhook(client, "refund.processed", partial).status_code == 204
    assert client.get("/v1/billing/tarot-fast", headers=google).json()["entitled"] is True
    full = {"refund": {"entity": {"id": "rfnd_Full12345678", "payment_id": payment["id"], "amount": PRICE}},
            "payment": {"entity": {**payment, "status": "refunded"}}}
    assert webhook(client, "refund.processed", full).status_code == 204
    assert client.get("/v1/billing/tarot-fast", headers=google).json()["entitled"] is False
    with sessions()() as session:
        assert session.scalar(select(Payment.status).where(Payment.provider_payment_id == payment["id"])) == "refunded"


# Fast readings and the rolling quota ---------------------------------------------------


def reading_writer(monkeypatch, *, answer="fast", seen=None):
    def write(cards, question, *, fast=False, **_kwargs):
        if seen is not None:
            seen.append(fast)
        if answer == "fail":
            raise RuntimeError("synthetic failure")
        result = completed(cards)
        return with_reader(result, "gemini-4-hydrogen") if fast and answer == "fast" else result

    monkeypatch.setattr("app.rooms.service.generate_reading", write)


def read(client, headers):
    room, path = spread(client, headers)
    return room, client.post(path + "/reading", headers=headers, json={"match_id": room["match_id"]})


def test_ten_fast_readings_in_seven_days_then_standard_until_one_ages_out(client, razorpay_api, monkeypatch):
    google = signed_in()
    spread(client, google)
    owner = profile_id(client, google)
    buy(client, razorpay_api, google)
    seen: list[bool] = []
    reading_writer(monkeypatch, seen=seen)
    for _ in range(10):
        _room, response = read(client, google)
        assert response.status_code == 200 and response.json()["api_tier"] == "paid"
        assert response.json()["reading"]["reader"] == "fast"
    status = client.get("/v1/billing/tarot-fast", headers=google).json()
    assert status["used"] == 10 and status["next_slot_at"] is not None
    # The 11th reading still happens, on the standard reader, and spends no slot. (The
    # existing 10-an-hour start limit is separate; clear it to stand for a later hour.)
    with sessions()() as session, session.begin():
        session.execute(delete(RateBucket))
    _room, eleventh = read(client, google)
    assert eleventh.status_code == 200 and "reader" not in eleventh.json()["reading"]
    assert seen == [True] * 10 + [False]
    # Rolling window: once the oldest fast reading is over 7 days old, a slot frees up.
    with sessions()() as session, session.begin():
        oldest = session.scalars(select(FastReading).where(FastReading.profile_id == owner)
                                 .order_by(FastReading.used_at).limit(1)).one()
        oldest.used_at = time.time() - WINDOW_SECONDS - 1
    assert client.get("/v1/billing/tarot-fast", headers=google).json()["used"] == 9
    _room, twelfth = read(client, google)
    assert twelfth.json()["reading"]["reader"] == "fast" and seen[-1] is True


def test_failed_or_standard_answers_release_the_slot(client, razorpay_api, monkeypatch):
    google = signed_in()
    spread(client, google)
    buy(client, razorpay_api, google)
    reading_writer(monkeypatch, answer="fail")
    room, failed = read(client, google)
    assert failed.status_code == 502
    reading_writer(monkeypatch, answer="standard")
    _other, fallback = read(client, google)
    assert fallback.status_code == 200 and "reader" not in fallback.json()["reading"]
    assert client.get("/v1/billing/tarot-fast", headers=google).json()["used"] == 0
    with sessions()() as session:
        statuses = session.scalars(select(FastReading.status).where(FastReading.match_id == room["match_id"])).all()
        assert statuses == ["released"]


def test_readers_without_a_pass_never_get_a_fast_slot(client, monkeypatch):
    seen: list[bool] = []
    reading_writer(monkeypatch, seen=seen)
    for headers in (player(client), signed_in()):
        _room, response = read(client, headers)
        assert response.status_code == 200 and response.json()["api_tier"] == settings().tarot_api_tier
    assert seen == [False, False]


def test_two_starts_cannot_both_take_the_last_slot(client, razorpay_api, monkeypatch):
    monkeypatch.setattr(settings(), "tarot_paid_weekly_limit", 1)
    google = signed_in()
    spread(client, google)
    owner = profile_id(client, google)
    buy(client, razorpay_api, google)
    first, _ = spread(client, google)
    second, _ = spread(client, google)
    holding, entered, results = threading.Event(), threading.Event(), {}

    def take(name, match_id, hold):
        with sessions()() as session, session.begin():
            results[name] = FastReadingSlots(session).reserve(owner, match_id)
            if hold:
                holding.set()
                assert entered.wait(10)
                time.sleep(0.3)  # The other start is now waiting on this person's lock.

    a = threading.Thread(target=take, args=("a", first["match_id"], True))
    a.start()
    assert holding.wait(10)
    b = threading.Thread(target=take, args=("b", second["match_id"], False))
    b.start()
    entered.set()
    a.join(10)
    b.join(10)
    assert results == {"a": True, "b": False}


def test_a_revoked_pass_stops_new_fast_readings(client, razorpay_api, monkeypatch):
    google = signed_in()
    spread(client, google)
    owner = profile_id(client, google)
    buy(client, razorpay_api, google)
    with sessions()() as session, session.begin():
        session.execute(update(Entitlement).where(Entitlement.profile_id == owner).values(status="revoked"))
    seen: list[bool] = []
    reading_writer(monkeypatch, seen=seen)
    read(client, google)
    assert seen == [False]
