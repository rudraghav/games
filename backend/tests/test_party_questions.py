"""Walk your answer, waves for one person and the keepsake, through real HTTP routes.

A disposable SQLite party with a clock the test controls. Nothing here waits in real time.
"""

import random
import time
from itertools import combinations
from uuid import uuid4

import pytest
from room_helpers import create, linked_player, user_of
from test_private_party import client as client
from test_private_party import configure, join, pulse
from test_private_party import database as database

from app.models import LoungeBan, Match, Member
from app.rooms.party_questions import (
    ASK_SECONDS,
    END_SECONDS,
    QUESTIONS,
    RESULT_SECONDS,
    STEP,
    AnswerFloor,
    agreement,
)
from app.rooms.party_types import ROUND_QUESTIONS


@pytest.fixture
def clock(monkeypatch):
    class Clock:
        now = time.time()

        def forward(self, seconds):
            self.now += seconds

    it = Clock()
    monkeypatch.setattr(time, "time", lambda: it.now)
    return it


@pytest.fixture
def floor(client, clock):
    host, *guests = [linked_player(client) for _ in range(4)]
    room = create(client, host, capacity=4)
    path = "/v1/rooms/" + room["id"]
    assert configure(client, path, host).status_code == 200
    for index, guest in enumerate(guests):
        assert join(client, guest, room["code"], f"Guest {index}").status_code == 200
    for who in [host, *guests]:
        assert pulse(client, path, who).status_code == 200
    return path, host, *guests


def act(client, path, who, action, **fields):
    return client.post(
        path + "/party/question", headers=who, json={"zone": "garden", "action": action, **fields},
    )


def start(client, path, who):
    response = act(client, path, who, "start")
    assert response.status_code == 200, response.text
    return response.json()


def see(client, path, who, **fields):
    response = pulse(client, path, who, **fields)
    assert response.status_code == 200, response.text
    return response.json()["question"]


def answer(client, path, who, view, side):
    return see(client, path, who, answer={
        "round_id": view["round_id"], "index": view["index"], "side": side,
    })


def test_there_are_enough_plain_questions():
    assert len(QUESTIONS) >= 40
    assert len({q.text for q in QUESTIONS.values()}) == len(QUESTIONS)
    for question in QUESTIONS.values():
        assert question.left != question.right
        assert len(question.text) <= 40 and max(map(len, question[1:])) <= 26


def test_the_server_clock_runs_the_round_for_everyone(client, floor, clock):
    path, host, a, b, _ = floor
    assert see(client, path, a) is None
    began = start(client, path, host)
    assert began["phase"] == "ask" and began["index"] == 0 and began["can_run"]
    assert began["ends_in_ms"] == ASK_SECONDS * 1000
    seen = []
    for index in range(ROUND_QUESTIONS):
        for who in (host, a, b):
            view = answer(client, path, who, {**began, "index": index}, index % 2)
            assert view["index"] == index and view["phase"] == "ask"
            # Nobody learns how the room is leaning before time is up.
            assert view["sides"] == [] and view["side"] == index % 2
        seen.append(view["text"])
        clock.forward(ASK_SECONDS)
        for who in (host, b):
            pulse(client, path, who)
        result = see(client, path, a)
        assert result["phase"] == "result" and result["index"] == index
        assert result["ends_in_ms"] == RESULT_SECONDS * 1000
        assert set(result["sides"][index % 2]) == {user_of(x) for x in (host, a, b)}
        assert result["sides"][1 - index % 2] == []
        clock.forward(RESULT_SECONDS)
    assert len(set(seen)) == ROUND_QUESTIONS
    assert see(client, path, a)["phase"] == "end"
    for who in (host, a, b):
        pulse(client, path, who)
    clock.forward(END_SECONDS)
    assert see(client, path, a)["phase"] is None


def test_no_answer_counts_early_late_or_for_another_round(client, floor, clock):
    path, host, a, *_ = floor
    view = start(client, path, host)
    for wrong in (
        {"round_id": str(uuid4()), "index": 0, "side": 0},
        {"round_id": view["round_id"], "index": 1, "side": 0},
    ):
        assert see(client, path, a, answer=wrong)["side"] is None
    for bad in ({"side": 2}, {"index": ROUND_QUESTIONS}, {"index": -1}, {"text": "Mine"}):
        body = {"round_id": view["round_id"], "index": 0, "side": 0, **bad}
        assert pulse(client, path, a, answer=body).status_code == 422
    clock.forward(ASK_SECONDS)
    # Time is up. Walking across now changes nothing.
    late = answer(client, path, a, view, 1)
    assert late["phase"] == "result" and late["sides"] == [[], []]


def test_a_round_never_shows_what_comes_next(client, floor):
    path, host, a, *_ = floor
    start(client, path, host)
    body = pulse(client, path, a)
    assert sum(q.text in body.text for q in QUESTIONS.values()) == 1
    assert set(body.json()["question"]) == {
        "guests_may_start", "round_id", "phase", "index", "total", "text", "options",
        "ends_in_ms", "can_run", "side", "sides", "match",
    }


def test_only_the_host_starts_unless_the_host_says_otherwise(client, floor):
    path, host, a, b, _ = floor
    assert act(client, path, a, "start").status_code == 403
    assert act(client, path, a, "allow").status_code == 403
    assert act(client, path, host, "allow").json()["guests_may_start"]
    assert see(client, path, a)["guests_may_start"]
    mine = start(client, path, a)
    assert act(client, path, host, "start").status_code == 409
    ids = {"round_id": mine["round_id"]}
    # The guest who started it and the host can move it on. Nobody else can.
    assert act(client, path, b, "skip", index=0, **ids).status_code == 403
    assert act(client, path, b, "stop", **ids).status_code == 403
    assert act(client, path, a, "skip", index=0, **ids).json()["index"] == 1
    # A second tap on the same question does not skip two.
    assert act(client, path, host, "skip", index=0, **ids).status_code == 409
    assert see(client, path, b)["index"] == 1
    assert act(client, path, host, "stop", **ids).status_code == 200
    assert see(client, path, b)["phase"] is None
    assert act(client, path, host, "disallow").status_code == 200
    assert act(client, path, a, "start").status_code == 403
    outsider = linked_player(client)
    assert act(client, path, outsider, "start").status_code == 404


def test_skipping_the_last_question_ends_the_round(client, floor):
    path, host, *_ = floor
    view = start(client, path, host)
    for index in range(ROUND_QUESTIONS):
        view = act(
            client, path, host, "skip", round_id=view["round_id"], index=index,
        ).json()
    assert view["phase"] == "end"
    assert act(client, path, host, "skip", round_id=view["round_id"], index=5).status_code == 409


def play(client, path, clock, host, sides):
    view = start(client, path, host)
    for index in range(ROUND_QUESTIONS):
        for who, choices in sides:
            answer(client, path, who, {**view, "index": index}, choices[index])
        clock.forward(ASK_SECONDS)
        for who, _ in sides:
            pulse(client, path, who)
        clock.forward(RESULT_SECONDS)


def test_the_two_who_agreed_hear_about_each_other_and_nobody_else_does(client, floor, clock):
    path, host, a, b, c = floor
    play(client, path, clock, host, [
        (host, (0, 0, 0, 0, 0, 0)), (a, (0, 0, 0, 0, 0, 1)),
        (b, (1, 1, 1, 1, 1, 1)), (c, (1, 1, 1, 1, 0, 0)),
    ])
    told = {}
    for who in (host, a, b, c):
        body = pulse(client, path, who)
        told[user_of(who)] = body.json()["question"]["match"]
        assert body.json()["question"]["sides"] == []
        assert body.text.count('"agreed"') == 1
    assert told[user_of(host)] == {"user_id": user_of(a), "agreed": 5, "of": 6}
    assert told[user_of(a)] == {"user_id": user_of(host), "agreed": 5, "of": 6}
    assert told[user_of(b)] == {"user_id": user_of(c), "agreed": 4, "of": 6}
    assert told[user_of(c)] == {"user_id": user_of(b), "agreed": 4, "of": 6}


def test_stopping_early_still_tells_two_people_what_they_agreed_on(client, floor, clock):
    path, host, a, b, _ = floor
    view = start(client, path, host)
    ids = {"round_id": view["round_id"]}
    for index in range(2):
        for who, side in ((host, 1), (a, 1), (b, 0)):
            answer(client, path, who, {**view, "index": index}, side)
        clock.forward(STEP)
    # The third is still open, so it counts for nobody.
    for who in (host, a):
        answer(client, path, who, {**view, "index": 2}, 0)
    assert act(client, path, host, "stop", **ids).json()["phase"] == "end"
    assert see(client, path, a)["match"] == {"user_id": user_of(host), "agreed": 2, "of": 2}
    assert see(client, path, b)["match"] is None
    # Stopping what is already over simply clears it, and a new round may begin.
    assert act(client, path, host, "stop", **ids).json()["phase"] is None
    start(client, path, host)


def test_someone_just_banned_is_never_named_as_a_match(client, floor, clock, database):
    path, host, a, b, c = floor
    play(client, path, clock, host, [
        (host, (0, 0, 0, 0, 1, 1)), (a, (1, 1, 1, 1, 1, 1)), (b, (1, 1, 1, 1, 1, 1)),
        (c, (1, 1, 1, 1, 0, 0)),
    ])
    assert see(client, path, a)["match"]["user_id"] == user_of(b)
    with database.begin() as session:
        session.add(LoungeBan(
            id=str(uuid4()), scope="room", scope_id=path.split("/")[-1],
            user_id=user_of(b), by_user_id=user_of(host),
        ))
    # Their last step is only a moment old, but nobody is sent to look for them.
    assert see(client, path, a)["match"]["user_id"] == user_of(c)
    assert see(client, path, c)["match"]["user_id"] == user_of(a)
    keepsake = client.get(path + "/party/keepsake", headers=a).json()
    assert keepsake["match"]["user_id"] == user_of(c)


def test_two_people_with_a_block_are_never_matched_or_shown_on_a_side(client, floor, clock):
    path, host, a, b, _ = floor
    assert client.post(
        "/v1/lounge/blocks", headers=a, json={"user_id": user_of(b)},
    ).status_code == 200
    view = start(client, path, host)
    for who in (a, b):
        answer(client, path, who, view, 0)
    clock.forward(ASK_SECONDS)
    # Neither can tell that the other one is standing there.
    assert see(client, path, a)["sides"] == [[user_of(a)], []]
    assert see(client, path, b)["sides"] == [[user_of(b)], []]
    assert set(see(client, path, host)["sides"][0]) == {user_of(a), user_of(b)}
    act(client, path, host, "stop", round_id=view["round_id"])
    play(client, path, clock, host, [
        (host, (0, 0, 0, 0, 1, 1)), (a, (1, 1, 1, 1, 1, 1)), (b, (1, 1, 1, 1, 1, 1)),
    ])
    for who in (a, b):
        assert see(client, path, who)["match"]["user_id"] == user_of(host)
        keepsake = client.get(path + "/party/keepsake", headers=who).json()
        assert keepsake["match"]["user_id"] == user_of(host)


def test_pairs_are_the_same_whoever_asks_and_quiet_guests_are_left_out():
    pick = random.Random(4)
    keys = list(QUESTIONS)[:6]
    answers = {f"p{i:02}": {k: pick.randint(0, 1) for k in keys} for i in range(30)}
    answers["away"] = {}
    answers["once"] = {keys[0]: 0}
    blocked = {("p03", "p04"), ("p10", "p01")}
    told = {uid: agreement(uid, answers, blocked, keys, "round") for uid in answers}
    assert told["away"] is None and told["once"] is None
    mutual = 0
    for uid, match in told.items():
        if not match:
            continue
        pair = (uid, match.user_id)
        assert pair not in blocked and pair[::-1] not in blocked
        assert 1 <= match.agreed <= match.of == 6
        mutual += told[match.user_id].user_id == uid
    assert mutual == 30
    # Two people with nothing in common are told nothing at all.
    assert agreement("a", {"a": {"x": 0, "y": 0}, "b": {"x": 1, "y": 1}}, set(), ["x", "y"]) is None


def test_questions_do_not_repeat_until_all_have_been_asked():
    now, saved, rounds = 1_000.0, {}, []
    for _ in range(len(QUESTIONS) // ROUND_QUESTIONS):
        floor = AnswerFloor(saved, now)
        assert floor.start("host", "host", random.Random(1)) is False
        saved = floor.saved
        rounds.append(saved["round"]["questions"])
        now += STEP * ROUND_QUESTIONS
    assert sorted(sum(rounds, [])) == sorted(QUESTIONS)
    floor = AnswerFloor(saved, now)
    assert floor.start("host", "host", random.Random(1)) is True
    assert not set(floor.saved["round"]["questions"]) & set(rounds[-1])


def test_reading_the_round_never_writes_and_a_new_party_starts_clean(client, floor, database):
    path, host, a, *_ = floor
    view = start(client, path, host)
    answer(client, path, a, view, 1)
    room_id = path.split("/")[-1]
    with database() as db:
        assert list(db.get(Member, (room_id, user_of(a))).party_answers.values()) == [1]
    assert configure(client, path, host, "reef").status_code == 200
    with database() as db:
        assert db.get(Member, (room_id, user_of(a))).party_answers == {}
    assert see(client, path, a, zone="reef") is None


def test_a_wave_says_who_it_is_for_only_to_them(client, floor):
    path, host, a, b, _ = floor
    assert pulse(client, path, a, cue="wave", cue_to=user_of(host)).status_code == 200
    for who, mine in ((host, True), (a, False), (b, False)):
        response = pulse(client, path, who)
        waver = next(p for p in response.json()["people"] if p["id"] == user_of(a))
        assert waver["cue"] == "wave" and waver["cue_for_you"] is mine
        assert "cue_to" not in response.text
    # The next wave is for everyone again.
    pulse(client, path, a, cue="wave")
    waver = next(p for p in pulse(client, path, host).json()["people"] if p["id"] == user_of(a))
    assert waver["cue"] == "wave" and not waver["cue_for_you"]


def test_the_keepsake_counts_only_what_this_guest_may_see(client, floor, database, clock):
    path, host, a, b, c = floor
    room_id = path.split("/")[-1]
    with database.begin() as db:
        for result in (
            {"winners": [user_of(a)], "scores": {}}, {"winners": [user_of(b)], "scores": {}},
            {"winners": [user_of(a)], "scores": {}, "abandoned": True},
        ):
            db.add(Match(
                id=str(uuid4()), room_id=room_id, game_id="uno", rules_version="1", state={},
                participants=[user_of(a), user_of(b)], result=result,
            ))
    def keep(who):
        return client.get(path + "/party/keepsake", headers=who)
    mine = keep(a).json()
    assert set(mine) == {"zone", "arrived_at", "came", "won", "match"}
    assert mine["zone"] == "garden" and mine["came"] == 4 and mine["won"] == 1
    assert mine["match"] is None
    # Someone who has gone home still came. Someone hidden from you is not even a number.
    assert client.post(path + "/leave", headers=c).status_code == 200
    assert keep(a).json()["came"] == 4
    client.post("/v1/lounge/blocks", headers=a, json={"user_id": user_of(b)})
    assert keep(a).json()["came"] == 3
    assert keep(c).status_code == 404 and keep(linked_player(client)).status_code == 404


def test_a_guest_who_went_home_is_not_named_on_the_keepsake(client, floor, clock):
    path, host, a, b, _ = floor
    play(client, path, clock, host, [
        (host, (0, 0, 0, 0, 0, 0)), (a, (0, 0, 0, 0, 0, 0)), (b, (0, 0, 0, 0, 0, 1)),
    ])
    assert client.get(path + "/party/keepsake", headers=host).json()["match"]["user_id"] == user_of(a)
    assert client.post(path + "/leave", headers=a).status_code == 200
    pulse(client, path, b)
    after = client.get(path + "/party/keepsake", headers=host).json()["match"]
    assert after == {"user_id": user_of(b), "agreed": 5, "of": 6}


def test_guests_hear_that_the_party_ended_but_someone_removed_does_not(client, floor):
    path, host, a, b, _ = floor
    def keep(who):
        return client.get(path + "/party/keepsake", headers=who).status_code
    assert client.delete(f"{path}/members/{user_of(b)}", headers=host).status_code == 200
    assert keep(a) == 200 and keep(b) == 404
    assert configure(client, path, host, zone=None).status_code == 200
    assert keep(a) == 410 and keep(linked_player(client)) == 404


def test_every_pairing_of_blocks_holds_for_small_parties():
    keys = list(QUESTIONS)[:3]
    people = {uid: dict.fromkeys(keys, 0) for uid in "abc"}
    for pair in combinations("abc", 2):
        for uid in "abc":
            match = agreement(uid, people, {pair}, keys)
            assert match and {uid, match.user_id} != set(pair)
