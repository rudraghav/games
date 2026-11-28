"""Rooms up to 20 seats: the room-wide ceiling, each game's own limit and big bot tables.

A room may hold up to 20 seats (19 bots beside the host), and every game stays
bounded by its own manifest. Simultaneous bot choices lock in together in one
drive so a 16- or 20-seat table does not wait on its bots one by one.
"""

from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from room_helpers import ROOM_SEATS, player, require_isolated
from test_bots_rooms import begin, drive, move, unpaced

from app.core.contracts import GameView
from app.db import sessions
from app.games.registry import ENGINES
from app.main import app
from app.models import Match, Receipt
from app.rooms.bots import BOT_NAMES, joins_batch
from app.rooms.schemas import ROOM_BOTS, ROOM_MEMBERS
from app.rooms.service import RoomService

# The games this change opened past ten seats, and how far.
RAISED = {"housie": 20, "quiz-night": 20, "most-likely": 16, "hot-seat": 16,
          "spill-or-chill": 16, "truth-or-dare": 16, "would-you-rather": 16, "two-truths": 12}


@pytest.fixture
def client():
    require_isolated()
    with TestClient(app) as value:
        yield value


def create(client, game, capacity, bots=0, headers=None, **extra):
    return client.post(
        "/v1/rooms",
        headers=headers or player(client),
        json={"name": "Host", "room_name": "Large table", "game_id": game,
              "capacity": capacity, "bots": bots, **extra},
    )


def test_the_room_ceiling_is_twenty_seats_and_nineteen_bots():
    assert (ROOM_SEATS, ROOM_BOTS) == (20, 19) and ROOM_MEMBERS > ROOM_SEATS
    # One distinct default name for every bot a full room can seat.
    assert len(BOT_NAMES) == ROOM_BOTS == len({name.casefold() for name in BOT_NAMES})


@pytest.mark.parametrize(("game", "seats"), sorted(RAISED.items()))
def test_each_raised_game_takes_its_new_maximum(game, seats):
    assert ENGINES[game].manifest.max_players == seats


def test_no_other_game_goes_past_ten_seats():
    for game, engine in ENGINES.items():
        if game not in RAISED:
            assert engine.manifest.max_players <= 10, game


@pytest.mark.parametrize(("game", "seats"), sorted(RAISED.items()))
def test_a_room_fills_each_raised_game_with_bots_and_starts(client, game, seats):
    response = create(client, game, seats, bots=seats - 1)
    assert response.status_code == 201, response.text
    room = response.json()
    members = room["members"]
    assert len(members) == seats and sum(m["is_bot"] for m in members) == seats - 1
    # Every bot gets its own plain name; none needs a " 2" suffix.
    names = [m["name"] for m in members if m["is_bot"]]
    assert len(set(names)) == len(names) and not any(name[-1].isdigit() for name in names)
    host = next(m for m in members if not m["is_bot"])
    assert host["id"] == room["owner_id"]


def test_one_more_than_a_game_or_the_room_allows_is_refused(client):
    assert create(client, "quiz-night", 21).status_code == 422
    assert create(client, "quiz-night", 20, bots=20).status_code == 422
    seats = [{"level": "hard"}] * 20
    assert create(client, "quiz-night", 20, bot_seats=seats).status_code == 422
    # Within the room ceiling but past the game's own manifest.
    assert create(client, "most-likely", 17).status_code == 422
    assert create(client, "truth-or-dare", 17).status_code == 422
    assert create(client, "uno", 11).status_code == 422
    assert create(client, "housie", 20).status_code == 201


def test_settings_and_add_bots_follow_the_same_limits(client):
    headers = player(client)
    room = create(client, "uno", 4, headers=headers).json()
    path = f"/v1/rooms/{room['id']}"
    settings = lambda game, capacity: client.put(  # noqa: E731
        path + "/settings", headers=headers, json={"game_id": game, "capacity": capacity})
    assert settings("quiz-night", 21).status_code == 422
    assert settings("most-likely", 17).status_code == 422
    assert settings("most-likely", 16).status_code == 200
    changed = settings("quiz-night", 20)
    assert changed.status_code == 200 and changed.json()["capacity"] == 20
    assert client.post(path + "/bots", headers=headers, json={"count": 20}).status_code == 422
    added = client.post(path + "/bots", headers=headers, json={"count": 19})
    assert added.status_code == 200, added.text
    assert sum(m["is_bot"] for m in added.json()["members"]) == 19
    # Every seat is taken: one more bot has nowhere to sit.
    assert client.post(path + "/bots", headers=headers, json={"count": 1}).status_code == 422


def test_quick_play_takes_nineteen_bots_where_the_game_allows_it(client):
    def play(game, count):
        return client.post(f"/v1/games/{game}/play", headers=player(client),
                           json={"request_id": str(uuid4()), "bot_count": count})

    full = play("quiz-night", 19)
    assert full.status_code == 200, full.text
    assert full.json()["capacity"] == 20 and len(full.json()["game"]["players"]) == 20
    assert play("quiz-night", 20).status_code == 422
    assert play("most-likely", 15).status_code == 200
    assert play("most-likely", 16).status_code == 422


def test_bot_votes_lock_in_together_but_turns_stay_one_at_a_time(client, monkeypatch):
    unpaced(monkeypatch)
    room, header = _own(client, "most-likely", 16)
    room = begin(client, room, header)
    version = room["match_version"]
    voted = drive(client, room, header).json()
    # All fifteen bots voted in one drive, each as its own saved move.
    assert voted["match_version"] == version + 15
    assert len(voted["game"]["detail"]["submitted"]) == 15
    assert voted["game"]["phase"] == "vote" and not voted["bot_pending"]
    with sessions()() as db:
        receipts = db.query(Receipt).filter(Receipt.match_id == room["match_id"]).count()
    assert receipts == 15
    # A turn-based game still moves one bot per drive.
    room, header = _own(client, "truth-or-dare", 16)
    room = begin(client, room, header)
    version, before = room["match_version"], room
    while not before["bot_pending"]:
        option = before["game"]["actions"][0]
        before = move(client, before, header, option["action"]).json()
        version = before["match_version"]
    after = drive(client, before, header).json()
    assert after["match_version"] == version + 1


def _own(client, game, seats):
    headers = player(client)
    response = create(client, game, seats, bots=seats - 1, headers=headers)
    assert response.status_code == 201, response.text
    return response.json(), headers


def test_quiz_bots_join_a_batch_only_when_their_answer_is_due_together(monkeypatch):
    from app.rooms import bots as pacing

    engine = ENGINES["quiz-night"]
    players = ["person"] + [f"bot:{i:032x}" for i in range(19)]
    state = engine.setup(players, {}, seed=5)

    class Seat:
        def __init__(self, user_id):
            self.user_id = user_id

    bots = [Seat(p) for p in players[1:]]
    # Real thinking times, spread over 3-9 s. The earliest bot answers in its
    # own drive; the next joins that drive only if it is due within the base delay.
    due = sorted(bots, key=lambda b: pacing.quiz_answer_after(
        b.user_id, engine.project_view(state, b.user_id)))
    times = [pacing.quiz_answer_after(b.user_id, engine.project_view(state, b.user_id))
             for b in due]
    state = engine.apply_action(state, due[0].user_id, _answer(engine, state, due[0].user_id))
    assert joins_batch(engine, state, bots, base=0.8) is (times[1] - times[0] <= 0.8)
    assert times[-1] - times[0] > 0.8  # never all due together
    # With no thinking time every unanswered bot is due at once.
    monkeypatch.setattr("app.rooms.bots.QUIZ_ANSWER_SECONDS", (0.0, 0.0))
    assert joins_batch(engine, state, bots, base=0.8) is True
    # Once every bot answered, the next bot move is a reveal: never batched.
    for bot in due[1:]:
        state = engine.apply_action(state, bot.user_id, _answer(engine, state, bot.user_id))
    assert state["phase"] == "question"
    assert joins_batch(engine, state, bots, base=0.8) is False


def _answer(engine, state, player):
    view = engine.project_view(state, player)
    return next(o.action for o in view.actions if o.action.type == "answer")


@pytest.mark.parametrize("game", ["most-likely", "hot-seat", "spill-or-chill", "truth-or-dare",
                                  "housie", "would-you-rather", "two-truths"])
def test_one_person_and_bots_finish_each_raised_game_at_its_new_size(client, monkeypatch, game):
    from app.bots import choose_action, observe_view

    unpaced(monkeypatch)
    monkeypatch.setattr(RoomService, "_rate", lambda *args, **kwargs: None)
    seats = RAISED[game]
    room, header = _own(client, game, seats)
    room = begin(client, room, header)
    memory = {"seed": 7}
    drives = 0
    for _ in range(4000):
        if room["status"] == "finished":
            break
        view = GameView.model_validate(room["game"])
        memory = observe_view(view, room["owner_id"], memory)
        if room["bot_pending"]:
            response = drive(client, room, header)
            drives += 1
        else:
            assert view.actions, (game, view.phase)
            decision = choose_action(view, room["owner_id"], memory)
            memory = decision.memory
            response = move(client, room, header, decision.action.model_dump())
        assert response.status_code == 200, (game, response.text)
        room = response.json()
    assert room["status"] == "finished", (game, room["game"]["phase"])
    assert len(room["game"]["players"]) == seats
    with sessions()() as db:
        saved = db.get(Match, room["match_id"])
        moves = db.query(Receipt).filter(Receipt.match_id == room["match_id"]).count()
    assert saved.result["winners"] and moves >= drives
    if game in {"most-likely", "hot-seat", "would-you-rather", "two-truths"}:
        # Votes and predictions were batched: far fewer drives than bot moves.
        assert drives * 3 < moves
