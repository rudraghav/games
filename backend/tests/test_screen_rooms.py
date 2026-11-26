"""`GET /v1/rooms/{id}/screen` over real HTTP rooms.

A member opens the shared screen in their own signed-in browser, so the
response must carry the public table only: none of that member's own hand,
ticket, dice or answers, no chat or invite token, and no controls. Outsiders
cannot read it, and the 18+ hold applies to the member who asked.
"""

import json

import pytest
from fastapi.testclient import TestClient
from room_helpers import player, require_isolated, seated_room
from test_adult_confirmation_rooms import adult_room, no_adult_text
from test_bots_rooms import begin, drive, move, unpaced

from app.games.registry import ENGINES
from app.main import app

MULTIPLAYER = sorted(g for g, e in ENGINES.items() if e.manifest.play_mode != "solo")
SOLO = sorted(g for g, e in ENGINES.items() if e.manifest.play_mode == "solo")
PRIVATE_ROOM_FIELDS = {"invite_token", "messages", "pending_invites", "bot_pending", "bot_due_at"}


@pytest.fixture
def client():
    require_isolated()
    with TestClient(app) as value:
        yield value


def screen(client, room, header):
    response = client.get(f"/v1/rooms/{room['id']}/screen", headers=header)
    assert response.status_code == 200, response.text
    body = response.json()
    assert not PRIVATE_ROOM_FIELDS & set(body)
    return body


def own_private_values(game):
    """What the requesting player's own seat holds that the table does not show."""
    values = [json.dumps(card["id"]) for card in game["hand"]]
    detail = game["detail"]
    if game["game_id"] == "housie":
        values += [json.dumps(row) for row in detail["ticket"]]
    if game["game_id"] == "liars-dice" and detail["dice"]:
        values.append(json.dumps(detail["dice"]))
    return values


def bot_room(client, game_id):
    engine = ENGINES[game_id]
    seats = max(2, engine.manifest.min_players)
    host = player(client)
    created = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "room_name": "Living room", "game_id": game_id,
        "capacity": seats, "bots": seats - 1})
    assert created.status_code == 201, created.text
    return created.json(), host


def test_outsiders_and_signed_out_visitors_cannot_read_a_screen(client):
    room, headers = seated_room(client)
    path = f"/v1/rooms/{room['id']}/screen"
    assert client.get(path).status_code == 401
    assert client.get(path, headers=player(client)).status_code == 404
    assert client.get("/v1/rooms/not-a-room/screen", headers=headers[0]).status_code == 404
    # A member who left can no longer read it.
    assert client.post(f"/v1/rooms/{room['id']}/leave", headers=headers[1]).status_code == 200
    assert client.get(path, headers=headers[1]).status_code == 404


def test_the_lobby_screen_shows_seats_and_the_code_but_no_invite_token_or_chat(client):
    host = player(client)
    created = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "room_name": "Quiz at Asha's", "game_id": "quiz-night", "capacity": 6})
    room = created.json()
    path = f"/v1/rooms/{room['id']}"
    assert client.post(path + "/chat", headers=host, json={"body": "bring snacks"}).status_code == 200
    body = screen(client, room, host)
    assert body["game"] is None and body["status"] == "lobby"
    assert body["code"] == room["code"] and body["name"] == "Quiz at Asha's"
    assert [m["name"] for m in body["members"]] == ["Host"]
    text = json.dumps(body)
    assert room["invite_token"] not in text and "bring snacks" not in text


def test_reading_the_screen_does_not_keep_a_player_connected(client):
    room, headers = seated_room(client)
    before = {m["id"]: m["last_seen"] for m in screen(client, room, headers[0])["members"]}
    after = {m["id"]: m["last_seen"] for m in screen(client, room, headers[0])["members"]}
    assert before == after


@pytest.mark.parametrize("game_id", MULTIPLAYER)
def test_every_game_screen_carries_none_of_the_requesting_players_own_seat(client, monkeypatch, game_id):
    unpaced(monkeypatch)
    room, host = bot_room(client, game_id)
    room = begin(client, room, host)
    # Let the bots move a few times so the table is mid-match.
    for _ in range(6):
        if not room.get("bot_pending"):
            break
        driven = drive(client, room, host)
        assert driven.status_code == 200, driven.text
        room = driven.json()
    own = client.get(f"/v1/rooms/{room['id']}", headers=host).json()
    body = screen(client, room, host)
    game = body["game"]
    assert game and game["game_id"] == game_id
    assert game["actions"] == [] and game["hand"] == []
    assert body["match_version"] == own["match_version"]
    text = json.dumps(game)
    assert '"deck"' not in text and '"seed"' not in text
    for value in own_private_values(own["game"]):
        assert value not in text, (game_id, value)
    if game_id == "housie":
        assert game["detail"]["ticket"] == [] and game["detail"]["marked"] == []
    if game_id == "liars-dice" and own["game"]["phase"] != "reveal":
        assert game["detail"]["dice"] == []


@pytest.mark.parametrize("game_id", SOLO)
def test_a_solo_room_screen_is_readable_and_private(client, game_id):
    host = player(client)
    created = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "room_name": "Solo", "game_id": game_id, "capacity": 1})
    assert created.status_code == 201, created.text
    room = begin(client, created.json(), host)
    body = screen(client, room, host)
    assert body["game"]["actions"] == [] and body["game"]["hand"] == []


def test_a_quiz_screen_follows_answers_without_showing_any_pick(client, monkeypatch):
    unpaced(monkeypatch)
    host, guest = player(client), player(client)
    created = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "room_name": "Quiz", "game_id": "quiz-night", "capacity": 3, "bots": 1})
    room = created.json()
    joined = client.post("/v1/rooms/join", headers=guest, json={"invite": room["code"], "name": "Guest"})
    assert joined.status_code == 200
    assert client.put(f"/v1/rooms/{room['id']}/ready", headers=guest, json={"ready": True}).status_code == 200
    room = begin(client, room, host)
    before = screen(client, room, guest)["game"]["detail"]
    assert before["answered"] == [] and before["my_answer"] is None
    answered = move(client, room, host, {"type": "answer", "choice": "2"})
    assert answered.status_code == 200, answered.text
    host_id = answered.json()["owner_id"]
    assert answered.json()["game"]["detail"]["my_answer"] == 2
    # The host's own screen and the guest's screen read the same: an answered tick, no pick.
    for header in (host, guest):
        detail = screen(client, room, header)["game"]["detail"]
        assert detail["answered"] == [host_id] and detail["my_answer"] is None
        assert detail["reveal"] is None and "picks" not in json.dumps(detail)
    # The bot and the guest answer; the reveal is public, so the screen shows it.
    room = answered.json()
    # One drive: the bot answers (a second could reveal and move on).
    driven = drive(client, room, host)
    assert driven.status_code == 200 and len(driven.json()["game"]["detail"]["answered"]) == 2
    guest_room = client.get(f"/v1/rooms/{room['id']}", headers=guest).json()
    last = move(client, guest_room, guest, {"type": "answer", "choice": "1"})
    assert last.status_code == 200, last.text
    reveal = screen(client, room, guest)["game"]["detail"]["reveal"]
    assert reveal and reveal["picks"][host_id] == 2


def test_the_screen_keeps_the_18_plus_hold_for_the_member_who_asks(client):
    created, host = adult_room(client)
    room = created.json()
    path = f"/v1/rooms/{room['id']}"
    guest = player(client)
    assert client.post("/v1/rooms/join", headers=guest,
                       json={"invite": room["code"], "name": "Guest"}).status_code == 200
    assert client.put(path + "/ready", headers=guest, json={"ready": True}).status_code == 200
    room = begin(client, room, host)
    drawn = move(client, room, host, {"type": "pick", "choice": "dare"})
    assert drawn.status_code == 200
    # The host chose the edition, so their screen shows the prompt.
    full = screen(client, room, host)
    assert "adult_confirmation_required" not in full
    assert full["game"]["detail"]["prompt"]["text"]
    # The guest has not confirmed: the same redaction as their room view.
    response = client.get(path + "/screen", headers=guest)
    assert response.status_code == 200
    no_adult_text(response)
    held = response.json()
    assert held["adult_confirmation_required"] is True
    assert held["game"]["detail"]["fates"] is None and held["game"]["detail"]["prompt"]["text"] is None
    assert client.post(path + "/adult-confirmation", headers=guest).status_code == 200
    assert "adult_confirmation_required" not in screen(client, room, guest)
