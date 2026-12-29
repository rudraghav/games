"""Linked spaces: a party with doors, and talk that stays in the room where it happens."""

import pytest
from room_helpers import linked_player, user_of
from test_party_circles import change, pair, read, send
from test_party_voice import connect, peers
from test_party_voice import provider as provider
from test_private_party import client as client
from test_private_party import configure, join, pulse
from test_private_party import database as database
from test_private_party import house as house

from app.rooms.party_walls import WALLS, within_hearing


def link(client, path, host, *doors, zone="garden"):
    return client.put(path + "/party", headers=host, json={
        "zone": zone, "locked": False, "doors": list(doors),
    })


def enter(client, path, who, zone, x=1, z=2):
    return client.post(path + "/party/enter", headers=who, json={"zone": zone, "x": x, "z": z})


def seen(response):
    assert response.status_code == 200, response.text
    body = response.json()
    return (
        {person["id"] for person in body["people"]},
        {person["id"]: person["zone"] for person in body["elsewhere"]},
    )


@pytest.fixture
def linked(client, house):
    host, room, path = house
    guests = [linked_player(client), linked_player(client)]
    assert configure(client, path, host).status_code == 200
    for guest in guests:
        assert join(client, guest, room["code"]).status_code == 200
    opened = link(client, path, host, "frat", "reef")
    assert opened.status_code == 200 and opened.json()["party_doors"] == ["frat", "reef"]
    for who in (host, *guests):
        pulse(client, path, who)
    return path, host, *guests


def test_guests_spread_out_and_can_still_find_each_other(client, linked):
    path, host, guest, other = linked
    assert enter(client, path, guest, "frat", 3, 4).status_code == 204
    here, away = seen(pulse(client, path, host))
    assert here == {user_of(host), user_of(other)} and away == {user_of(guest): "frat"}
    body = pulse(client, path, guest, zone="frat").json()
    assert body["zone"] == "frat" and body["spaces"] == ["garden", "frat", "reef"]
    assert {person["id"] for person in body["people"]} == {user_of(guest)}
    # Somewhere else means who and where. Never a position, a dance or what they are holding.
    assert set(body["elsewhere"][0]) == {
        "id", "name", "avatar", "frame", "photo", "zone", "calling",
    }
    # Before the first step in the new room, they are already standing at its door.
    assert enter(client, path, other, "frat", -5, 6).status_code == 204
    found = pulse(client, path, guest, zone="frat").json()["people"]
    assert {(p["x"], p["z"]) for p in found if p["id"] == user_of(other)} == {(-5, 6)}


def test_only_the_host_opens_doors_and_only_to_two_other_spaces(client, linked):
    path, host, guest, _ = linked
    assert link(client, path, guest, "stars").status_code == 403
    for doors in (["garden"], ["frat", "frat"], ["frat", "reef", "stars"], ["cellar"]):
        assert link(client, path, host, *doors).status_code == 422
    assert enter(client, path, guest, "stars").status_code == 409
    assert pulse(client, path, guest, zone="stars").status_code == 409
    # Any other change to the party leaves its doors alone.
    assert configure(client, path, host, locked=True).json()["party_doors"] == ["frat", "reef"]


def test_closing_a_door_sends_people_back_to_the_main_space(client, linked):
    path, host, guest, _ = linked
    enter(client, path, guest, "reef")
    pulse(client, path, guest, zone="reef")
    assert link(client, path, host, "frat").status_code == 200
    assert seen(pulse(client, path, host))[1] == {}
    assert pulse(client, path, guest, zone="reef").status_code == 409
    assert user_of(guest) in seen(pulse(client, path, guest))[0]


def test_moving_or_ending_the_party_tidies_its_doors(client, linked):
    path, host, guest, _ = linked
    moved = configure(client, path, host, "frat").json()
    assert moved["party_zone"] == "frat" and moved["party_doors"] == ["reef"]
    assert seen(pulse(client, path, host, zone="frat")) == ({user_of(host)}, {})
    ended = client.put(path + "/party", headers=host, json={"zone": None, "locked": False}).json()
    assert "party_doors" not in ended and "party_zone" not in ended
    assert "party_doors" not in configure(client, path, host).json()


def test_an_old_tab_cannot_drag_you_back_through_the_door(client, linked):
    path, host, guest, _ = linked
    enter(client, path, guest, "frat")
    assert pulse(client, path, guest).status_code == 409
    assert seen(pulse(client, path, host))[1] == {user_of(guest): "frat"}
    assert pulse(client, path, guest, zone="frat").status_code == 200
    # The tab that asks to come back in wins.
    assert enter(client, path, guest, "garden").status_code == 204
    assert pulse(client, path, guest).status_code == 200
    assert pulse(client, path, guest, zone="frat").status_code == 409


def test_everyone_hears_the_host_call_from_another_room_and_the_same_dj(client, linked):
    path, host, guest, _ = linked
    enter(client, path, guest, "frat")
    pulse(client, path, guest, zone="frat")
    chosen = client.put(path + "/party/record", headers=guest, json={
        "zone": "frat", "record": "baraat-bass",
    })
    assert chosen.status_code == 200
    body = pulse(client, path, host, cue="gather").json()
    assert body["deck"]["record"] == "baraat-bass" and body["deck"]["by"] == user_of(guest)
    away = pulse(client, path, guest, zone="frat").json()["elsewhere"]
    assert {person["id"]: bool(person["calling"]) for person in away}[user_of(host)] is True
    assert sum(bool(person["calling"]) for person in away) == 1


def test_a_door_ends_voice_in_the_room_you_leave(client, linked, provider):
    path, host, guest, _ = linked
    garden, host_id = connect(client, path, host)
    same, guest_id = connect(client, path, guest)
    assert garden == same
    assert [p["voice_id"] for p in peers(client, path, host, host_id)] == [guest_id]
    assert enter(client, path, guest, "frat").status_code == 204
    # Cut off at the provider in the room they left, and gone from its list at once.
    assert provider == [(garden, guest_id)]
    assert peers(client, path, host, host_id) == []
    upstairs, _ = connect(client, path, guest, zone="frat")
    assert upstairs != garden
    # Standing on the same coordinates of a different room is not standing together.
    assert peers(client, path, host, host_id) == []
    refused = client.post(path + "/party/voice", headers=guest, json={
        "zone": "garden", "confirmed_adult": True,
    })
    assert refused.status_code == 409


def test_a_door_leaves_your_circle_and_its_messages_behind(client, linked):
    path, host, guest, other = linked
    circle = pair(client, path, host, guest)
    circle = pair(client, path, host, other, circle)
    send(client, path, guest, circle, "Between us")
    assert enter(client, path, guest, "frat").status_code == 204
    assert not read(client, path, guest, zone="frat")["id"]
    kept = read(client, path, host)
    assert set(kept["member_ids"]) == {user_of(host), user_of(other)}
    assert kept["id"] != circle and not kept["notes"]
    # An invitation does not reach through a wall either.
    refused = client.post(path + "/party/circle", headers=host, json={
        "zone": "garden", "action": "invite", "circle_id": kept["id"], "target_id": user_of(guest),
    })
    assert refused.status_code == 409
    # When the circle's host walks out, it closes for everyone in it.
    enter(client, path, host, "frat")
    assert not read(client, path, other)["id"]
    assert change(client, path, guest, "invite", zone="frat", target_id=user_of(host))["id"]


def test_walls_in_the_house_stop_voices_but_doorways_do_not(client, house, provider):
    host, room, path = house
    guest = linked_player(client)
    configure(client, path, host, "frat")
    assert join(client, guest, room["code"]).status_code == 200
    # Either side of the wall between the billiards room and the card room.
    left, right = {"x": -4.2, "z": 8}, {"x": -1.8, "z": 8}
    _, host_id = connect(client, path, host, zone="frat")
    _, guest_id = connect(client, path, guest, zone="frat")
    pulse(client, path, guest, zone="frat", voice_id=guest_id, **left)
    assert peers(client, path, host, host_id, zone="frat", **right) == []
    pulse(client, path, guest, zone="frat", voice_id=guest_id, x=-0.5, z=9)
    heard = peers(client, path, host, host_id, zone="frat", **right)
    assert [person["voice_id"] for person in heard] == [guest_id]


@pytest.mark.parametrize(("a", "b", "heard"), [
    ((-4.2, 8), (-1.8, 8), False),  # through the billiards room wall
    ((-1.8, 8), (1.8, 8), True),  # across the same room
    ((0, 0), (0, 6.9), True),
    ((0, 0), (0, 7), False),  # too far, with nothing in the way
    ((0, -7), (0, -4), False),  # from the loft, past its edge, to the hall below
    ((3, 1), (3, 1), True),
])
def test_hearing_is_the_same_in_both_directions(a, b, heard):
    assert within_hearing("frat", *a, *b) is heard
    assert within_hearing("frat", *b, *a) is heard


def test_a_space_with_no_inner_walls_only_has_distance():
    assert WALLS.keys() == {"frat"}
    assert within_hearing("garden", -4.2, 8, -1.8, 8)
