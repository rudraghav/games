"""Would you rather and Two truths and a lie through the real HTTP rooms.

People and bots play whole matches; every response, the shared screen and the
durable history are checked for statements, lies, picks and votes that the
viewer may not see yet.
"""

import itertools
import json

import pytest
from fastapi.testclient import TestClient
from room_helpers import player, require_isolated
from sqlalchemy import select
from test_bots_rooms import begin, drive, move, unpaced

from app.bots import choose_action
from app.core.contracts import GameView
from app.db import sessions
from app.main import app
from app.models import Match, Receipt

TWO_TRUTHS_LABELS = {"Worked on their statements", "Is ready", "Voted", "Revealed the lie",
                     "Moved to the next player"}
PARTY_LABELS = {"Locked a choice", "Started the next prompt"}


@pytest.fixture
def client():
    require_isolated()
    with TestClient(app) as client:
        yield client


@pytest.fixture(autouse=True)
def fixed_matches(monkeypatch):
    values = itertools.count(20261129)
    monkeypatch.setattr("secrets.randbits", lambda bits: next(values))


def open_room(client, game, seats, bots=0):
    host = player(client)
    response = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "room_name": "Icebreakers", "game_id": game, "capacity": seats, "bots": bots})
    assert response.status_code == 201, response.text
    return response.json(), host


def saved(room):
    with sessions()() as db:
        return db.get(Match, room["match_id"])


def history(room):
    with sessions()() as db:
        receipts = db.scalars(select(Receipt).where(Receipt.match_id == room["match_id"])).all()
        return [r.response for r in sorted(receipts, key=lambda r: r.response["committedVersion"])]


def screen(client, room, header):
    response = client.get(f"/v1/rooms/{room['id']}/screen", headers=header)
    assert response.status_code == 200, response.text
    return response.json()


def unrevealed(state, viewer):
    """Statements the viewer must not see yet: others' drafts before their round."""
    started = state["round"] if state["phase"] != "writing" else -1
    hidden = []
    for i, person in enumerate(state["order"]):
        if person != viewer and i > started:
            hidden += [text for text in state["drafts"][person]["statements"] if text]
    return hidden


def check_two_truths(client, room, header, viewer):
    match = saved(room)
    state = match.state
    text = json.dumps(room["game"])
    for statement in unrevealed(state, viewer):
        assert statement not in text, statement
    shown = json.dumps(screen(client, room, header)["game"])
    for statement in unrevealed(state, None):
        assert statement not in shown, statement
    for receipt in history(room):
        encoded = json.dumps(receipt)
        assert all(s not in encoded for p in state["order"] for s in state["drafts"][p]["statements"] if s)
    assert {event["label"] for event in room["activity"]} <= TWO_TRUTHS_LABELS
    detail = room["game"]["detail"]
    if state["phase"] == "voting":
        assert detail["reveal"] is None or detail["reveal"]["number"] == state["round"]
        assert detail["my_vote"] == state["votes"].get(viewer)
        assert '"lie"' not in json.dumps(detail["round"])


@pytest.mark.parametrize("game_id", ["would-you-rather", "two-truths"])
def test_one_person_plays_a_whole_match_against_bots(client, monkeypatch, game_id):
    unpaced(monkeypatch)
    room, host = open_room(client, game_id, 3, bots=2)
    room = begin(client, room, host)
    human = room["owner_id"]
    memory = {"seed": 1}
    human_moves = bot_moves = 0
    for _ in range(600):
        if room["status"] == "finished":
            break
        assert '"deck"' not in json.dumps(room) and '"seed"' not in json.dumps(room)
        if game_id == "two-truths":
            check_two_truths(client, room, host, human)
        else:
            detail = room["game"]["detail"]
            state = saved(room).state
            if room["game"]["phase"] == "pick":
                assert detail["result"] is None
                assert detail["own_choice"] == state["decisions"].get(human)
            assert {event["label"] for event in room["activity"]} <= PARTY_LABELS
        if room["bot_pending"]:
            response = drive(client, room, host)
            bot_moves += 1
        else:
            assert room["game"]["actions"], (game_id, room["game"]["phase"])
            decision = choose_action(GameView.model_validate(room["game"]), human, memory)
            memory = decision.memory
            response = move(client, room, host, decision.action.model_dump())
            human_moves += 1
        assert response.status_code == 200, response.text
        room = response.json()
    match = saved(room)
    assert room["status"] == "finished" and room["game"]["phase"] == "finished"
    assert human_moves and bot_moves and room["game"]["winners"] == match.state["winners"]
    assert match.result == {"winners": match.state["winners"], "scores": match.state["scores"]}
    entry = next(item for item in client.get("/v1/me", headers=host).json()["history"]
                 if item["id"] == room["match_id"])
    assert entry["game_id"] == game_id
    assert len(match.bot_memory) == 2
    if game_id == "two-truths":
        # Every seat had its round; the final reveal stays on the results table.
        assert len(match.state["reveals"]) == 3
        assert room["game"]["detail"]["reveal"] == match.state["reveals"][-1]


def test_two_people_play_two_truths_and_nothing_leaks_before_its_round(client, monkeypatch):
    unpaced(monkeypatch)
    room, host = open_room(client, "two-truths", 3, bots=1)
    guest = player(client)
    joined = client.post("/v1/rooms/join", headers=guest, json={"invite": room["code"], "name": "Guest"})
    assert joined.status_code == 200, joined.text
    path = f"/v1/rooms/{room['id']}"
    assert client.put(path + "/ready", headers=guest, json={"ready": True}).status_code == 200
    room = begin(client, room, host)
    people = {}
    for header in (host, guest):
        people[client.get("/v1/me", headers=header).json()["profile"]["id"]] = header
    host_id, guest_id = list(people)
    texts = {host_id: ["I have climbed Kalsubai twice", "I can cook a full thali", "I once met a tiger"],
             guest_id: ["I play the veena", "I grew up in Shillong", "I have never seen snow"]}

    def act(person, action):
        current = client.get(path, headers=people[person]).json()
        response = move(client, current, people[person], action)
        return response

    # A link, a control character or a repeat is refused with a message that copies nothing.
    refused = act(host_id, {"type": "write", "slot": 0, "choice": "my site www.example.com"})
    assert refused.status_code == 422 and "example" not in refused.text
    assert act(host_id, {"type": "write", "slot": 0, "choice": "two\nlines"}).status_code == 422
    for person, lines in texts.items():
        for slot, line in enumerate(lines):
            assert act(person, {"type": "write", "slot": slot, "choice": line}).status_code == 200
        assert act(person, {"type": "write", "slot": 2, "choice": lines[0].upper()}).status_code == 422
        assert act(person, {"type": "mark_lie", "slot": 2}).status_code == 200
    # Not locked yet: each sees only their own draft.
    for person, header in people.items():
        view = client.get(path, headers=header).json()
        other = guest_id if person == host_id else host_id
        assert view["game"]["detail"]["own"]["statements"] == texts[person]
        assert all(line not in json.dumps(view) for line in texts[other])
        assert all(line not in json.dumps(screen(client, room, header)) for lines in texts.values()
                   for line in lines)
    for person in people:
        assert act(person, {"type": "lock"}).status_code == 200
    # Let the bot write and lock in.
    view = client.get(path, headers=host).json()
    for _ in range(20):
        if view["game"]["phase"] != "writing":
            break
        if view["bot_pending"]:
            view = drive(client, view, host).json()
    assert view["game"]["phase"] == "voting"
    # Round 1 is the host's: the statements are on the table, in their shuffled order.
    for header in [*people.values()]:
        shown = client.get(path, headers=header).json()["game"]["detail"]["round"]["statements"]
        assert sorted(shown) == sorted(texts[host_id])
        assert all(line not in json.dumps(client.get(path, headers=header).json())
                   for line in texts[guest_id] if header is host)
    big = screen(client, room, host)["game"]["detail"]
    assert sorted(big["round"]["statements"]) == sorted(texts[host_id]) and big["reveal"] is None
    lie = texts[host_id][2]
    position = big["round"]["statements"].index(lie)
    guess = (position + 1) % 3
    assert act(guest_id, {"type": "vote", "choice": str(guess)}).status_code == 200
    assert act(guest_id, {"type": "vote", "choice": str(position)}).status_code == 422
    assert act(host_id, {"type": "vote", "choice": "0"}).status_code == 422
    # The guest has voted; the host reveals early instead of waiting for the bot.
    assert act(host_id, {"type": "reveal"}).status_code == 200
    after = client.get(path, headers=guest).json()
    reveal = after["game"]["detail"]["reveal"]
    assert reveal["lie"] == position and reveal["votes"][guest_id] == guess
    assert reveal["fooled"] == [guest_id] and reveal["points"][host_id] == 1
    assert screen(client, room, host)["game"]["detail"]["reveal"] == reveal
    labels = [r["public_move"]["label"] for r in history(after) if "public_move" in r]
    assert set(labels) <= TWO_TRUTHS_LABELS and "Revealed the lie" in labels
    encoded = json.dumps(history(after))
    assert all(line not in encoded for lines in texts.values() for line in lines)
    # The guest's own view carries their own draft (`own`), by design. Until round 2
    # nobody else's does: neither the host's view nor the big screen holds a guest line.
    assert after["game"]["detail"]["own"]["statements"] == texts[guest_id]
    for other in (client.get(path, headers=host).json(), screen(client, room, host)):
        assert all(line not in json.dumps(other) for line in texts[guest_id])
