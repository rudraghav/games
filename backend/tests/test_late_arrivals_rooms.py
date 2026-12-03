"""Late arrivals (house-party C9): someone who joins while a match runs can save the next
seat, and sits down when the match ends if a seat is free."""

from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from room_helpers import player, require_isolated, user_of
from sqlalchemy import update

from app.bots import choose_action
from app.core.contracts import GameView
from app.db import sessions
from app.main import app
from app.models import Member
from app.rooms.service import RoomService


@pytest.fixture
def client():
    require_isolated()
    with TestClient(app) as client:
        yield client


@pytest.fixture(autouse=True)
def unpaced(monkeypatch):
    """Drive bots without waiting, and without spending the shared write limits."""
    monkeypatch.setattr("app.rooms.service.BOT_DELAY_SECONDS", 0)
    monkeypatch.setattr("app.rooms.bots.BOT_REVIEW_DELAY_SECONDS", {})
    monkeypatch.setattr("app.rooms.bots.BOT_CATCH_GRACE_SECONDS", 0)
    monkeypatch.setattr("app.rooms.bots.TRICK_PACE", {})
    monkeypatch.setattr(RoomService, "_rate", lambda *args, **kwargs: None)


def started(client, capacity=3, bots=1, guests=0):
    """A match under way: (room, host headers, guest headers)."""
    host = player(client)
    created = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "game_id": "uno", "capacity": capacity, "bots": bots, "room_name": "Late table",
    })
    assert created.status_code == 201, created.text
    room = created.json()
    people = [player(client) for _ in range(guests)]
    for i, headers in enumerate(people):
        assert client.post("/v1/rooms/join", headers=headers,
                           json={"invite": room["code"], "name": f"Guest {i}"}).status_code == 200
    begun = client.post(f"/v1/rooms/{room['id']}/start", headers=host)
    assert begun.status_code == 200, begun.text
    return begun.json(), host, people


def arrive(client, room, name="Late"):
    late = player(client)
    joined = client.post("/v1/rooms/join", headers=late, json={"invite": room["code"], "name": name})
    assert joined.status_code == 200, joined.text
    return late


def me(view, headers):
    return next(m for m in view["members"] if m["id"] == user_of(headers))


def save(client, room, headers, ready=True):
    return client.put(f"/v1/rooms/{room['id']}/ready", headers=headers, json={"ready": ready})


def finish(client, room, host):
    """Play the host with the bot policy and drive the bot until the match ends."""
    path = f"/v1/rooms/{room['id']}"
    memory = None
    for _ in range(1500):
        if room["status"] == "finished":
            return room
        if room["bot_pending"]:
            response = client.post(path + "/bots/drive", headers=host, json={
                "match_id": room["match_id"], "expected_version": room["match_version"]})
        else:
            decision = choose_action(GameView.model_validate(room["game"]), room["owner_id"], memory)
            memory = decision.memory
            response = client.post(path + "/actions", headers=host, json={
                "match_id": room["match_id"], "expected_version": room["match_version"],
                "action_id": str(uuid4()), "action": decision.action.model_dump()})
        assert response.status_code == 200, response.text
        room = response.json()
    raise AssertionError("the match did not finish")


def test_a_late_arrival_saves_the_next_seat_and_sits_down_when_the_match_ends(client):
    room, host, _ = started(client)
    late = arrive(client, room)
    waiting = client.get(f"/v1/rooms/{room['id']}", headers=late).json()
    assert waiting["status"] == "playing" and not me(waiting, late)["seated"]
    assert not me(waiting, late)["ready"] and waiting["game"] is None
    # Saving the seat is ready while unseated; it seats nobody mid-match, and can be undone.
    saved = save(client, room, late)
    assert saved.status_code == 200, saved.text
    assert me(saved.json(), late)["ready"] and not me(saved.json(), late)["seated"]
    assert saved.json()["revision"] > waiting["revision"]
    assert not me(save(client, room, late, False).json(), late)["ready"]
    assert me(save(client, room, late).json(), late)["ready"]
    # A seated player still cannot change ready mid-match.
    refused = save(client, room, host)
    assert refused.status_code == 409 and refused.json()["detail"] == "Wait until the current match finishes."
    # The match ends: the saved seat is taken, and it counts as a vote to play again.
    after = finish(client, client.get(f"/v1/rooms/{room['id']}", headers=host).json(), host)
    late_view = client.get(f"/v1/rooms/{room['id']}", headers=late).json()
    assert after["status"] == "finished"
    assert me(late_view, late)["seated"] and me(late_view, late)["ready"]
    assert sum(m["seated"] for m in late_view["members"]) == 3


def test_saved_seats_go_in_join_order_while_seats_are_free_and_only_to_people_still_here(client):
    room, host, _ = started(client, capacity=3, bots=1)
    first, second = arrive(client, room, "First"), arrive(client, room, "Second")
    away = arrive(client, room, "Away")
    for headers in (away, second, first):
        assert save(client, room, headers).status_code == 200
    # "Away" closed the page long ago; "Second" and "First" are here.
    with sessions()() as db, db.begin():
        db.execute(update(Member).where(Member.room_id == room["id"], Member.user_id == user_of(away))
                   .values(seen_at=0))
    # Abandoning to the lobby seats saved people too (then everyone is unready in the lobby).
    abandoned = client.post(f"/v1/rooms/{room['id']}/abandon", headers=host)
    assert abandoned.status_code == 200, abandoned.text
    lobby = client.get(f"/v1/rooms/{room['id']}", headers=host).json()
    seated = {m["name"] for m in lobby["members"] if m["seated"]}
    # One free seat: the first to join of those still here takes it.
    assert lobby["status"] == "lobby" and "First" in seated and "Second" not in seated
    assert "Away" not in seated
