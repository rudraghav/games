import os
import time
from uuid import uuid4

import jwt
from annotated_types import Le
from fastapi.testclient import TestClient

from app.rooms.schemas import CreateRoom
from app.settings import settings

# The most seats a room accepts (20). Each game's manifest may allow fewer;
# room-level tests seat min(max_players, ROOM_SEATS).
ROOM_SEATS = next(m.le for m in CreateRoom.model_fields["capacity"].metadata if isinstance(m, Le))


def most_seats(max_players: int) -> int:
    return min(max_players, ROOM_SEATS)


def require_isolated():
    if os.environ.get("GAMES_ISOLATED_TEST") != "1":
        raise RuntimeError("Use scripts/isolated_backend.py for database tests.")


def player(client: TestClient):
    token = client.post("/v1/dev/session").json()["token"]
    return {"Authorization": f"Bearer {token}"}


def linked_player(client: TestClient):
    """A signed-in, Google-linked (not anonymous) session. Dev sessions are guests."""
    token = jwt.encode(
        {"sub": str(uuid4()), "aud": "games-dev", "iss": "games-local",
         "exp": int(time.time()) + 3600, "is_anonymous": False},
        settings().app_secret, algorithm="HS256",
    )
    return {"Authorization": f"Bearer {token}"}


def user_of(headers) -> str:
    """The player id inside a test session's token."""
    token = headers["Authorization"].removeprefix("Bearer ")
    return jwt.decode(token, options={"verify_signature": False})["sub"]


def create(client, headers, game="uno", capacity=2):
    response = client.post(
        "/v1/rooms",
        headers=headers,
        json={
            "name": "Host",
            "game_id": game,
            "capacity": capacity,
            "room_name": "Verification table",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def seated_room(client, game="uno", capacity=2):
    headers = [player(client) for _ in range(capacity)]
    room = create(client, headers[0], game, capacity)
    for i, header in enumerate(headers[1:], 1):
        response = client.post(
            "/v1/rooms/join", headers=header, json={"invite": room["code"], "name": f"Player {i}"}
        )
        assert response.status_code == 200
    for header in headers:
        assert (
            client.put(
                f"/v1/rooms/{room['id']}/ready", headers=header, json={"ready": True}
            ).status_code
            == 200
        )
    response = client.post(f"/v1/rooms/{room['id']}/start", headers=headers[0])
    assert response.status_code == 200, response.text
    return response.json(), headers


def begin(client, room, header):
    path = f"/v1/rooms/{room['id']}"
    assert client.put(path + "/ready", headers=header, json={"ready": True}).status_code == 200
    response = client.post(path + "/start", headers=header)
    assert response.status_code == 200, response.text
    return response.json()


def drive(client, room, header):
    return client.post(
        f"/v1/rooms/{room['id']}/bots/drive",
        headers=header,
        json={"match_id": room["match_id"], "expected_version": room["match_version"]},
    )


def unpaced(monkeypatch):
    """Drive bots without waiting; pacing has its own focused tests."""
    monkeypatch.setattr("app.rooms.service.BOT_DELAY_SECONDS", 0)
    monkeypatch.setattr("app.rooms.bots.BOT_REVIEW_DELAY_SECONDS", {})
    monkeypatch.setattr("app.rooms.bots.BOT_CATCH_GRACE_SECONDS", 0)
    monkeypatch.setattr("app.rooms.bots.TRICK_PACE", {})
    monkeypatch.setattr("app.rooms.bots.QUIZ_ANSWER_SECONDS", (0.0, 0.0))
    monkeypatch.setattr("app.rooms.bots.QUIZ_REVEAL_SECONDS", 0)
    monkeypatch.setattr("app.rooms.bots.TWO_TRUTHS_WRITE_SECONDS", (0.0, 0.0))
    monkeypatch.setattr("app.rooms.bots.TWO_TRUTHS_VOTE_SECONDS", (0.0, 0.0))


def move(client, room, header, action):
    return client.post(
        f"/v1/rooms/{room['id']}/actions",
        headers=header,
        json={
            "match_id": room["match_id"],
            "expected_version": room["match_version"],
            "action_id": str(uuid4()),
            "action": action,
        },
    )


def draw_spread(client):
    """A solo tarot room with its three cards picked."""
    room, (header,) = seated_room(client, "tarot", 1)
    for index in range(3):
        response = move(client, room, header, {"type": "pick", "choice": str(index)})
        assert response.status_code == 200
        room = response.json()
    return room, header
