"""One DJ for the whole party: the same record, from the same moment, for everyone inside."""

import time

import pytest
from room_helpers import create, linked_player, player, user_of
from test_private_party import client as client
from test_private_party import configure, join, pulse
from test_private_party import database as database

RECORDS = {
    "house-warming", "terrace-gold", "baraat-bass", "monsoon-dub", "night-bus-home",
    "courtyard", "afterglow",
}


def choose(client, path, headers, record, zone="garden"):
    return client.put(path + "/party/record", headers=headers, json={"zone": zone, "record": record})


def deck(response):
    assert response.status_code == 200, response.text
    return response.json()["deck"]


@pytest.fixture
def party(client):
    host = linked_player(client)
    room = create(client, host, capacity=4)
    path = f"/v1/rooms/{room['id']}"
    configure(client, path, host)
    guests = [player(client), player(client)]
    for guest in guests:
        assert join(client, guest, room["invite_token"]).status_code == 200
    for person in (host, *guests):
        pulse(client, path, person)
    return path, host, *guests


def test_the_music_is_already_on_when_the_first_guest_walks_in(client, party):
    path, host, guest, _ = party
    first, second = deck(pulse(client, path, host)), deck(pulse(client, path, guest))
    assert first["record"] == second["record"] == "night-bus-home"
    assert first["pick_id"] == "opening" and first["by"] is None
    assert 0 <= second["elapsed_ms"] - first["elapsed_ms"] < 1500


def test_any_guest_picks_and_everyone_hears_it_from_the_same_moment(client, party, monkeypatch):
    path, host, guest, _ = party
    now = 1_800_000_003.4
    monkeypatch.setattr(time, "time", lambda: now)
    pulse(client, path, guest)
    chosen = choose(client, path, guest, "terrace-gold").json()
    # The record began on the bar of the shared beat.
    assert chosen["elapsed_ms"] == 1400
    now += 5
    heard = deck(pulse(client, path, host))
    assert heard == {**chosen, "elapsed_ms": 6400}
    assert heard["by"] == user_of(guest)
    body = pulse(client, path, host).json()
    assert heard["elapsed_ms"] % 2000 == body["beat_ms"] % 2000
    # Long after, the position wraps where every record's loop also wraps.
    now += 192
    assert deck(pulse(client, path, host))["elapsed_ms"] == 6400
    # The picker has gone home. Their record plays on without their name.
    assert deck(pulse(client, path, host))["by"] is None


def test_a_pick_keeps_the_floor_for_a_moment_but_never_from_the_host(client, party, monkeypatch):
    path, host, guest, other = party
    now = time.time()
    monkeypatch.setattr(time, "time", lambda: now)
    assert choose(client, path, guest, "baraat-bass").status_code == 200
    refused = choose(client, path, other, "monsoon-dub")
    assert refused.status_code == 409 and "moment" in refused.json()["detail"]
    assert choose(client, path, guest, "house-warming").status_code == 200
    assert choose(client, path, host, None).json()["record"] is None
    assert deck(pulse(client, path, guest))["record"] is None
    now += 21
    for person in (host, guest, other):
        pulse(client, path, person)
    assert choose(client, path, other, "monsoon-dub").json()["record"] == "monsoon-dub"


def test_only_people_inside_choose_and_only_from_the_crate(client, party):
    path, host, guest, _ = party
    assert choose(client, path, player(client), "afterglow").status_code == 404
    assert choose(client, path, guest, "https://example.com/a.mp3").status_code == 422
    assert choose(client, path, guest, "off").status_code == 422
    assert choose(client, path, guest, "afterglow", zone="reef").status_code == 409
    for record in RECORDS:
        assert choose(client, path, host, record).json()["record"] == record


def test_ending_the_party_clears_the_deck(client, party):
    path, host, *_ = party
    choose(client, path, host, "baraat-bass")
    configure(client, path, host, None)
    configure(client, path, host, "frat")
    assert deck(pulse(client, path, host, zone="frat")) | {"elapsed_ms": 0} == {
        "record": "terrace-gold", "pick_id": "opening", "by": None, "elapsed_ms": 0,
    }
