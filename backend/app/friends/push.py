"""Alerts that reach a friend whose browser is closed (Web Push).

The text is encrypted for one browser (RFC 8291), so the push service that carries it cannot read
it. The request is signed with this server's own key (RFC 8292). As with voice, no request leaves
while a transaction is open, and nothing here can fail the action that caused it.
"""

import base64
import json
import logging
import os
import re
import time
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor, wait
from contextlib import contextmanager
from dataclasses import dataclass
from functools import lru_cache
from urllib.parse import urlsplit

import httpx
import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.hashes import SHA256
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from fastapi import HTTPException

from app.core.event_log import event_logger
from app.settings import settings

# Subscriptions come from a browser, so only the browsers' own push services are ever called.
SERVICES = re.compile(
    r"fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com"
    r"|(?:[a-z0-9-]+\.)*push\.apple\.com|(?:[a-z0-9-]+\.)+notify\.windows\.com"
)
# An invitation to a party is stale news after an hour.
KEEP_SECONDS = 60 * 60
# The invitation is already saved. The person who sent it never waits longer than this.
PATIENCE = 5.0
# An address is all it takes to reach a browser, and this client logs every address it calls.
logging.getLogger("httpx").setLevel(logging.WARNING)


@dataclass(frozen=True)
class Alert:
    """One message for one browser."""

    endpoint: str
    p256dh: str
    auth: str
    title: str
    body: str


def _decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def _encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode()


def _point(key: ec.EllipticCurvePrivateKey) -> bytes:
    return key.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)


@lru_cache(maxsize=2)
def _signer(secret: str) -> ec.EllipticCurvePrivateKey:
    return ec.derive_private_key(int.from_bytes(_decode(secret), "big"), ec.SECP256R1())


def public_key() -> str | None:
    """What a browser needs to subscribe. None while alerts are not set up."""
    config = settings()
    if not config.push_private_key or not config.push_contact:
        return None
    return _encode(_point(_signer(config.push_private_key)))


def known_service(endpoint: str) -> bool:
    try:
        parts = urlsplit(endpoint)
        return (
            parts.scheme == "https" and parts.port in (None, 443) and not parts.username
            and SERVICES.fullmatch(parts.hostname or "") is not None
        )
    except ValueError:
        return False


def check_keys(p256dh: str, auth: str) -> None:
    """Refuse a subscription that could never be encrypted for."""
    try:
        ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), _decode(p256dh))
        if len(_decode(auth)) == 16:
            return
    except ValueError:
        pass
    raise HTTPException(422, "This browser sent an alert key we can't use.")


def _derive(length: int, salt: bytes, info: bytes, key: bytes) -> bytes:
    return HKDF(algorithm=SHA256(), length=length, salt=salt, info=info).derive(key)


def encrypt(
    text: bytes, p256dh: str, auth: str,
    sender: ec.EllipticCurvePrivateKey | None = None, salt: bytes | None = None,
) -> bytes:
    """RFC 8291, one record. A fresh key and salt every time; tests pass the RFC's own."""
    sender = sender or ec.generate_private_key(ec.SECP256R1())
    salt = salt or os.urandom(16)
    theirs = _decode(p256dh)
    ours = _point(sender)
    shared = sender.exchange(
        ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), theirs),
    )
    key = _derive(32, _decode(auth), b"WebPush: info\0" + theirs + ours, shared)
    content = _derive(16, salt, b"Content-Encoding: aes128gcm\0", key)
    nonce = _derive(12, salt, b"Content-Encoding: nonce\0", key)
    return (
        salt + (4096).to_bytes(4, "big") + bytes([len(ours)]) + ours
        + AESGCM(content).encrypt(nonce, text + b"\x02", None)
    )


def _send(alert: Alert) -> int:
    """The push service's answer, or 0 when it could not be reached."""
    config = settings()
    if not known_service(alert.endpoint):
        return 410
    origin = "https://" + str(urlsplit(alert.endpoint).hostname)
    token = jwt.encode(
        {"aud": origin, "exp": int(time.time()) + 12 * 60 * 60, "sub": config.push_contact},
        _signer(config.push_private_key), algorithm="ES256",
    )
    text = json.dumps({"title": alert.title, "body": alert.body}).encode()
    try:
        return httpx.post(
            alert.endpoint, content=encrypt(text, alert.p256dh, alert.auth),
            headers={
                "Authorization": f"vapid t={token}, k={public_key()}",
                "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream",
                "TTL": str(KEEP_SECONDS), "Urgency": "high",
            },
            timeout=2.5, follow_redirects=False, trust_env=False,
        ).status_code
    except (httpx.HTTPError, httpx.InvalidURL, ValueError):
        return 0


@contextmanager
def alerts() -> Iterator[tuple[list[Alert], list[str]]]:
    """Wrap a service transaction. Alerts go out after it commits; a rollback sends none.

    The second list then holds the endpoints whose browser has unsubscribed, to be forgotten.
    """
    pending: list[Alert] = []
    gone: list[str] = []
    yield pending, gone
    if not pending or public_key() is None:
        return
    pool = ThreadPoolExecutor(max_workers=8)
    jobs = {pool.submit(_send, alert): alert for alert in pending}
    done, _ = wait(jobs, timeout=PATIENCE)
    pool.shutdown(wait=False, cancel_futures=True)
    answers = {job: 0 if job.exception() else job.result() for job in done}
    gone.extend(jobs[job].endpoint for job in jobs if answers.get(job) in (404, 410))
    failed = sum(answers.get(job) not in (200, 201, 202, 404, 410) for job in jobs)
    if failed:
        event_logger().warning("games.friends.alert_failed count=%d", failed)
