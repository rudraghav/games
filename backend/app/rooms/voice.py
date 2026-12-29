"""LiveKit Cloud signing and post-commit revocation for private parties.

Provider identifiers are opaque. Only the participant grant reaches the caller.
No network request is made while holding a game or party transaction open.
"""

import hmac
import re
import time
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager

import httpx
import jwt

from app.auth import Identity
from app.core.event_log import event_logger
from app.rooms.party_runs import CHANNEL
from app.rooms.party_types import VoiceRemoval
from app.rooms.schemas import PartyVoiceGrant
from app.settings import settings

VOICE_SECONDS = 6
_CLOUD_URL = re.compile(r"wss://[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.livekit\.cloud")


def _configured() -> bool:
    config = settings()
    return (
        _CLOUD_URL.fullmatch(config.livekit_url) is not None
        and bool(config.livekit_api_key.strip())
        and len(config.livekit_api_secret.strip()) >= 32
    )


def voice_available(actor: Identity) -> bool:
    return (
        settings().party_voice_enabled
        and not actor.anonymous
        and actor.google_linked
        and _configured()
    )


def runs_available() -> bool:
    return settings().party_coop_enabled and _configured()


def _room(room_id: str, zone: str, circle_id: str | None = None) -> str:
    # Keep existing floor identities, but isolate each immutable circle
    # roster in its own provider room, even if proximity overlaps.
    if circle_id is None:
        data = f"party-voice-v1:{room_id}:{zone}".encode()
    else:
        data = f"party-circle-v1:{room_id}:{zone}:{circle_id}".encode()
    return hmac.digest(settings().app_secret.encode(), data, "sha256").hex()


def _sign(video: dict[str, object], subject: str | None = None) -> str:
    config = settings()
    now = int(time.time())
    claims: dict[str, object] = {
        "iss": config.livekit_api_key, "iat": now, "nbf": now, "exp": now + 60,
        "video": video,
    }
    if subject is not None:
        claims["sub"] = subject
    return jwt.encode(claims, config.livekit_api_secret, algorithm="HS256")


def voice_grant(
    room_id: str, zone: str, voice_id: str, circle_id: str | None = None,
) -> PartyVoiceGrant:
    camera = settings().party_camera_enabled
    token = _sign({
        "room": _room(room_id, zone, circle_id), "roomJoin": True, "canSubscribe": True,
        "canPublish": True, "canPublishData": False, "canUpdateOwnMetadata": False,
        "canPublishSources": ["microphone", "camera"] if camera else ["microphone"],
    }, voice_id)
    return PartyVoiceGrant(url=settings().livekit_url, token=token, voice_id=voice_id, camera=camera)


def run_grant(room_id: str, run_id: str, link: str) -> tuple[str, str]:
    """The relay's address and a pass for one run's data. It can carry no sound or picture."""
    token = _sign({
        "room": _room(room_id, CHANNEL, run_id), "roomJoin": True, "canSubscribe": True,
        "canPublish": False, "canPublishData": True, "canUpdateOwnMetadata": False,
    }, link)
    return settings().livekit_url, token


def _remove(item: VoiceRemoval) -> bool:
    # Revoke even if the feature has just been disabled. Allow only the managed
    # Cloud endpoint: self-hosted servers do not implement this token revocation.
    if not _configured():
        return False
    room = _room(item.room_id, item.zone, item.circle_id)
    token = _sign({"room": room, "roomAdmin": True})
    origin = "https://" + settings().livekit_url.removeprefix("wss://")
    try:
        response = httpx.post(
            origin + "/twirp/livekit.RoomService/RemoveParticipant",
            headers={"Authorization": f"Bearer {token}"},
            # Cloud also revokes a token when it has not connected yet. Each
            # grant uses a new subject so the clock buffer cannot evict a rejoin.
            json={"room": room, "identity": item.voice_id,
                  "revoke_token_ts": int(time.time()) + 10},
            timeout=1.5, follow_redirects=False, trust_env=False,
        )
        return response.is_success
    except httpx.HTTPError:
        return False


@contextmanager
def revocations() -> Iterator[list[VoiceRemoval]]:
    """Wrap the service transaction. Discard all pending calls on rollback.

    Local eviction always commits first. Clients discard absent identities and
    fail closed on missed pulses even when the provider cannot be reached.
    """
    pending: list[VoiceRemoval] = []
    yield pending
    if not pending:
        return
    if len(pending) == 1:
        failed = int(not _remove(pending[0]))
    else:
        with ThreadPoolExecutor(max_workers=6) as pool:
            failed = sum(not ok for ok in pool.map(_remove, pending))
    if failed:
        event_logger().warning("games.party.voice.removal_failed count=%d", failed)
