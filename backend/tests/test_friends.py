"""Friends, asking them to a party, and the alert that reaches a closed browser."""

import base64
import json
import logging
import time
from threading import Event

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from room_helpers import linked_player, player, user_of
from sqlalchemy import select
from test_private_party import client as client
from test_private_party import configure, join
from test_private_party import database as database
from test_private_party import house as house

from app.friends import push
from app.models import Friendship, PushDevice
from app.rooms import service as room_service
from app.settings import settings

SITE = "https://games.example"
REAL_POST = httpx.post


def b64(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode()


def unb64(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


class Browser:
    """A browser's half of a push subscription, able to read what is sent to it."""

    def __init__(self, name="one", host="fcm.googleapis.com"):
        self.key = ec.generate_private_key(ec.SECP256R1())
        self.auth = bytes(range(16))
        self.endpoint = f"https://{host}/fcm/send/{name}-0123456789"

    @property
    def point(self) -> bytes:
        return self.key.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)

    def body(self, **changes):
        return {"endpoint": self.endpoint, "p256dh": b64(self.point), "auth": b64(self.auth),
                **changes}

    def read(self, message: bytes) -> dict:
        salt, size, theirs = message[:16], message[20], message[21:86]
        assert size == 65 and message[16:20] == (4096).to_bytes(4, "big")
        shared = self.key.exchange(
            ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), theirs),
        )
        key = push._derive(32, self.auth, b"WebPush: info\0" + self.point + theirs, shared)
        content = push._derive(16, salt, b"Content-Encoding: aes128gcm\0", key)
        nonce = push._derive(12, salt, b"Content-Encoding: nonce\0", key)
        text = AESGCM(content).decrypt(nonce, message[86:], None)
        assert text[-1:] == b"\x02"
        return json.loads(text[:-1])


@pytest.fixture
def pushes(monkeypatch):
    """Alerts switched on, and every outgoing request caught instead of sent."""
    config, sent = settings(), []
    monkeypatch.setattr(config, "push_private_key", b64((7).to_bytes(32, "big")))
    monkeypatch.setattr(config, "push_contact", SITE)

    def post(url, **request):
        sent.append((url, request))
        return httpx.Response(410 if "gone" in url else 201)

    monkeypatch.setattr(push.httpx, "post", post)
    return sent


def befriend(client, a, b):
    assert client.post("/v1/friends", headers=a, json={"user_id": user_of(b)}).status_code == 200
    answer = client.post("/v1/friends", headers=b, json={"user_id": user_of(a)})
    assert answer.status_code == 200, answer.text
    return answer.json()


def ids(people):
    return [person["id"] for person in people]


@pytest.fixture
def pals(client, house):
    """A host and a guest who met at a party and became friends. The guest then went home."""
    host, room, path = house
    configure(client, path, host)
    friend = player(client)
    assert join(client, friend, room["code"], "Maya").status_code == 200
    befriend(client, host, friend)
    assert client.post(path + "/leave", headers=friend).status_code == 200
    return host, friend, path


def test_the_message_matches_the_published_example():
    """RFC 8291, section 5."""
    message = push.encrypt(
        b"When I grow up, I want to be a watermelon",
        "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
        "BTBZMqHH6r4Tts7J_aSIgg",
        ec.derive_private_key(
            int.from_bytes(unb64("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"), "big"),
            ec.SECP256R1(),
        ),
        unb64("DGv6ra1nlYgDCS1FRnbzlw"),
    )
    assert b64(message) == (
        "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vC"
        "YLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXL"
        "WyouBWLVWGNWQexSgSxsj_Qulcy4a-fN"
    )


@pytest.mark.parametrize(("endpoint", "known"), [
    ("https://fcm.googleapis.com/fcm/send/abc", True),
    ("https://web.push.apple.com/abc", True),
    ("https://updates.push.services.mozilla.com/wpush/v2/abc", True),
    ("https://wns2-by3p.notify.windows.com/w/?token=abc", True),
    ("https://fcm.googleapis.com.attacker.example/abc", False),
    ("https://user@fcm.googleapis.com/abc", False),
    ("https://fcm.googleapis.com:8443/abc", False),
    ("https://notify.windows.com/abc", False),
    ("https://127.0.0.1/abc", False),
    ("http://fcm.googleapis.com/abc", False),
    ("https://[bad/abc", False),
])
def test_only_the_browsers_own_push_services_are_called(endpoint, known):
    assert push.known_service(endpoint) is known


def test_friends_need_a_yes_from_both(client, house):
    host, room, path = house
    configure(client, path, host)
    guest = player(client)
    join(client, guest, room["code"], "Maya")
    asked = client.post("/v1/friends", headers=host, json={"user_id": user_of(guest)}).json()
    assert asked["friends"] == [] and asked["asked"] == [user_of(guest)]
    # Asking twice changes nothing.
    assert client.post(
        "/v1/friends", headers=host, json={"user_id": user_of(guest)},
    ).json() == asked
    waiting = client.get("/v1/friends", headers=guest).json()
    assert waiting["friends"] == [] and ids(waiting["requests"]) == [user_of(host)]
    yes = client.post("/v1/friends", headers=guest, json={"user_id": user_of(host)}).json()
    assert ids(yes["friends"]) == [user_of(host)] and yes["requests"] == []
    assert ids(client.get("/v1/friends", headers=host).json()["friends"]) == [user_of(guest)]
    # A friend is a name and a picture: never a place, a room or a last-seen time.
    assert set(yes["friends"][0]) == {"id", "name", "avatar", "frame", "photo"}
    # Either can end it, and the other list changes too.
    gone = client.delete(f"/v1/friends/{user_of(host)}", headers=guest).json()
    assert gone["friends"] == []
    assert client.get("/v1/friends", headers=host).json()["friends"] == []


def test_you_can_only_ask_someone_you_are_with(client, house):
    host, room, _ = house
    stranger, guest = linked_player(client), player(client)
    client.put("/v1/profile", headers=stranger, json={"name": "Stranger", "avatar": 0})
    ask = {"user_id": user_of(stranger)}
    assert client.post("/v1/friends", headers=host, json=ask).status_code == 409
    assert client.post("/v1/friends", headers=host, json={"user_id": user_of(host)}).status_code == 422
    assert client.get("/v1/friends", headers=stranger).json()["requests"] == []
    # Someone who already left can no longer be asked, but can still be answered.
    join(client, guest, room["code"], "Maya")
    client.post("/v1/friends", headers=guest, json={"user_id": user_of(host)})
    client.post(f"/v1/rooms/{room['id']}/leave", headers=guest)
    yes = client.post("/v1/friends", headers=host, json={"user_id": user_of(guest)})
    assert ids(yes.json()["friends"]) == [user_of(guest)]


def test_a_block_ends_a_friendship_and_stops_a_new_one(client, pals, database):
    host, friend, _ = pals
    client.post("/v1/lounge/blocks", headers=friend, json={"user_id": user_of(host)})
    assert client.get("/v1/friends", headers=host).json()["friends"] == []
    with database() as session:
        assert session.scalars(select(Friendship)).all() == []
    refused = client.post("/v1/friends", headers=host, json={"user_id": user_of(friend)})
    # The same words as for anyone else, so a block is not revealed.
    assert refused.status_code == 409 and refused.json()["detail"] == (
        "You can’t add this person right now."
    )


def test_asking_friends_over_and_changing_your_mind(client, pals):
    host, friend, path = pals
    body = {"user_ids": [user_of(friend)]}
    assert client.get(path + "/party/friends", headers=host).json() == {"asked": []}
    assert client.post(path + "/party/friends", headers=host, json=body).json() == {
        "asked": [user_of(friend)],
    }
    ticket = client.get("/v1/me", headers=friend).json()["invitations"]
    assert len(ticket) == 1
    back = client.post(path + "/party/friends", headers=host, json={**body, "cancel": True})
    assert back.json() == {"asked": []}
    assert client.get("/v1/me", headers=friend).json()["invitations"] == []
    client.post(path + "/party/friends", headers=host, json=body)
    room_id = path.rsplit("/", 1)[1]
    assert client.post(f"/v1/invitations/{room_id}/accept", headers=friend).status_code == 200
    # Already here: nothing to ask.
    assert client.post(path + "/party/friends", headers=host, json=body).json() == {"asked": []}


def test_only_friends_and_only_through_an_open_door(client, pals):
    host, friend, path = pals
    stranger = player(client)
    client.put("/v1/profile", headers=stranger, json={"name": "Stranger", "avatar": 0})
    refused = client.post(
        path + "/party/friends", headers=host,
        json={"user_ids": [user_of(friend), user_of(stranger)]},
    )
    # One stranger refuses the whole list: nobody is half invited.
    assert refused.status_code == 409
    assert client.get("/v1/me", headers=friend).json()["invitations"] == []
    outsider = client.post(
        path + "/party/friends", headers=stranger, json={"user_ids": [user_of(host)]},
    )
    assert outsider.status_code == 404
    configure(client, path, host, locked=True)
    assert client.post(
        path + "/party/friends", headers=host, json={"user_ids": [user_of(friend)]},
    ).status_code == 409


def test_alerts_stay_off_until_the_owner_sets_a_key(client, house):
    host, _, _ = house
    assert client.get("/v1/friends", headers=host).json()["alerts"] == {"key": None, "devices": 0}
    assert client.put("/v1/alerts", headers=host, json=Browser().body()).status_code == 409


def test_an_alert_reaches_only_the_invited_friends_browser(client, pals, pushes):
    host, friend, path = pals
    browser, other = Browser(), Browser("two")
    on = client.put("/v1/alerts", headers=friend, json=browser.body())
    assert on.status_code == 200 and on.json()["alerts"]["devices"] == 1
    client.put("/v1/alerts", headers=host, json=other.body())
    client.post(path + "/party/friends", headers=host, json={"user_ids": [user_of(friend)]})
    assert [url for url, _ in pushes] == [browser.endpoint]
    request = pushes[0][1]
    assert browser.read(request["content"]) == {
        "title": "Host invited you to a house party",
        "body": "Moonlit garden. Tap to see your invitation.",
    }
    # No room code, invite link or address goes with it, even encrypted.
    assert request["follow_redirects"] is False and request["headers"]["TTL"] == "3600"
    scheme, token, key = request["headers"]["Authorization"].replace(",", "").split(" ")
    assert scheme == "vapid" and key == "k=" + on.json()["alerts"]["key"]
    claims = jwt.decode(
        token.removeprefix("t="), push._signer(settings().push_private_key).public_key(),
        algorithms=["ES256"], audience="https://fcm.googleapis.com",
    )
    assert claims["sub"] == SITE
    # Cancelling and asking again straight away does not buzz them twice.
    ask = {"user_ids": [user_of(friend)]}
    client.post(path + "/party/friends", headers=host, json={**ask, "cancel": True})
    client.post(path + "/party/friends", headers=host, json=ask)
    assert len(pushes) == 1


def test_a_refused_invitation_alerts_nobody(client, pals, pushes, monkeypatch):
    host, friend, path = pals
    client.put("/v1/alerts", headers=friend, json=Browser().body())
    monkeypatch.setattr(room_service, "MAX_PENDING_INVITES", 0)
    refused = client.post(
        path + "/party/friends", headers=host, json={"user_ids": [user_of(friend)]},
    )
    assert refused.status_code == 409 and pushes == []


def test_a_browser_that_unsubscribed_is_forgotten(client, pals, pushes, database):
    host, friend, path = pals
    client.put("/v1/alerts", headers=friend, json=Browser("gone").body())
    client.put("/v1/alerts", headers=friend, json=Browser("here").body())
    client.post(path + "/party/friends", headers=host, json={"user_ids": [user_of(friend)]})
    assert len(pushes) == 2
    with database() as session:
        kept = session.scalars(select(PushDevice.endpoint)).all()
    assert kept == [Browser("here").endpoint]


def test_a_broken_address_never_fails_the_invitation(client, pals, pushes, database, monkeypatch):
    host, friend, path = pals
    client.put("/v1/alerts", headers=friend, json=Browser().body())
    with database() as session:
        session.scalars(select(PushDevice)).one().endpoint = "https://fcm.googleapis.com/a\tb"
        session.commit()
    # The real client refuses this address before anything leaves this computer.
    monkeypatch.setattr(push.httpx, "post", REAL_POST)
    asked = client.post(
        path + "/party/friends", headers=host, json={"user_ids": [user_of(friend)]},
    )
    assert asked.status_code == 200, asked.text


def test_a_slow_push_service_does_not_hold_up_the_invitation(pushes, monkeypatch):
    waiting = Event()

    def stuck(url, **request):
        if "slow" in url:
            waiting.wait(20)
        return httpx.Response(410 if "gone" in url else 201)

    monkeypatch.setattr(push.httpx, "post", stuck)
    monkeypatch.setattr(push, "PATIENCE", 0.3)
    began = time.monotonic()
    with push.alerts() as (pending, gone):
        for name in ["gone", *(f"slow{n}" for n in range(30))]:
            body = Browser(name).body()
            pending.append(push.Alert(body["endpoint"], body["p256dh"], body["auth"], "Hi", "There"))
    took = time.monotonic() - began
    waiting.set()
    assert took < 5
    # What did answer in time still counts.
    assert gone == [Browser("gone").endpoint]


def test_an_alert_address_never_reaches_the_log():
    # The HTTP client writes every address it calls to the log at INFO, and the host may ask for INFO.
    assert logging.getLogger("httpx").level >= logging.WARNING


def test_a_shared_browser_alerts_only_the_last_person_to_ask(client, pals, pushes, database):
    host, friend, _ = pals
    browser = Browser()
    client.put("/v1/alerts", headers=host, json=browser.body())
    client.put("/v1/alerts", headers=friend, json=browser.body())
    with database() as session:
        assert session.scalars(select(PushDevice.user_id)).all() == [user_of(friend)]
    # The first person can't switch off a browser that is no longer theirs.
    client.post("/v1/alerts/off", headers=host, json={"endpoint": browser.endpoint})
    assert client.get("/v1/friends", headers=friend).json()["alerts"]["devices"] == 1
    off = client.post("/v1/alerts/off", headers=friend, json={"endpoint": browser.endpoint})
    assert off.json()["alerts"]["devices"] == 0


def test_a_sixth_browser_replaces_the_oldest(client, pals, pushes, database):
    host, _, _ = pals
    for number in range(6):
        client.put("/v1/alerts", headers=host, json=Browser(str(number)).body())
    with database() as session:
        kept = session.scalars(select(PushDevice.endpoint).order_by(PushDevice.endpoint)).all()
    assert kept == [Browser(str(number)).endpoint for number in range(1, 6)]


def test_bad_subscriptions_are_refused(client, house, pushes):
    host, _, _ = house
    browser = Browser()
    for body in (
        browser.body(endpoint="https://127.0.0.1/fcm/send/0123456789"),
        browser.body(endpoint="https://fcm.googleapis.com/fcm/send/a\tb"),
        browser.body(endpoint="https://fcm.googleapis.com/fcm/send/a b"),
        browser.body(endpoint="https://fcm.googleapis.com/fcm/send/\u00e9"),
        browser.body(p256dh="A" * 87),
        browser.body(auth="!" * 22),
        browser.body(p256dh="B"),
        browser.body(extra="x"),
    ):
        assert client.put("/v1/alerts", headers=host, json=body).status_code == 422, body
