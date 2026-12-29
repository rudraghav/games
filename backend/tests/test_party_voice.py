"""Private party voice journeys. All accounts, provider credentials and media IDs are synthetic."""

import secrets
import time
from types import SimpleNamespace
from uuid import UUID, uuid4

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from room_helpers import create, linked_player, player, user_of
from test_private_party import client as client
from test_private_party import configure, join, pulse
from test_private_party import database as database
from test_private_party import house as house

from app import auth
from app.models import PartyPresence
from app.settings import Settings, settings

URL = "wss://demo.livekit.cloud"


def verify(token):
    return jwt.decode(
        token, settings().livekit_api_secret, algorithms=["HS256"], issuer=settings().livekit_api_key,
    )


@pytest.fixture
def provider(monkeypatch, database):
    """No outbound connections. Record only the opaque identifiers of revoked sessions."""
    config = settings()
    monkeypatch.setattr(config, "party_voice_enabled", True)
    monkeypatch.setattr(config, "livekit_url", URL)
    monkeypatch.setattr(config, "livekit_api_key", "testkey")
    monkeypatch.setattr(config, "livekit_api_secret", secrets.token_hex(32))
    removed = []

    def remove(url, *, json, headers, timeout, **kwargs):
        assert kwargs.get("follow_redirects") is False
        assert url == "https://demo.livekit.cloud/twirp/livekit.RoomService/RemoveParticipant"
        assert timeout
        admin = verify(headers["Authorization"].removeprefix("Bearer "))
        assert admin["video"]["roomAdmin"] is True
        assert admin["video"]["room"] == json["room"]
        assert int(time.time()) <= int(json["revoke_token_ts"]) <= int(time.time()) + 60
        removed.append((json["room"], json["identity"]))
        return httpx.Response(200, json={}, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx, "post", remove)
    return removed


@pytest.fixture
def party(client, house, provider):
    host, room, path = house
    guest = linked_player(client)
    assert configure(client, path, host).status_code == 200
    assert join(client, guest, room["code"]).status_code == 200
    return host, guest, path


def request(client, path, who, **overrides):
    return client.post(path + "/party/voice", headers=who, json={
        "zone": "garden", "confirmed_adult": True, **overrides,
    })


def connect(client, path, who, zone="garden"):
    before = pulse(client, path, who, zone=zone)
    assert before.status_code == 200 and before.json()["voice_available"] is True
    response = request(client, path, who, zone=zone)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "private, no-store"
    data = response.json()
    assert set(data) == {"url", "token", "voice_id", "camera"}
    assert data["url"] == URL and UUID(data["voice_id"]).version == 4
    claims = verify(data["token"])
    assert claims["sub"] == data["voice_id"]
    assert user_of(who) not in str(claims) and path.split("/")[-1] not in str(claims)
    assert 0 < claims["exp"] - time.time() <= 61
    grant = claims["video"]
    assert grant["roomJoin"] and grant["canPublish"] and grant["canSubscribe"]
    assert grant["canUpdateOwnMetadata"] is False
    assert data["camera"] is settings().party_camera_enabled
    allowed = ["microphone", "camera"] if data["camera"] else ["microphone"]
    assert grant["canPublishSources"] == allowed and grant["canPublishData"] is False
    assert not any(grant.get(k) for k in ("roomAdmin", "roomCreate", "roomList", "roomRecord"))
    return grant["room"], data["voice_id"]


def peers(client, path, who, identity, **overrides):
    response = pulse(client, path, who, voice_id=identity, **overrides)
    assert response.status_code == 200
    return response.json()["voice_peers"]


def leave(client, path, who, identity):
    response = client.post(path + "/party/voice/leave", headers=who, json={
        "zone": "garden", "voice_id": identity,
    })
    assert response.status_code == 204 and not response.content


def test_voice_is_off_even_if_local_provider_credentials_are_present(monkeypatch):
    monkeypatch.delenv("PARTY_VOICE_ENABLED", raising=False)
    assert Settings(
        _env_file=None, livekit_url=URL, livekit_api_key="testkey",
        livekit_api_secret=secrets.token_hex(32),
    ).party_voice_enabled is False


def test_a_pass_allows_the_camera_only_when_it_is_switched_on(client, party, monkeypatch):
    host, guest, path = party
    assert Settings(_env_file=None).party_camera_enabled is False
    connect(client, path, host)
    monkeypatch.setattr(settings(), "party_camera_enabled", True)
    connect(client, path, guest)
    # Camera follows voice. It never opens a silent party by itself.
    monkeypatch.setattr(settings(), "party_voice_enabled", False)
    assert request(client, path, guest).status_code == 403


@pytest.mark.parametrize(("field", "invalid"), [
    ("party_voice_enabled", False),
    ("livekit_url", "ws://demo.livekit.cloud"),
    ("livekit_url", "wss://demo.livekit.cloud.invalid"),
    ("livekit_url", "wss://demo.livekit.cloud/path"),
    ("livekit_api_key", ""),
    ("livekit_api_secret", "too-short"),
])
def test_disabled_or_incomplete_config_keeps_the_party_silent(client, party, monkeypatch, field, invalid):
    host, _, path = party
    monkeypatch.setattr(settings(), field, invalid)
    response = pulse(client, path, host)
    assert response.status_code == 200 and response.json()["voice_available"] is False
    assert response.json()["voice_peers"] is None
    assert request(client, path, host).status_code == 403


def test_only_an_active_member_with_explicit_consent_can_join(client, house, party, monkeypatch):
    host, _, path = party
    assert request(client, path, {}).status_code == 401
    assert request(client, path, linked_player(client)).status_code == 404
    guest = player(client)
    assert join(client, guest, house[1]["code"], "Anonymous").status_code == 200
    assert not pulse(client, path, guest).json()["voice_available"]
    assert request(client, path, guest).status_code == 403
    assert request(client, path, host).status_code == 409
    assert pulse(client, path, host).status_code == 200
    assert request(client, path, host, zone="reef").status_code == 409
    assert client.post(path + "/party/voice", headers=host, json={"zone": "garden"}).status_code == 422
    for bad in ({"confirmed_adult": False}, {"confirmed_adult": 1}, {"confirmed_adult": "true"},
                {"user_id": user_of(guest)}, {"voice_id": str(uuid4())}, {"roomAdmin": True}):
        assert request(client, path, host, **bad).status_code == 422
    assert pulse(client, path, host, voice_id="spoofed").status_code == 422
    later = time.time() + 11
    monkeypatch.setattr(time, "time", lambda: later)
    assert request(client, path, host).status_code == 409


def test_hosted_identity_requires_signed_google_link_and_nonanonymous_claim(client, party, monkeypatch):
    host, _, path = party
    assert pulse(client, path, host).status_code == 200
    key = ec.generate_private_key(ec.SECP256R1())
    monkeypatch.setattr(settings(), "dev_auth_enabled", False)
    monkeypatch.setattr(settings(), "supabase_url", "https://example.invalid")
    monkeypatch.setattr(auth, "jwks_client", lambda: SimpleNamespace(
        get_signing_key_from_jwt=lambda _: SimpleNamespace(key=key.public_key()),
    ))

    def signed(**overrides):
        token = jwt.encode({
            "sub": user_of(host), "aud": "authenticated", "iss": "https://example.invalid/auth/v1",
            "exp": 4102444800, "user_metadata": {"provider": "google"}, **overrides,
        }, key, algorithm="ES256")
        return {"Authorization": "Bearer " + token}

    for invalid in (
        {"is_anonymous": False}, {"app_metadata": {"provider": "google"}},
        {"is_anonymous": True, "app_metadata": {"provider": "google"}},
        {"is_anonymous": False, "app_metadata": {"providers": "google"}},
        {"is_anonymous": False, "app_metadata": {"provider": "email"}},
    ):
        assert request(client, path, signed(**invalid)).status_code in (401, 403)
    for valid in ({"provider": "google"}, {"providers": ["email", "google"]}):
        assert request(client, path, signed(is_anonymous=False, app_metadata=valid)).status_code == 200


def test_switching_to_an_adult_game_rechecks_each_members_game_gate(client, party):
    host, guest, path = party
    _, a = connect(client, path, host)
    _, b = connect(client, path, guest)
    assert peers(client, path, host, a)
    changed = client.put(path + "/settings", headers=host, json={
        "game_id": "truth-or-dare", "capacity": 2, "settings": {"adults_only": True},
    })
    assert changed.status_code == 200
    assert pulse(client, path, guest, voice_id=b).status_code == 403
    assert request(client, path, guest).status_code == 403
    assert not peers(client, path, host, a)
    assert client.post(path + "/adult-confirmation", headers=guest).status_code == 200
    assert request(client, path, guest, confirmed_adult=False).status_code == 422


def test_disabling_voice_redacts_the_roster_and_keeps_the_map_live(client, party, monkeypatch):
    host, guest, path = party
    _, a = connect(client, path, host)
    _, b = connect(client, path, guest)
    assert peers(client, path, host, a)
    monkeypatch.setattr(settings(), "party_voice_enabled", False)
    response = pulse(client, path, host, voice_id=a)
    assert response.status_code == 200 and len(response.json()["people"]) == 2
    assert response.json()["voice_available"] is False and response.json()["voice_peers"] is None
    assert a not in response.text and b not in response.text


def test_only_authorized_nearby_sessions_appear_and_only_in_voice(client, party):
    host, guest, path = party
    room, a = connect(client, path, host)
    same, b = connect(client, path, guest)
    assert room == same and a != b
    assert peers(client, path, host, a) == [{"user_id": user_of(guest), "voice_id": b}]
    assert peers(client, path, guest, b) == [{"user_id": user_of(host), "voice_id": a}]
    # Δx=5, Δz=5 lies outside the seven-unit radius even though each axis fits.
    assert peers(client, path, guest, b, x=8, z=5.5) == []
    assert peers(client, path, host, a) == []
    assert peers(client, path, guest, b, x=10) == []
    assert peers(client, path, guest, b, x=9.99) == [{"user_id": user_of(host), "voice_id": a}]
    for private in (pulse(client, path, host), pulse(client, path, host, voice_id=b)):
        assert private.status_code == 200 and private.json()["voice_peers"] is None
        assert a not in private.text and b not in private.text
    for url in (path, path + "/screen"):
        public = client.get(url, headers=host)
        assert public.status_code == 200 and a not in public.text and b not in public.text


def test_other_room_same_users_and_space_has_separate_voice(client, party, provider):
    host, guest, path = party
    other = create(client, host)
    second = "/v1/rooms/" + other["id"]
    assert configure(client, second, host).status_code == 200
    assert join(client, guest, other["code"]).status_code == 200
    room, a = connect(client, path, host)
    different, b = connect(client, second, host)
    assert room != different and a != b
    assert peers(client, second, guest, a) is None
    assert peers(client, path, host, b) is None
    leave(client, second, guest, b)
    leave(client, second, host, a)
    assert not provider
    assert peers(client, second, host, b) == []


def test_only_matching_pulses_extend_consent_and_expired_ids_cannot_revive_it(
    client, party, house, database, provider,
):
    host, guest, path = party
    room, a = connect(client, path, host)
    _, b = connect(client, path, guest)

    # Age the two leases independently of pose expiry and provider JWT clocks.
    def age(seconds):
        with database.begin() as session:
            for person in (host, guest):
                pose = session.get(PartyPresence, (house[1]["id"], user_of(person)))
                pose.voice_seen_at -= seconds

    age(4)
    assert peers(client, path, guest, b)
    assert pulse(client, path, host).json()["voice_peers"] is None
    age(3)
    assert peers(client, path, guest, b) == []
    assert provider == [(room, a)]
    assert peers(client, path, host, a) is None
    assert peers(client, path, guest, b) == []


def test_only_the_current_voice_tab_can_move_a_speaker_until_leave(client, party):
    host, guest, path = party
    _, listener = connect(client, path, host)
    _, old = connect(client, path, guest)
    _, current = connect(client, path, guest)
    assert old != current
    assert peers(client, path, guest, current, x=4, z=2, dance="spin")
    for tab in ({"voice_id": old}, {}):
        stale = pulse(client, path, guest, x=-12, z=-7, dance="sway", **tab)
        assert stale.status_code == 200 and stale.json()["voice_peers"] is None
        heard = pulse(client, path, host, voice_id=listener).json()
        assert heard["voice_peers"] == [{"user_id": user_of(guest), "voice_id": current}]
        speaker = next(person for person in heard["people"] if person["id"] == user_of(guest))
        assert (speaker["x"], speaker["z"], speaker["dance"]) == (4, 2, "spin")
    leave(client, path, guest, current)
    assert pulse(client, path, guest, x=-12, z=-7).status_code == 200
    heard = pulse(client, path, host, voice_id=listener).json()
    assert heard["voice_peers"] == []
    speaker = next(person for person in heard["people"] if person["id"] == user_of(guest))
    assert (speaker["x"], speaker["z"]) == (-12, -7)


def test_leave_is_idempotent_and_stale_tabs_cannot_end_a_new_session(client, party, provider):
    host, guest, path = party
    first = connect(client, path, guest)
    latest = connect(client, path, guest)
    assert first[0] == latest[0] and first[1] != latest[1]
    assert provider == [first]
    leave(client, path, guest, first[1])
    leave(client, path, host, latest[1])
    assert peers(client, path, guest, latest[1]) == []
    leave(client, path, guest, latest[1])
    leave(client, path, guest, latest[1])
    assert provider == [first, latest]
    assert peers(client, path, guest, latest[1]) is None


@pytest.mark.parametrize("action", ["kick", "ban", "leave", "zone-ban"])
def test_removal_revokes_at_provider_and_in_the_party(client, party, provider, action, monkeypatch):
    host, guest, path = party
    identity = connect(client, path, guest)
    uid = user_of(guest)
    if action == "leave":
        out = client.post(path + "/leave", headers=guest)
    elif action == "zone-ban":
        monkeypatch.setattr(settings(), "lounge_owner_id", user_of(host))
        out = client.post("/v1/lounge/zones/garden/bans", headers=host, json={"user_id": uid})
    else:
        out = client.delete(path + "/members/" + uid, headers=host, params={"ban": action == "ban"})
    assert out.status_code == 200
    assert identity in provider
    assert pulse(client, path, guest, voice_id=identity[1]).status_code in (403, 404)
    assert request(client, path, guest).status_code in (403, 404)


@pytest.mark.parametrize("blocked_host", [False, True])
def test_host_guest_block_always_removes_the_guest(client, party, provider, blocked_host):
    host, guest, path = party
    a = connect(client, path, host)
    b = connect(client, path, guest)
    actor, target = (guest, host) if blocked_host else (host, guest)
    assert client.post(
        "/v1/lounge/blocks", headers=actor, json={"user_id": user_of(target)},
    ).status_code == 200
    assert provider == [b]
    assert peers(client, path, host, a[1]) == []
    assert request(client, path, guest).status_code == 403


def test_blocked_guests_cannot_reappear_in_each_others_voice_rosters(client, house, party, provider):
    _, guest, path = party
    other = linked_player(client)
    assert join(client, other, house[1]["code"], "Other").status_code == 200
    a = connect(client, path, guest)
    b = connect(client, path, other)
    assert peers(client, path, guest, a[1])
    assert client.post(
        "/v1/lounge/blocks", headers=guest, json={"user_id": user_of(other)},
    ).status_code == 200
    assert provider == [a] and b not in provider
    _, new_a = connect(client, path, guest)
    _, new_b = connect(client, path, other)
    assert peers(client, path, guest, new_a) == []
    assert peers(client, path, other, new_b) == []


@pytest.mark.parametrize("zone", ["reef", None])
def test_change_of_destination_or_ending_revokes_everyone_but_locking_keeps_voice(
    client, party, provider, zone,
):
    host, guest, path = party
    a = connect(client, path, host)
    b = connect(client, path, guest)
    assert configure(client, path, host, locked=True).status_code == 200
    assert not provider and peers(client, path, host, a[1])
    assert configure(client, path, host, zone).status_code == 200
    assert set(provider) == {a, b}
    assert request(client, path, guest).status_code == 409
    if zone:
        assert connect(client, path, host, zone)[0] != a[0]


def test_provider_outage_cannot_prevent_local_kick(client, party, monkeypatch, event_caplog):
    host, guest, path = party
    _, a = connect(client, path, guest)

    def timeout(*args, **kwargs):
        raise httpx.TimeoutException("Cannot reach provider")

    monkeypatch.setattr(httpx, "post", timeout)
    assert client.delete(path + "/members/" + user_of(guest), headers=host).status_code == 200
    assert pulse(client, path, guest, voice_id=a).status_code == 404
    assert "games.party.voice.removal_failed count=1" in event_caplog.messages
    for secret in (a, user_of(guest), settings().livekit_api_secret):
        assert secret not in event_caplog.text
