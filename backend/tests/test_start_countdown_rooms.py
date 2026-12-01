"""Ready by default and the host's shared 3-2-1 start countdown."""

import pytest
from fastapi.testclient import TestClient
from room_helpers import player, require_isolated
from sqlalchemy import update

from app.db import sessions
from app.main import app
from app.models import Room


@pytest.fixture
def client():
    require_isolated()
    with TestClient(app) as client:
        yield client


def two_seat_room(client, seats=3):
    host = player(client)
    created = client.post(
        "/v1/rooms", headers=host,
        json={"name": "Countdown host", "game_id": "four-in-a-row" if seats == 2 else "uno", "capacity": seats},
    )
    assert created.status_code == 201, created.text
    return created.json(), host


def join(client, room, name="Countdown friend"):
    guest = player(client)
    joined = client.post("/v1/rooms/join", headers=guest, json={"name": name, "invite": room["code"]})
    assert joined.status_code == 200, joined.text
    return joined.json(), guest


def test_creating_and_joining_a_seat_mean_ready(client):
    room, host = two_seat_room(client)
    assert all(member["ready"] for member in room["members"])
    joined, _ = join(client, room)
    assert [member["ready"] for member in joined["members"]] == [True, True]
    # So the host can start straight away: no "I'm ready" round first.
    started = client.post(f"/v1/rooms/{room['id']}/start", headers=host)
    assert started.status_code == 200, started.text
    assert started.json()["status"] == "playing"


def test_the_host_runs_a_shared_countdown_everyone_sees(client):
    room, host = two_seat_room(client)
    _, guest = join(client, room)
    path = f"/v1/rooms/{room['id']}"
    # Only the host starts it, and only when the match could start.
    assert client.post(path + "/countdown", headers=guest, json={}).status_code == 403
    counting = client.post(path + "/countdown", headers=host, json={})
    assert counting.status_code == 200, counting.text
    assert 2.5 < counting.json()["starts_in"] <= 3
    seen = client.get(path, headers=guest).json()
    assert 0 < seen["starts_in"] <= 3
    # The start itself is the normal start, and clears the countdown.
    started = client.post(path + "/start", headers=host).json()
    assert started["status"] == "playing" and "starts_in" not in started


def test_the_countdown_stops_or_restarts_when_the_table_changes(client):
    room, host = two_seat_room(client)
    _, guest = join(client, room)
    path = f"/v1/rooms/{room['id']}"
    assert client.post(path + "/countdown", headers=host, json={}).status_code == 200
    # The host cancels.
    stopped = client.post(path + "/countdown", headers=host, json={"cancel": True}).json()
    assert "starts_in" not in stopped
    # A player stepping back stops it.
    assert client.post(path + "/countdown", headers=host, json={}).status_code == 200
    back = client.put(path + "/ready", headers=guest, json={"ready": False}).json()
    assert "starts_in" not in back
    # Not everyone ready: no countdown at all.
    refused = client.post(path + "/countdown", headers=host, json={})
    assert refused.status_code == 409
    client.put(path + "/ready", headers=guest, json={"ready": True})
    # Someone sitting down mid-count restarts it, so they catch it.
    assert client.post(path + "/countdown", headers=host, json={}).status_code == 200
    with sessions()() as session, session.begin():
        session.execute(update(Room).where(Room.id == room["id"]).values(starting_at=Room.starting_at - 2))
    assert client.get(path, headers=host).json()["starts_in"] < 1.5
    joined, _ = join(client, room, "Late friend")
    assert joined["starts_in"] > 2.5


def test_a_lapsed_countdown_disappears(client):
    room, host = two_seat_room(client)
    join(client, room)
    path = f"/v1/rooms/{room['id']}"
    assert client.post(path + "/countdown", headers=host, json={}).status_code == 200
    # The host's page went away and never started: a few seconds later the lobby is back.
    with sessions()() as session, session.begin():
        session.execute(update(Room).where(Room.id == room["id"]).values(starting_at=Room.starting_at - 10))
    assert "starts_in" not in client.get(path, headers=host).json()


def test_a_rematch_starts_when_everyone_votes_to_play_again(client):
    room, host = two_seat_room(client)
    _, guest = join(client, room)
    path = f"/v1/rooms/{room['id']}"
    assert client.post(path + "/start", headers=host).status_code == 200
    # The match ends (as a winning move would); starting reset everyone's ready.
    with sessions()() as session, session.begin():
        session.execute(update(Room).where(Room.id == room["id"]).values(status="finished"))
    after = client.get(path, headers=host).json()
    assert after["status"] == "finished" and not any(m["ready"] for m in after["members"])
    # One vote is not enough.
    voted = client.put(path + "/ready", headers=guest, json={"ready": True}).json()
    assert "starts_in" not in voted
    # The last vote starts everyone's countdown, with no extra press from the host.
    last = client.put(path + "/ready", headers=host, json={"ready": True}).json()
    assert 2.5 < last["starts_in"] <= 3
    # Taking a vote back stops it.
    back = client.put(path + "/ready", headers=guest, json={"ready": False}).json()
    assert "starts_in" not in back
    again = client.put(path + "/ready", headers=guest, json={"ready": True}).json()
    assert again["starts_in"] > 2.5
    # At zero the host's page starts the rematch as usual.
    started = client.post(path + "/start", headers=host).json()
    assert started["status"] == "playing" and "starts_in" not in started
