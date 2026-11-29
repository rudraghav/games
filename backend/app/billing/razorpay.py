"""Razorpay adapter: signatures are pure functions; the two HTTP calls are isolated here.

Formulas from Razorpay's docs (read 29 Nov 2026):
- Checkout: HMAC-SHA256(order_id + "|" + payment_id) with the key secret, where
  order_id is the one OUR server created, never the one the browser echoes back.
- Webhook: HMAC-SHA256 of the raw request body with the webhook secret, sent in
  X-Razorpay-Signature. Event ids arrive in x-razorpay-event-id.
"""

from __future__ import annotations

import hashlib
import hmac
import re
from typing import Any

import httpx

from app.settings import settings

API = "https://api.razorpay.com/v1"
ORDER_ID = re.compile(r"^order_[A-Za-z0-9]{6,40}$")
PAYMENT_ID = re.compile(r"^pay_[A-Za-z0-9]{6,40}$")
SIGNATURE = re.compile(r"^[0-9a-f]{64}$")


class RazorpayError(RuntimeError):
    """Razorpay could not be reached or answered unexpectedly. Never carries secrets."""


def is_test_key(key_id: str) -> bool:
    return key_id.startswith("rzp_test_")


def configured() -> bool:
    """Payments run only when enabled, fully configured and on TEST keys."""
    config = settings()
    return bool(
        config.payments_enabled
        and is_test_key(config.razorpay_key_id)
        and config.razorpay_key_secret
        and config.razorpay_webhook_secret
    )


def _digest(secret: str, message: bytes) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def payment_signature_valid(order_id: str, payment_id: str, signature: str, secret: str) -> bool:
    if not secret or not SIGNATURE.fullmatch(signature or ""):
        return False
    return hmac.compare_digest(_digest(secret, f"{order_id}|{payment_id}".encode()), signature)


def webhook_signature_valid(body: bytes, signature: str | None, secret: str) -> bool:
    if not secret or not signature or not SIGNATURE.fullmatch(signature):
        return False
    return hmac.compare_digest(_digest(secret, body), signature)


def _auth() -> tuple[str, str]:
    config = settings()
    return config.razorpay_key_id, config.razorpay_key_secret


def _json(response: httpx.Response) -> dict[str, Any]:
    if response.status_code >= 400:
        raise RazorpayError(f"Razorpay answered HTTP {response.status_code}.")
    try:
        body = response.json()
    except ValueError:
        raise RazorpayError("Razorpay answered without JSON.") from None
    if not isinstance(body, dict):
        raise RazorpayError("Razorpay answered with an unexpected shape.")
    return body


def create_order(amount_paise: int, receipt: str, notes: dict[str, str]) -> dict[str, Any]:
    try:
        response = httpx.post(
            API + "/orders", auth=_auth(), timeout=10,
            json={"amount": amount_paise, "currency": "INR", "receipt": receipt, "notes": notes},
        )
    except httpx.HTTPError:
        raise RazorpayError("Razorpay could not be reached.") from None
    order = _json(response)
    if not ORDER_ID.fullmatch(str(order.get("id", ""))):
        raise RazorpayError("Razorpay returned an unexpected order id.")
    return order


def fetch_payment(payment_id: str) -> dict[str, Any]:
    if not PAYMENT_ID.fullmatch(payment_id):
        raise RazorpayError("That payment id is not a Razorpay payment id.")
    try:
        response = httpx.get(API + "/payments/" + payment_id, auth=_auth(), timeout=10)
    except httpx.HTTPError:
        raise RazorpayError("Razorpay could not be reached.") from None
    return _json(response)
