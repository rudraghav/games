"""Friends playing each other at the tables in the Frat House and the rooms seen from above.

`house_shots.json` is the shared answer sheet: the web app's `house-shots.test.tsx` plays the same
throws and must reach the same tables. After a deliberate rule change, write it again with
the command in `docs/HOUSE_TABLES.md`.
"""

import json
import random
from pathlib import Path

import pytest
from room_helpers import linked_player, user_of
from test_party_spaces import enter
from test_private_party import client as client
from test_private_party import configure, join, pulse
from test_private_party import database as database
from test_private_party import house as house

from app.rooms import house_rules, house_tables

SHEET = Path(__file__).with_name("house_shots.json")
GAMES = ("pong", "flip", "darts", "pool")


def write_sheet() -> None:
    """Four games of seeded throws: some perfect, most of them not."""
    chance = random.Random(11)
    sheet = []
    for game in GAMES:
        for first in (0, 1):
            match, throws = house_rules.start(game, first), []
            while match["result"] is None and len(throws) < 24:
                if game == "pong":
                    cup = house_rules.CUPS[chance.choice(match["cups"][match["turn"]])]
                    aim = (cup[0] + chance.uniform(-12, 12), cup[1] + chance.uniform(-12, 12))
                elif game == "pool":
                    ball = chance.choice(match["balls"][1:])
                    aim = (ball["x"] + chance.uniform(-9, 9), ball["y"] + chance.uniform(-9, 9))
                else:
                    aim = (chance.uniform(80, 420), chance.uniform(40, 390))
                force = chance.uniform(0.35, 1) if game == "pool" else chance.uniform(0.3, 0.7)
                match = house_rules.take_shot(match, aim, force)
                throws.append({"aim": {"x": aim[0], "y": aim[1]}, "force": force, "after": match})
            sheet.append({"game": game, "first": first, "throws": throws})
    SHEET.write_text(json.dumps(sheet, separators=(",", ":")) + "\n")


def test_every_throw_on_the_shared_sheet_still_lands_in_the_same_place():
    sheet = json.loads(SHEET.read_text())
    assert {entry["game"] for entry in sheet} == set(GAMES)
    finished = 0
    for entry in sheet:
        match = house_rules.start(entry["game"], entry["first"])
        for throw in entry["throws"]:
            before = json.dumps(match)
            after = house_rules.take_shot(match, (throw["aim"]["x"], throw["aim"]["y"]), throw["force"])
            assert json.dumps(match) == before
            assert after == throw["after"]
            match = after
        finished += match["result"] is not None
    assert finished >= 6


def test_a_passed_dart_is_a_thrown_dart():
    match = house_rules.start("darts")
    match = house_rules.take_shot(match, house_rules.BULL, 0.5)
    for _ in range(5):
        assert match["result"] is None
        match = house_rules.pass_turn(match)
    assert match["scores"] == [50, 0] and match["result"] == 0
    assert house_rules.pass_turn(house_rules.start("pong"))["turn"] == 1


@pytest.fixture
def night(client, house):
    host, room, path = house
    guests = [linked_player(client) for _ in range(3)]
    assert configure(client, path, host, "frat").status_code == 200
    for guest in guests:
        assert join(client, guest, room["code"]).status_code == 200
    for who in (host, *guests):
        assert pulse(client, path, who, zone="frat").status_code == 200
    return path, host, *guests


def play(client, path, who, action, table="flip", **more):
    return client.post(
        path + "/party/house", headers=who, json={"table": table, "action": action, **more},
    )


def throw(client, path, who, table, force=0.5, aim=(250, 216), **more):
    """Throw at the table as it stands, unless the test says otherwise."""
    return play(client, path, who, "shoot", table["table"], **{
        "round": table["round"], "turns": table["match"]["turns"], "force": force,
        "aim": {"x": aim[0], "y": aim[1]}, **more,
    })


def test_two_friends_play_a_whole_game_and_the_server_keeps_the_score(client, night):
    path, ravi, mira, tara, _ = night
    waiting = play(client, path, ravi, "sit").json()
    assert waiting["seats"] == [user_of(ravi), None] and waiting["match"] is None
    # Everyone in the house hears that there is a seat.
    seen = pulse(client, path, tara, zone="frat").json()
    assert [entry["seats"] for entry in seen["house"]] == [[user_of(ravi), None]]
    assert seen["house_table"] is None
    table = play(client, path, mira, "sit").json()
    assert table["seats"] == [user_of(ravi), user_of(mira)] and table["match"]["turn"] == 0
    assert throw(client, path, mira, table).status_code == 409
    assert throw(client, path, tara, table).status_code == 409
    first = throw(client, path, ravi, table)
    assert first.json()["scores"] == [1, 0] and first.json()["match"]["last"] == "Landed"
    # A lost answer sent again is not a second throw. A stale one is refused.
    assert throw(client, path, ravi, table).json() == first.json()
    assert throw(client, path, ravi, table, force=0.9).status_code == 409
    table = first.json()
    for who, force in ((mira, 0.1), (ravi, 0.5), (mira, 0.52), (ravi, 0.45)):
        table = throw(client, path, who, table, force).json()
    assert table["over"] and table["match"]["result"] == 0 and table["scores"] == [3, 1]
    assert throw(client, path, ravi, table).status_code == 409
    # Someone watching gets the table and the last throw, and can replay it.
    watched = pulse(client, path, tara, zone="frat", table="flip").json()["house_table"]
    assert watched["match"] == table["match"] and watched["shot"]["force"] == 0.45
    # Nobody is waiting, so it is the same two, and the loser starts.
    again = play(client, path, mira, "again", round=table["round"]).json()
    assert again["seats"] == table["seats"] and again["match"]["turn"] == 1
    assert play(client, path, ravi, "again", round=table["round"]).status_code == 409


def test_winner_stays_on_and_the_queue_moves_up(client, night):
    path, ravi, mira, tara, dev = night
    play(client, path, ravi, "sit")
    play(client, path, mira, "sit")
    assert play(client, path, tara, "sit").json()["queue"] == [user_of(tara)]
    table = play(client, path, dev, "sit").json()
    assert table["queue"] == [user_of(tara), user_of(dev)]
    # Ravi keeps missing, Mira does not.
    while not table["over"]:
        ravis = table["match"]["turn"] == 0
        table = throw(client, path, ravi if ravis else mira, table, 0.05 if ravis else 0.5).json()
    table = play(client, path, tara, "again", round=table["round"]).json()
    assert table["seats"] == [user_of(tara), user_of(mira)] and table["queue"] == [user_of(dev)]
    assert table["scores"] == [0, 0] and not table["over"]
    # A player who leaves hands their seat on, and the table starts afresh.
    play(client, path, tara, "leave")
    table = pulse(client, path, mira, zone="frat", table="flip").json()["house_table"]
    assert table["seats"] == [user_of(dev), user_of(mira)] and table["match"]["turns"] == 0


def test_one_person_one_table_and_leaving_the_house_leaves_the_game(client, night):
    path, ravi, mira, _, _ = night
    play(client, path, ravi, "sit", "pool")
    play(client, path, mira, "sit", "pool")
    moved = play(client, path, ravi, "sit", "darts").json()
    assert moved["table"] == "darts" and moved["seats"][0] == user_of(ravi)
    house = {entry["table"]: entry for entry in pulse(client, path, mira, zone="frat").json()["house"]}
    assert house["pool"]["seats"] == [None, user_of(mira)] and not house["pool"]["over"]
    client.put(path + "/party", headers=ravi, json={"zone": "frat", "locked": False, "doors": ["reef"]})
    assert enter(client, path, mira, "reef").status_code == 204
    assert [e["table"] for e in pulse(client, path, ravi, zone="frat").json()["house"]] == ["darts"]
    # From the other room there is no table to play at, and none to see.
    assert pulse(client, path, mira, zone="reef").json()["house"] == []
    assert play(client, path, mira, "sit", "darts").status_code == 409


def test_a_quiet_player_can_be_passed_but_not_at_once(client, night, monkeypatch):
    path, ravi, mira, _, _ = night
    play(client, path, ravi, "sit")
    table = play(client, path, mira, "sit").json()
    turn = {"round": table["round"], "turns": 0}
    assert play(client, path, mira, "pass", **turn).status_code == 409
    monkeypatch.setattr(house_tables, "IDLE_SECONDS", 0)
    assert pulse(client, path, mira, zone="frat", table="flip").json()["house_table"]["idle"]
    assert play(client, path, ravi, "pass", **turn).status_code == 409
    passed = play(client, path, mira, "pass", **turn).json()
    assert passed["match"]["turn"] == 1 and passed["match"]["last"] == "Turn passed"


def test_a_block_keeps_two_people_off_the_same_table(client, night):
    path, ravi, mira, tara, _ = night
    play(client, path, tara, "sit")
    blocked = client.post(
        "/v1/lounge/blocks", headers=mira, json={"user_id": user_of(tara)},
    )
    assert blocked.status_code < 300, blocked.text
    assert play(client, path, mira, "sit").status_code == 409
    assert pulse(client, path, mira, zone="frat").json()["house"] == []
    assert play(client, path, ravi, "sit").json()["seats"] == [user_of(tara), user_of(ravi)]


def test_the_request_must_say_exactly_what_it_does(client, night):
    path, ravi, *_ = night
    aim = {"x": 1, "y": 1}
    for body in (
        {"action": "shoot"}, {"action": "sit", "aim": aim, "force": 0.5},
        {"action": "shoot", "round": 1, "turns": 0, "aim": aim, "force": 1.2},
        {"action": "shoot", "round": 1, "turns": 0, "aim": {"x": 9999, "y": 1}, "force": 0.2},
        {"action": "again"}, {"action": "sit", "table": "chess"},
    ):
        assert play(client, path, ravi, **body).status_code == 422
    assert play(client, path, ravi, "leave").json() is None


def test_moving_the_party_out_of_the_house_clears_its_tables(client, night):
    path, ravi, mira, *_ = night
    play(client, path, ravi, "sit")
    assert configure(client, path, ravi, "garden").status_code == 200
    assert configure(client, path, ravi, "frat").status_code == 200
    pulse(client, path, ravi, zone="frat")
    assert pulse(client, path, mira, zone="frat").json()["house"] == []


@pytest.mark.parametrize(("zone", "table", "missing"), [
    ("beach", "pool", "flip"), ("fair", "darts", "pool"), ("lodge", "pool", "pong"),
])
def test_the_rooms_seen_from_above_have_tables_of_their_own(client, night, zone, table, missing):
    path, ravi, mira, *_ = night
    assert configure(client, path, ravi, zone).status_code == 200
    for who in (ravi, mira):
        assert pulse(client, path, who, zone=zone, x=-20).status_code == 200
    assert play(client, path, ravi, "sit", table).status_code == 200
    seated = play(client, path, mira, "sit", table).json()
    assert seated["seats"] == [user_of(ravi), user_of(mira)] and seated["match"]
    seen = pulse(client, path, mira, zone=zone, table=table).json()
    assert [entry["table"] for entry in seen["house"]] == [table]
    assert seen["house_table"]["seats"] == seated["seats"]
    # Nobody can sit at a table that is not standing there.
    assert play(client, path, ravi, "sit", missing).status_code == 409


def test_two_linked_rooms_never_share_a_table(client, night):
    path, ravi, mira, tara, _ = night
    linked = client.put(path + "/party", headers=ravi, json={
        "zone": "frat", "locked": False, "doors": ["beach"],
    })
    assert linked.status_code == 200
    play(client, path, ravi, "sit", "pool")
    assert enter(client, path, mira, "beach", 4, 20).status_code == 204
    there = play(client, path, mira, "sit", "pool").json()
    assert there["seats"] == [user_of(mira), None] and there["match"] is None

    def at(who, zone):
        return [e["seats"] for e in pulse(client, path, who, zone=zone).json()["house"]]

    assert at(tara, "frat") == [[user_of(ravi), None]]
    assert at(mira, "beach") == [[user_of(mira), None]]
    # Walking back leaves the beach's table and nobody else's.
    assert enter(client, path, mira, "frat").status_code == 204
    assert at(tara, "frat") == [[user_of(ravi), None]]
    joined = play(client, path, mira, "sit", "pool").json()
    assert joined["seats"] == [user_of(ravi), user_of(mira)] and joined["match"]
    # Closing the beach's door leaves the game in the house alone.
    client.put(path + "/party", headers=ravi, json={"zone": "frat", "locked": False, "doors": []})
    assert at(tara, "frat") == [joined["seats"]]


if __name__ == "__main__":
    write_sheet()
