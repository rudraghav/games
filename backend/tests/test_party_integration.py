"""A single authenticated party across the real room, game and lounge HTTP routes.

Four independent signed test identities share one disposable database. Only the
media provider is simulated. This exercises grants and revocation, not audio.
"""

import time
from uuid import uuid4

from room_helpers import linked_player, user_of
from test_party_circles import empty, join_voice, pair, post, send
from test_party_tables import group as group
from test_party_tables import member, open_table, path, start, tables, visit
from test_party_voice import connect, peers, request
from test_party_voice import provider as provider
from test_private_party import client as client
from test_private_party import configure, join, pulse
from test_private_party import database as database
from test_private_party import house as house


def drop(client, table, actor, column):
    """Use only the acting guest's legal moves, including after returning to the game."""
    view = client.get(path(table), headers=actor)
    assert view.status_code == 200
    room = view.json()
    assert room["match_id"] == table["match_id"]
    assert room["match_version"] == table["match_version"]
    assert room["game"]["current_player"] == user_of(actor)
    action = next(
        item["action"] for item in room["game"]["actions"]
        if item["action"]["type"] == "drop" and item["action"]["choice"] == str(column)
    )
    result = client.post(path(table) + "/actions", headers=actor, json={
        "match_id": room["match_id"], "expected_version": room["match_version"],
        "action_id": str(uuid4()), "action": action,
    })
    assert result.status_code == 200
    updated = result.json()
    assert updated["match_version"] == room["match_version"] + 1
    return updated


def test_four_guests_carry_a_live_game_but_no_private_audio_or_notes_between_spaces(
    client, group, provider, monkeypatch,
):
    host, main, root, (mira, dev, neha) = group
    guests = (host, mira, dev, neha)
    assert len({user_of(who) for who in guests}) == 4
    # Prevent test runner load from advancing a short voice lease between adjacent pulses.
    now = int(time.time())
    monkeypatch.setattr(time, "time", lambda: now)
    assert configure(client, root, host, locked=True).status_code == 200
    assert join(client, linked_player(client), main["code"]).status_code == 409

    outside, leader, partner = [connect(client, root, who) for who in (host, mira, dev)]
    assert outside[0] == leader[0] == partner[0]
    # Walk out of range, then come back dancing. Neha stays off voice.
    assert peers(client, root, dev, partner[1], x=-12) == []
    near = peers(client, root, mira, leader[1], x=1, dance="spin")
    assert near == [{"user_id": user_of(host), "voice_id": outside[1]}]
    assert len(peers(client, root, dev, partner[1], x=2, dance="spin")) == 2
    floor = pulse(client, root, neha, cue="cheer").json()
    assert floor["voice_peers"] is None
    assert {p["id"] for p in floor["people"] if p["dance"] == "spin"} == {
        user_of(mira), user_of(dev),
    }

    side = open_table(client, root, mira)
    assert visit(client, root, side, dev).status_code == 200
    match = start(client, side, mira)
    mira_starts = match["game"]["current_player"] == user_of(mira)
    first, second = (mira, dev) if mira_starts else (dev, mira)
    match = drop(client, match, first, 0)
    assert visit(client, root, main, dev).status_code == 409
    assert client.get(path(side), headers=host).status_code == 404

    # Visit the dance floor between moves. The host standing beside the pair
    # can see them dance, but neither hear them nor read their conversation.
    scope = pair(client, root, mira, dev)
    assert set(provider) == {leader, partner}
    assert peers(client, root, dev, partner[1]) is None
    left, right = [join_voice(client, root, who, scope) for who in (mira, dev)]
    assert left[0] == right[0] != outside[0]
    send(client, root, mira, scope, "One more game after this?")
    assert peers(client, root, mira, left[1], x=-12, dance="sway") == [
        {"user_id": user_of(dev), "voice_id": right[1]},
    ]
    far = pulse(client, root, dev, voice_id=right[1], x=12, dance="sway").json()
    assert far["circle"]["notes"][0]["text"] == "One more game after this?"
    assert far["voice_peers"] == [{"user_id": user_of(mira), "voice_id": left[1]}]
    nearby = pulse(client, root, host, voice_id=outside[1], x=12).json()
    empty(nearby["circle"])
    assert nearby["voice_peers"] == []
    assert nearby["beat_ms"] == far["beat_ms"]
    assert {p["id"] for p in nearby["people"] if p["dance"] == "sway"} == {
        user_of(mira), user_of(dev),
    }
    assert request(client, root, host, circle_id=scope).status_code == 409
    now += 0.5
    beat = pulse(client, root, neha, dance="sway").json()["beat_ms"]
    assert beat == (far["beat_ms"] + 500) % 8000

    # Carry the same game around the other four lounges. A late pulse
    # from the previous scene cannot move a guest or restore its grants.
    previous = "garden"
    for zone in ("reef", "stars", "salon", "terrace"):
        changed = configure(client, root, host, zone, locked=True)
        assert changed.status_code == 200 and changed.json()["party_locked"]
        assert pulse(client, root, mira, zone=previous, voice_id=left[1]).status_code == 409
        arrival = pulse(client, root, mira, zone=zone, voice_id=left[1]).json()
        assert arrival["zone"] == zone and arrival["voice_peers"] is None
        assert [p["id"] for p in arrival["people"]] == [user_of(mira)]
        empty(arrival["circle"])
        assert request(client, root, mira, zone=zone, circle_id=scope).status_code == 409
        late = post(client, root, mira, "send", zone=zone, circle_id=scope, text="Late")
        assert late.status_code == 409
        for who in guests:
            board = tables(client, root, who, zone)
            seat = 1 if who in (mira, dev) else 0
            assert board[seat]["joined"] and board[seat]["my_seat"]
            assert board[0]["seated"] == board[1]["seated"] == 2
            assert board[1]["id"] == side["id"] and board[1]["status"] == "playing"
        signal = pulse(client, root, neha, zone=zone, cue="landmark").json()
        assert {p["id"] for p in signal["people"]} == {user_of(who) for who in guests}
        seen = pulse(client, root, host, zone=zone).json()
        assert any(p["id"] == user_of(neha) and p["cue"] == "landmark" for p in seen["people"])
        previous = zone
    assert set(provider) == {leader, partner, outside, left, right}

    # The opening move still counts. Six further legal moves finish the
    # original board and the server publishes the winner to both players.
    for _ in range(3):
        match = drop(client, match, second, 1)
        match = drop(client, match, first, 0)
    assert match["status"] == "finished" and match["game"]["winners"] == [user_of(first)]
    assert client.get(path(side), headers=second).json()["game"]["winners"] == [user_of(first)]
    assert tables(client, root, host, previous)[1]["status"] == "finished"
    for who in (mira, dev):
        returned = visit(client, root, main, who, zone=previous)
        assert returned.status_code == 200 and member(returned.json(), who)["seated"]
    assert tables(client, root, host, previous)[0]["seated"] == 4
    assert visit(client, root, side, host, "close", zone=previous).status_code == 204
    assert set(tables(client, root, neha, previous)) == {0}
