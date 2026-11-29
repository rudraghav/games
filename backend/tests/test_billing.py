"""Pure payment checks: Razorpay signatures, the test-key gate and linked sign-in methods."""

import hashlib
import hmac
import time
from uuid import uuid4

import jwt
import pytest

from app import auth
from app.billing import razorpay
from app.settings import settings

SECRET = "synthetic-test-secret"


def sign(message: bytes, secret: str = SECRET) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def test_checkout_signature_covers_our_order_and_the_payment():
    good = sign(b"order_Abc123456789|pay_Xyz987654321")
    assert razorpay.payment_signature_valid("order_Abc123456789", "pay_Xyz987654321", good, SECRET)
    # Another order, another payment, another secret or a malformed value all fail.
    assert not razorpay.payment_signature_valid("order_Other1234567", "pay_Xyz987654321", good, SECRET)
    assert not razorpay.payment_signature_valid("order_Abc123456789", "pay_Other12345678", good, SECRET)
    assert not razorpay.payment_signature_valid("order_Abc123456789", "pay_Xyz987654321", good, "other")
    assert not razorpay.payment_signature_valid("order_Abc123456789", "pay_Xyz987654321", good.upper(), SECRET)
    assert not razorpay.payment_signature_valid("order_Abc123456789", "pay_Xyz987654321", "", SECRET)
    assert not razorpay.payment_signature_valid("order_Abc123456789", "pay_Xyz987654321", good, "")


def test_webhook_signature_covers_the_exact_raw_body():
    body = b'{"event":"order.paid","payload":{}}'
    good = sign(body)
    assert razorpay.webhook_signature_valid(body, good, SECRET)
    assert not razorpay.webhook_signature_valid(body + b" ", good, SECRET)
    assert not razorpay.webhook_signature_valid(b'{"payload":{},"event":"order.paid"}', good, SECRET)
    assert not razorpay.webhook_signature_valid(body, None, SECRET)
    assert not razorpay.webhook_signature_valid(body, good, "")


@pytest.mark.parametrize(("enabled", "key", "ready"), [
    (False, "rzp_test_Abc123", False),
    (True, "rzp_test_Abc123", True),
    # A live key cannot open payments in this build, even when enabled.
    (True, "rzp_live_Abc123", False),
    (True, "", False),
])
def test_payments_open_only_when_enabled_on_test_keys(monkeypatch, enabled, key, ready):
    config = settings()
    monkeypatch.setattr(config, "payments_enabled", enabled)
    monkeypatch.setattr(config, "razorpay_key_id", key)
    monkeypatch.setattr(config, "razorpay_key_secret", "test-secret")
    monkeypatch.setattr(config, "razorpay_webhook_secret", "test-webhook-secret")
    assert razorpay.configured() is ready


def test_payment_ids_are_checked_before_any_request():
    with pytest.raises(razorpay.RazorpayError):
        razorpay.fetch_payment("pay_../../orders")


def _token(**claims) -> str:
    config = settings()
    return jwt.encode({"sub": str(uuid4()), "aud": "games-dev", "iss": "games-local",
                       "exp": int(time.time()) + 600, **claims}, config.app_secret, algorithm="HS256")


@pytest.mark.parametrize(("claims", "google"), [
    ({"is_anonymous": True}, False),
    ({"is_anonymous": False, "app_metadata": {"providers": ["email"]}}, False),
    ({"is_anonymous": False, "app_metadata": {"providers": ["email", "google"]}}, True),
    # Supabase keeps providers in server-owned app_metadata; user_metadata is user-editable.
    ({"is_anonymous": False, "user_metadata": {"providers": ["google"]}}, False),
    ({"is_anonymous": False, "app_metadata": {"providers": "google"}}, False),
    ({"is_anonymous": True, "app_metadata": {"providers": ["google"]}}, False),
])
def test_google_linked_reads_only_server_owned_provider_claims(monkeypatch, claims, google):
    config = settings()
    monkeypatch.setattr(config, "dev_auth_enabled", True)
    monkeypatch.setattr(config, "app_env", "development")
    monkeypatch.setattr(config, "app_secret", "x" * 40)
    monkeypatch.delenv("VERCEL", raising=False)
    assert auth.identity("Bearer " + _token(**claims)).google_linked is google
