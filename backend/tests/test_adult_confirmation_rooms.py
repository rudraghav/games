"""An adult (18+) edition is held back on the server until each member confirms.

Truth or Dare's naughty edition over the real HTTP rooms: the host's choice is
their confirmation, a joiner receives a redacted table and an explicit flag
until they confirm, and an unconfirmed member cannot act on a prompt.
"""

import re

import pytest
from fastapi.testclient import TestClient
from room_helpers import player, require_isolated
from test_bots_rooms import begin, move

from app.db import sessions
from app.games.truth_or_dare.prompts import NAUGHTY_DARES, NAUGHTY_FATES, NAUGHTY_TRUTHS
from app.main import app
from app.models import Member
from app.rooms.adult_content import HELD_BACK, REFUSED

ADULT_TEXT = [*NAUGHTY_TRUTHS, *NAUGHTY_DARES]
FATE_WORDS = re.compile(r"\b(fuck|kill)\b", re.IGNORECASE)


@pytest.fixture
def client():
    require_isolated()
    with TestClient(app) as client:
        yield client


def confirmed_at(room_id, user_id):
    with sessions()() as db:
        return db.get(Member, (room_id, user_id)).adult_confirmed_at


def me(client, header):
    return client.get("/v1/me", headers=header).json()["profile"]["id"]


def no_adult_text(response):
    """Nothing of the adult deck or its fates anywhere in a response."""
    body = response.text
    assert not [text for text in ADULT_TEXT if text in body]
    assert not FATE_WORDS.search(body)


def adult_room(client, settings=None):
    host = player(client)
    created = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "room_name": "After dark", "game_id": "truth-or-dare", "capacity": 2,
        "settings": {"adults_only": True, **(settings or {})},
    })
    assert created.status_code == 201, created.text
    return created, host


def test_choosing_the_adult_edition_confirms_the_host_only(client):
    created, host = adult_room(client)
    room = created.json()
    assert "adult_confirmation_required" not in room
    assert confirmed_at(room["id"], me(client, host)) is not None
    # A friendly room records nothing and never asks.
    friendly = client.post("/v1/rooms", headers=(other := player(client)), json={
        "name": "Host", "game_id": "truth-or-dare", "capacity": 2})
    assert friendly.status_code == 201
    assert confirmed_at(friendly.json()["id"], me(client, other)) is None
    assert "adult_confirmation_required" not in friendly.json()
    # Confirming in a room that does not ask stores nothing.
    asked = client.post(f"/v1/rooms/{friendly.json()['id']}/adult-confirmation", headers=other)
    assert asked.status_code == 200 and "adult_confirmation_required" not in asked.json()
    assert confirmed_at(friendly.json()["id"], me(client, other)) is None


def test_a_joiner_sees_no_adult_text_and_cannot_act_until_they_confirm(client):
    created, host = adult_room(client)
    room = created.json()
    path = f"/v1/rooms/{room['id']}"
    guest = player(client)
    joined = client.post("/v1/rooms/join", headers=guest, json={"invite": room["code"], "name": "Guest"})
    assert joined.status_code == 200
    assert joined.json()["adult_confirmation_required"] is True
    guest_id = me(client, guest)
    # Readiness works while unconfirmed; the host's view is never redacted.
    assert client.put(path + "/ready", headers=guest, json={"ready": True}).status_code == 200
    room = begin(client, room, host)
    assert "adult_confirmation_required" not in room
    host_id = room["game"]["current_player"]
    assert room["game"]["detail"]["fates"] == NAUGHTY_FATES

    def guest_view():
        response = client.get(path, headers=guest)
        assert response.status_code == 200
        no_adult_text(response)
        view = response.json()
        assert view["adult_confirmation_required"] is True
        game = view["game"]
        assert game["detail"]["edition"] == "naughty" and game["detail"]["fates"] is None
        assert game["actions"] == [] and game["message"] == HELD_BACK
        return view

    guest_view()
    # A burning-building round: the candidates and fates stay with the host.
    drawn = move(client, room, host,{"type": "pick", "choice": "burning"})
    assert drawn.status_code == 200
    assert drawn.json()["game"]["detail"]["prompt"]["candidates"]
    held = guest_view()["game"]["detail"]["prompt"]
    assert held["player"] == host_id and held["kind"] == "burning"
    assert held["candidates"] is None and held["text"] is None
    chosen = move(client, drawn.json(), host, {"type": "assign", "choice": "012"})
    assert chosen.status_code == 200
    result = guest_view()["game"]["detail"]["last_result"]
    assert result["outcome"] == "assigned" and result["candidates"] is None
    moved = move(client, chosen.json(), host, {"type": "next"})
    assert moved.status_code == 200
    # Now the guest's own turn: refused until they confirm, and nothing changes.
    view = guest_view()
    assert view["game"]["current_player"] == guest_id
    refused = move(client, view, guest, {"type": "pick", "choice": "truth"})
    assert refused.status_code == 403 and refused.json()["detail"] == REFUSED
    assert guest_view()["match_version"] == view["match_version"]
    # Public history carries only fixed wording; the activity above never had adult text.
    assert [event["label"] for event in view["activity"]] == [
        "Chose burning building", "Chose three fates", "Moved to the next turn"]

    confirmed = client.post(path + "/adult-confirmation", headers=guest)
    assert confirmed.status_code == 200
    full = confirmed.json()
    assert "adult_confirmation_required" not in full
    assert full["game"]["detail"]["fates"] == NAUGHTY_FATES
    assert full["game"]["detail"]["last_result"]["candidates"]
    assert {action["action"]["choice"] for action in full["game"]["actions"]} >= {"truth", "dare"}
    first = confirmed_at(room["id"], guest_id)
    assert first is not None
    # Idempotent: a second confirmation keeps the first time and the same view.
    again = client.post(path + "/adult-confirmation", headers=guest)
    assert again.status_code == 200 and confirmed_at(room["id"], guest_id) == first
    assert again.json()["revision"] == full["revision"]
    picked = move(client, full, guest, {"type": "pick", "choice": "truth"})
    assert picked.status_code == 200
    assert picked.json()["game"]["detail"]["prompt"]["text"] in NAUGHTY_TRUTHS
    # Leaving still works for anyone; confirmation is not needed for it.
    late = player(client)
    assert client.post("/v1/rooms/join", headers=late,
                       json={"invite": room["code"], "name": "Late"}).status_code == 200
    watching = client.get(path, headers=late)
    assert watching.json()["adult_confirmation_required"] is True and watching.json()["game"] is None
    no_adult_text(watching)
    assert client.post(path + "/leave", headers=late).status_code == 200


def test_an_unconfirmed_player_who_leaves_mid_prompt_still_gets_no_adult_text(client):
    created, host = adult_room(client)
    room = created.json()
    path = f"/v1/rooms/{room['id']}"
    guest = player(client)
    assert client.post("/v1/rooms/join", headers=guest,
                       json={"invite": room["code"], "name": "Guest"}).status_code == 200
    assert client.put(path + "/ready", headers=guest, json={"ready": True}).status_code == 200
    room = begin(client, room, host)
    drawn = move(client, room, host, {"type": "pick", "choice": "dare"})
    assert drawn.json()["game"]["detail"]["prompt"]["text"] in NAUGHTY_DARES
    # Heartbeat and leave answer with a room view too; both stay redacted.
    beat = client.post(path + "/heartbeat", headers=guest)
    assert beat.status_code == 200 and beat.json()["adult_confirmation_required"] is True
    no_adult_text(beat)
    left = client.post(path + "/leave", headers=guest)
    assert left.status_code == 200, left.text
    no_adult_text(left)


def test_switching_a_room_to_the_adult_edition_confirms_the_host_and_asks_the_rest(client):
    host = player(client)
    room = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "game_id": "truth-or-dare", "capacity": 2}).json()
    guest = player(client)
    assert client.post("/v1/rooms/join", headers=guest,
                       json={"invite": room["code"], "name": "Guest"}).status_code == 200
    changed = client.put(f"/v1/rooms/{room['id']}/settings", headers=host, json={
        "game_id": "truth-or-dare", "capacity": 2, "settings": {"adults_only": True}})
    assert changed.status_code == 200
    assert "adult_confirmation_required" not in changed.json()
    assert confirmed_at(room["id"], me(client, host)) is not None
    assert client.get(f"/v1/rooms/{room['id']}", headers=guest).json()[
        "adult_confirmation_required"] is True
    # Back to the friendly edition: nobody is asked.
    client.put(f"/v1/rooms/{room['id']}/settings", headers=host, json={
        "game_id": "truth-or-dare", "capacity": 2, "settings": {"adults_only": False}})
    assert "adult_confirmation_required" not in client.get(
        f"/v1/rooms/{room['id']}", headers=guest).json()
