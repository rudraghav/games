"""The host removes a member at any time, optionally banning them from the room.

Mid-match removal across game families: a bot takes the seat in Four in a Row
(board, played to the end), UNO (shedding) and 29 (trick, hidden hands); Two
truths and a lie (party) ends as abandoned. A banned person is refused by every
door: the code, the invite link, /r/<code> (lookup then join) and an invitation.
"""

import json
import logging
import secrets
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from room_helpers import player, require_isolated, user_of
from sqlalchemy import select

from app.bots import choose_action
from app.core.contracts import GameView
from app.db import sessions
from app.main import app
from app.models import LoungeBan, Match, Member, Receipt, RoomInvite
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
    monkeypatch.setattr("app.rooms.bots.TWO_TRUTHS_WRITE_SECONDS", (0.0, 0.0))
    monkeypatch.setattr("app.rooms.bots.TWO_TRUTHS_VOTE_SECONDS", (0.0, 0.0))
    monkeypatch.setattr(RoomService, "_rate", lambda *args, **kwargs: None)


def table(client, game, seats, bots=0, guests=1):
    """A started match: (room, host headers, [guest headers])."""
    host = player(client)
    created = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "game_id": game, "capacity": seats, "bots": bots,
        "room_name": "Removal check",
    })
    assert created.status_code == 201, created.text
    room = created.json()
    people = [player(client) for _ in range(guests)]
    for i, headers in enumerate(people):
        joined = client.post("/v1/rooms/join", headers=headers,
                             json={"invite": room["code"], "name": f"Guest {i}"})
        assert joined.status_code == 200, joined.text
    path = f"/v1/rooms/{room['id']}"
    for headers in [host, *people]:
        assert client.put(path + "/ready", headers=headers, json={"ready": True}).status_code == 200
    started = client.post(path + "/start", headers=host)
    assert started.status_code == 200, started.text
    return started.json(), host, people


def remove(client, host, room, target, ban=False):
    suffix = "?ban=true" if ban else ""
    return client.delete(f"/v1/rooms/{room['id']}/members/{target}{suffix}", headers=host)


def drive(client, room, headers):
    return client.post(f"/v1/rooms/{room['id']}/bots/drive", headers=headers,
                       json={"match_id": room["match_id"], "expected_version": room["match_version"]})


def act(client, room, headers, action):
    return client.post(f"/v1/rooms/{room['id']}/actions", headers=headers, json={
        "match_id": room["match_id"], "expected_version": room["match_version"],
        "action_id": str(uuid4()), "action": action,
    })


def saved(match_id):
    with sessions()() as db:
        return db.get(Match, match_id)


def join(client, headers, invite):
    return client.post("/v1/rooms/join", headers=headers, json={"invite": invite, "name": "Back again"})


def test_lobby_removal_without_a_ban_lets_them_back(client):
    host = player(client)
    room = client.post("/v1/rooms", headers=host, json={"name": "Host", "game_id": "uno", "capacity": 3}).json()
    guest = player(client)
    assert join(client, guest, room["code"]).status_code == 200
    removed = remove(client, host, room, user_of(guest))
    assert removed.status_code == 200 and len(removed.json()["members"]) == 1
    assert client.get(f"/v1/rooms/{room['id']}", headers=guest).status_code == 404
    assert join(client, guest, room["code"]).status_code == 200
    # Only the host removes; nobody removes themselves.
    assert remove(client, guest, room, user_of(host)).status_code == 403
    refused = remove(client, host, room, user_of(host))
    assert refused.status_code == 409 and "Leave the room" in refused.json()["detail"]


def test_a_banned_person_is_refused_by_every_door(client, caplog):
    caplog.set_level(logging.INFO, logger="uvicorn.error")
    host = player(client)
    room = client.post("/v1/rooms", headers=host, json={"name": "Host", "game_id": "uno", "capacity": 4}).json()
    token = room["invite_token"]
    rude = player(client)
    client.put("/v1/profile", headers=rude, json={"name": "Rude", "avatar": 0})
    username = "rude_" + secrets.token_hex(4)
    assert client.put("/v1/profile/username", headers=rude, json={"username": username}).status_code == 200
    assert join(client, rude, room["code"]).status_code == 200
    rude_id = user_of(rude)
    banned = remove(client, host, room, rude_id, ban=True)
    assert banned.status_code == 200 and rude_id not in {m["id"] for m in banned.json()["members"]}
    for invite in (room["code"], f"{room['code'][:3]} {room['code'][3:]}", token):
        refused = join(client, rude, invite)
        assert refused.status_code == 403 and refused.json()["detail"] == "You can't join this room."
    # /r/<code>: the lookup answers only members, then the join above refuses.
    assert client.get(f"/v1/rooms/lookup/{room['code']}", headers=rude).status_code == 404
    # A new code does not lift it: the ban follows the room, not its code.
    rotated = client.post(f"/v1/rooms/{room['id']}/invite", headers=host).json()
    assert join(client, rude, rotated["code"]).status_code == 403
    # Invitations to them are refused, and a pending one was withdrawn.
    refused = client.post(f"/v1/rooms/{room['id']}/invites", headers=host, json={"username": username})
    assert refused.status_code == 409 and refused.json()["detail"] == "That player can't join this room."
    with sessions()() as db, db.begin():
        db.add(RoomInvite(room_id=room["id"], user_id=rude_id, invited_by=user_of(host)))
    assert client.post(f"/v1/invitations/{room['id']}/accept", headers=rude).status_code == 403
    friend = player(client)
    friend_username = "friend_" + secrets.token_hex(4)
    client.put("/v1/profile", headers=friend, json={"name": "Friend", "avatar": 0})
    client.put("/v1/profile/username", headers=friend, json={"username": friend_username})
    client.post(f"/v1/rooms/{room['id']}/invites", headers=host, json={"username": friend_username})
    assert remove(client, host, room, user_of(friend), ban=True).status_code == 200
    with sessions()() as db:
        assert db.get(RoomInvite, (room["id"], user_of(friend))) is None
        bans = db.scalars(select(LoungeBan).where(LoungeBan.scope_id == room["id"])).all()
        assert {(b.scope, b.user_id, b.expires_at) for b in bans} == {
            ("room", rude_id, None), ("room", user_of(friend), None)}
    # Banning again changes nothing; other people still join.
    assert remove(client, host, room, rude_id, ban=True).status_code == 200
    assert join(client, player(client), rotated["code"]).status_code == 200
    unknown = "3f2e1d0c-9b8a-4765-a432-10fedcba9876"
    assert remove(client, host, room, unknown, ban=True).status_code == 404
    lines = [r.getMessage() for r in caplog.records if r.getMessage().startswith("games.room.removed")]
    assert "games.room.removed during_match=False seat=none banned=True" in lines
    assert not any("Rude" in line or rude_id in line for line in lines)


def test_host_lists_and_lifts_room_bans(client, caplog):
    caplog.set_level(logging.INFO, logger="uvicorn.error")
    room, host, (rude, other) = table(client, "uno", 3, guests=2)
    client.put("/v1/profile", headers=rude, json={"name": "Rude", "avatar": 2})
    rude_id = user_of(rude)
    bans = f"/v1/rooms/{room['id']}/bans"
    assert client.get(bans, headers=host).json() == {"bans": []}
    # Mid-match: a bot takes the seat and the ban keeps them out.
    assert remove(client, host, room, rude_id, ban=True).status_code == 200
    listed = client.get(bans, headers=host)
    assert listed.status_code == 200
    ((ban,),) = [listed.json()["bans"]]
    assert (ban["user_id"], ban["name"], ban["avatar"]) == (rude_id, "Rude", 2)
    assert join(client, rude, room["code"]).status_code == 403
    # Host only: a member is refused, and a non-member cannot even see the room.
    assert client.get(bans, headers=other).status_code == 403
    assert client.delete(f"{bans}/{rude_id}", headers=other).status_code == 403
    assert client.get(bans, headers=rude).status_code == 404
    lifted = client.delete(f"{bans}/{rude_id}", headers=host)
    assert lifted.status_code == 200 and lifted.json() == {"bans": []}
    # Lifting again changes nothing; they may join with the code again.
    assert client.delete(f"{bans}/{rude_id}", headers=host).json() == {"bans": []}
    assert join(client, rude, room["code"]).status_code == 200
    assert "games.room.unbanned" in [r.getMessage() for r in caplog.records]


def finish(client, room, host):
    """Play the host's moves with the bot policy and drive bots until the match ends."""
    memory = None
    for _ in range(200):
        if room["status"] == "finished":
            return room
        if room["bot_pending"]:
            response = drive(client, room, host)
        else:
            decision = choose_action(GameView.model_validate(room["game"]), room["owner_id"], memory)
            memory = decision.memory
            response = act(client, room, host, decision.action.model_dump())
        assert response.status_code == 200, response.text
        room = response.json()
    raise AssertionError("the match did not finish")


def test_four_in_a_row_bot_takes_the_seat_and_finishes(client):
    room, host, (guest,) = table(client, "four-in-a-row", 2)
    guest_id = user_of(guest)
    version = room["match_version"]
    removed = remove(client, host, room, guest_id, ban=True)
    assert removed.status_code == 200, removed.text
    room = removed.json()
    match = saved(room["match_id"])
    (bot_id,) = [p for p in match.participants if p != room["owner_id"]]
    assert bot_id.startswith("bot:") and guest_id not in json.dumps(match.state)
    assert room["status"] == "playing" and room["match_version"] == version + 1 and not room["paused"]
    bot = next(m for m in room["members"] if m["id"] == bot_id)
    assert bot["is_bot"] and bot["seated"] and bot["name"].startswith("Bot ")
    assert {p["id"] for p in room["game"]["players"]} == {room["owner_id"], bot_id}
    assert client.get(f"/v1/rooms/{room['id']}", headers=guest).status_code == 404
    assert join(client, guest, room["code"]).status_code == 403
    room = finish(client, room, host)
    result = saved(room["match_id"]).result
    assert result and not result.get("abandoned") and guest_id not in json.dumps(result)


def test_uno_bot_takes_the_seat_mid_match(client):
    room, host, (guest, other) = table(client, "uno", 3, guests=2)
    guest_id = user_of(guest)
    before = saved(room["match_id"])
    hand = before.state["hands"][guest_id]
    room = remove(client, host, room, guest_id).json()
    after = saved(room["match_id"])
    (bot_id,) = set(after.participants) - set(before.participants)
    # The bot holds exactly the removed player's cards, in the same seat.
    assert after.state["hands"][bot_id] == hand
    assert after.participants.index(bot_id) == before.participants.index(guest_id)
    # The host's and the other guest's views show their own hand only.
    for headers in (host, other):
        view = client.get(f"/v1/rooms/{room['id']}", headers=headers).json()
        assert view["game"] and json.dumps(hand) not in json.dumps(view)
        assert not view["paused"]
    # The game goes on: whoever is due moves, bots included.
    for _ in range(6):
        room = client.get(f"/v1/rooms/{room['id']}", headers=host).json()
        if room["bot_pending"]:
            assert drive(client, room, host).status_code == 200
            continue
        current = room["game"]["current_player"]
        mover = host if current == room["owner_id"] else other
        view = client.get(f"/v1/rooms/{room['id']}", headers=mover).json()
        decision = choose_action(GameView.model_validate(view["game"]), current, None)
        assert act(client, view, mover, decision.action.model_dump()).status_code == 200
    with sessions()() as db:
        moved = db.get(Match, room["match_id"])
        assert moved.version > after.version and guest_id not in json.dumps(moved.state)


def test_twenty_nine_bot_takes_a_hidden_hand(client):
    room, host, (guest,) = table(client, "twenty-nine", 4, bots=2)
    guest_id = user_of(guest)
    before = saved(room["match_id"])
    removed = remove(client, host, room, guest_id)
    assert removed.status_code == 200, removed.text
    room = removed.json()
    after = saved(room["match_id"])
    (bot_id,) = set(after.participants) - set(before.participants)
    assert after.participants.index(bot_id) == before.participants.index(guest_id)
    assert guest_id not in json.dumps(after.state)
    # The host still sees only their own hand.
    hand = room["game"]["hand"]
    assert len(hand) == len(before.state["hands"][room["owner_id"]])
    stand_in = client.get(f"/v1/rooms/{room['id']}", headers=host).json()
    assert json.dumps(after.state["hands"][bot_id]) not in json.dumps(stand_in)
    # Play on until the new bot has made a move from its seat.
    memory = None
    for _ in range(40):
        with sessions()() as db:
            if db.scalar(select(Receipt).where(Receipt.match_id == room["match_id"],
                                               Receipt.actor_id == bot_id)):
                break
        if room["bot_pending"]:
            response = drive(client, room, host)
        else:
            decision = choose_action(GameView.model_validate(room["game"]), room["owner_id"], memory)
            memory = decision.memory
            response = act(client, room, host, decision.action.model_dump())
        assert response.status_code == 200, response.text
        room = response.json()
    else:
        raise AssertionError("the bot in the removed seat never moved")


def test_two_truths_ends_as_abandoned(client, caplog):
    caplog.set_level(logging.INFO, logger="uvicorn.error")
    room, host, (guest,) = table(client, "two-truths", 3, bots=1)
    match_id = room["match_id"]
    removed = remove(client, host, room, user_of(guest))
    assert removed.status_code == 200, removed.text
    room = removed.json()
    assert room["status"] == "lobby" and room["match_id"] is None and room["game"] is None
    assert saved(match_id).result == {"abandoned": True, "winners": [], "scores": {}}
    bots = [m for m in room["members"] if m["is_bot"]]
    assert bots and all(m["ready"] for m in bots)
    assert not next(m for m in room["members"] if m["id"] == room["owner_id"])["ready"]
    # Abandoned matches stay out of history, exactly as an abandoned table does.
    assert match_id not in {m["id"] for m in client.get("/v1/me", headers=host).json()["history"]}
    lines = [r.getMessage() for r in caplog.records if r.getMessage().startswith("games.room.removed")]
    assert lines == ["games.room.removed during_match=True seat=end banned=False"]


def test_bots_and_watchers_mid_match(client):
    room, host, (guest,) = table(client, "uno", 2, bots=0)
    watcher = player(client)
    assert join(client, watcher, room["code"]).status_code == 200
    version = saved(room["match_id"]).version
    removed = remove(client, host, room, user_of(watcher))
    assert removed.status_code == 200
    # A watcher holds no seat: the match is untouched.
    assert saved(room["match_id"]).version == version
    assert removed.json()["status"] == "playing"
    bots_room, bots_host, _ = table(client, "uno", 3, bots=1)
    bot = next(m for m in bots_room["members"] if m["is_bot"])
    assert remove(client, bots_host, bots_room, bot["id"]).status_code == 409
    assert remove(client, bots_host, bots_room, bot["id"], ban=True).status_code == 422
    with sessions()() as db:
        assert db.get(Member, (bots_room["id"], bot["id"])).active
