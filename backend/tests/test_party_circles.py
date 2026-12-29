"""Invite-only conversations through real HTTP routes with a disposable SQLite party.

The voice provider is a recording stub. No outbound media or database service
is involved. Actual provider behavior and PostgreSQL locking need separate checks.
"""

import time
from uuid import uuid4

import pytest
from room_helpers import create, linked_player, player, user_of
from test_party_voice import connect, peers, request, verify
from test_party_voice import provider as provider
from test_private_party import client as client
from test_private_party import configure, join, pulse
from test_private_party import database as database

from app.models import LoungeBlock, PartyPresence
from app.rooms import circles
from app.settings import settings


@pytest.fixture
def floor(client):
    # Two players, three spectators. Everyone is on the same patch of the floor.
    host, *others = [linked_player(client) for _ in range(5)]
    room = create(client, host, capacity=2)
    path = "/v1/rooms/" + room["id"]
    assert configure(client, path, host).status_code == 200
    for index, guest in enumerate(others):
        assert join(client, guest, room["code"], f"Guest {index}").status_code == 200
    for who in [host, *others]:
        assert pulse(client, path, who).status_code == 200
    return path, host, *others


def post(client, path, who, action, **fields):
    return client.post(path + "/party/circle", headers=who, json={
        "zone": "garden", "action": action, **fields,
    })


def change(client, path, who, action, **fields):
    response = post(client, path, who, action, **fields)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "private, no-store"
    return response.json()


def read(client, path, who, **fields):
    response = pulse(client, path, who, **fields)
    assert response.status_code == 200
    return response.json()["circle"]


def empty(circle):
    assert not circle["id"] and not circle["host_id"]
    assert not circle["member_ids"] and not circle["pending_id"]
    assert not circle["offer"] and not circle["notes"]


def invite(client, path, leader, recipient, current=None):
    waiting = change(client, path, leader, "invite", target_id=user_of(recipient), circle_id=current)
    assert waiting["pending_id"] == user_of(recipient)
    recipient_view = read(client, path, recipient)
    assert not recipient_view["notes"] and not recipient_view["id"]
    offer = recipient_view["offer"]
    assert offer["host_id"] == user_of(leader)
    assert set(offer["member_ids"]) == set(waiting["member_ids"])
    assert offer["id"] != waiting["id"]
    return waiting["id"], offer["id"]


def pair(client, path, leader, recipient, current=None):
    before, offer = invite(client, path, leader, recipient, current)
    joined = change(client, path, recipient, "accept", offer_id=offer)
    assert joined["id"] and joined["id"] != before
    assert joined["host_id"] == user_of(leader)
    assert user_of(recipient) in joined["member_ids"]
    assert not joined["pending_id"] and not joined["notes"] and not joined["offer"]
    return joined["id"]


def denied(response):
    assert response.status_code in (403, 404, 409, 422)


def send(client, path, who, circle, text):
    return change(client, path, who, "send", circle_id=circle, text=text)


def test_two_simultaneous_circles_keep_text_off_other_floors_and_game_views(client, floor):
    path, host, a, b, c, d = floor
    before = pulse(client, path, host).json()
    one = pair(client, path, host, a)
    two = pair(client, path, b, c)
    assert one != two
    send(client, path, a, one, "Meet me near the lanterns")
    send(client, path, b, two, "Come see the koi")
    for who, circle, sender, text in [
        (host, one, a, "Meet me near the lanterns"),
        (a, one, a, "Meet me near the lanterns"),
        (b, two, b, "Come see the koi"),
        (c, two, b, "Come see the koi"),
    ]:
        view = read(client, path, who)
        assert view["id"] == circle
        assert len(view["notes"]) == 1
        assert view["notes"][0]["user_id"] == user_of(sender)
        assert view["notes"][0]["text"] == text
        game = client.get(path, headers=who)
        assert game.status_code == 200
        assert all(word not in game.text for word in (one, two, "lanterns", "koi"))
    outside = pulse(client, path, d)
    empty(outside.json()["circle"])
    assert all(word not in outside.text for word in (one, two, "lanterns", "koi"))
    after = pulse(client, path, host).json()
    assert before["tables"] == after["tables"]
    assert before["people"] == after["people"]
    assert before["revision"] == after["revision"]
    for who in (d, c, linked_player(client)):
        denied(post(client, path, who, "send", circle_id=one, text="Can I join?"))


@pytest.mark.parametrize("decision", ["cancel", "decline"])
def test_only_the_correct_recipient_can_accept_an_outstanding_offer(client, floor, decision):
    path, host, a, b, c, _ = floor
    one = pair(client, path, host, a)
    send(client, path, a, one, "First pair")
    _, offer = invite(client, path, host, b, one)
    for other in (host, a, c):
        denied(post(client, path, other, "accept", offer_id=offer))
    denied(post(client, path, host, "invite", target_id=user_of(c), circle_id=one))
    denied(post(client, path, b, "accept", offer_id=str(uuid4())))
    if decision == "cancel":
        change(client, path, host, "cancel", circle_id=one)
    else:
        change(client, path, b, "decline", offer_id=offer)
    empty(read(client, path, b))
    denied(post(client, path, b, "accept", offer_id=offer))
    assert read(client, path, host)["notes"][0]["text"] == "First pair"


def test_only_leader_can_grow_a_circle_and_a_new_audience_never_gets_earlier_notes(
    client, floor, monkeypatch,
):
    monkeypatch.setattr(circles, "CIRCLE_MEMBERS", 4)
    path, host, a, b, c, d = floor
    one = pair(client, path, a, b)
    denied(post(client, path, b, "invite", circle_id=one, target_id=user_of(c)))
    denied(post(client, path, host, "invite", circle_id=one, target_id=user_of(c)))
    send(client, path, b, one, "For the first two")
    two = pair(client, path, a, c, one)
    assert not read(client, path, b)["notes"]
    denied(post(client, path, a, "send", circle_id=one, text="Late"))
    three = pair(client, path, a, d, two)
    denied(post(client, path, a, "invite", circle_id=three, target_id=user_of(host)))
    send(client, path, d, three, "All four")
    change(client, path, c, "leave", circle_id=three)
    empty(read(client, path, c))
    left = read(client, path, b)
    assert left["id"] not in (None, one, two, three)
    assert set(left["member_ids"]) == {user_of(x) for x in (a, b, d)}
    assert not left["notes"]
    denied(post(client, path, c, "send", circle_id=three, text="Late"))
    # The host can go too. The conversation carries on with the next person hosting it.
    change(client, path, a, "leave", circle_id=left["id"])
    empty(read(client, path, a))
    carried = read(client, path, b)
    assert carried["host_id"] == user_of(b)
    assert carried["member_ids"] == [user_of(b), user_of(d)]
    # Nobody is left standing in a circle of one.
    change(client, path, d, "leave", circle_id=carried["id"])
    for who in (a, b, d):
        empty(read(client, path, who))


def test_offers_and_notes_expire_even_when_members_stay_on_floor(client, floor, monkeypatch):
    path, host, a, b, _, _ = floor
    now = time.time()
    monkeypatch.setattr(time, "time", lambda: now)
    one = pair(client, path, host, a)
    send(client, path, a, one, "Temporary")
    _, offer = invite(client, path, host, b, one)
    for _ in range(4):
        now += 8
        for who in (host, a, b):
            read(client, path, who)
    empty(read(client, path, b))
    denied(post(client, path, b, "accept", offer_id=offer))
    assert read(client, path, host)["notes"][0]["text"] == "Temporary"
    for _ in range(4):
        now += 8
        for who in (host, a):
            read(client, path, who)
    view = read(client, path, host)
    assert view["id"] == one and not view["notes"] and not view["pending_id"]


def test_invalid_messages_and_impersonation_cannot_modify_the_circle(client, floor):
    path, host, a, _, _, _ = floor
    one = pair(client, path, host, a)
    for bad in ({"text": ""}, {"text": "   "}, {"text": "a" * 161},
                {"text": "Hi", "user_id": user_of(a)}, {"text": "Hi", "zone": "reef"}):
        denied(post(client, path, host, "send", circle_id=one, **bad))
    denied(post(client, path, host, "send", text="Unknown audience"))
    denied(post(client, path, host, "leave", circle_id=str(uuid4())))
    assert not read(client, path, a)["notes"]
    for i in range(10):
        send(client, path, a if i % 2 else host, one, f"Note {i}")
    assert [n["text"] for n in read(client, path, a)["notes"]] == [
        f"Note {i}" for i in range(2, 10)
    ]


def test_block_between_nonleaders_prevents_expansion_and_later_revival(client, floor):
    path, host, a, b, c, _ = floor
    one = pair(client, path, a, b)
    block = "/v1/lounge/blocks"
    assert client.post(block, headers=b, json={"user_id": user_of(c)}).status_code == 200
    denied(post(client, path, a, "invite", circle_id=one, target_id=user_of(c)))
    assert client.delete(block + "/" + user_of(c), headers=b).status_code == 200
    two = pair(client, path, a, c, one)
    send(client, path, b, two, "Before block")
    assert client.post(block, headers=c, json={"user_id": user_of(b)}).status_code == 200
    assert client.delete(block + "/" + user_of(b), headers=c).status_code == 200
    for who in (a, b, c):
        assert "Before block" not in pulse(client, path, who).text
    denied(post(client, path, b, "send", circle_id=two, text="Stale group"))
    empty(read(client, path, host))


def join_voice(client, path, who, circle):
    response = request(client, path, who, circle_id=circle)
    assert response.status_code == 200
    grant = response.json()
    claims = verify(grant["token"])
    assert claims["sub"] == grant["voice_id"]
    assert claims["video"]["canPublishSources"] == ["microphone"]
    assert not claims["video"]["canPublishData"]
    room = claims["video"]["room"]
    assert user_of(who) not in room and circle not in room
    return room, grant["voice_id"]


def test_circle_voice_excludes_neighbors_and_travels_with_members(client, floor, provider):
    path, host, a, b, c, d = floor
    outside = connect(client, path, host)
    first = pair(client, path, a, b)
    second = pair(client, path, c, d)
    aa, bb = [join_voice(client, path, who, first) for who in (a, b)]
    cc, dd = [join_voice(client, path, who, second) for who in (c, d)]
    assert aa[0] == bb[0] and cc[0] == dd[0]
    assert len({outside[0], aa[0], cc[0]}) == 3
    assert not provider
    assert peers(client, path, host, outside[1]) == []
    assert peers(client, path, d, dd[1]) == [{"user_id": user_of(c), "voice_id": cc[1]}]
    # Both are still in a private conversation at opposite ends of the map.
    assert peers(client, path, a, aa[1], x=16) == [{"user_id": user_of(b), "voice_id": bb[1]}]
    assert peers(client, path, b, bb[1], x=-16) == [{"user_id": user_of(a), "voice_id": aa[1]}]
    # No guessing a neighbor's circle, consenting by proxy or silently joining floor voice.
    for who in (host, c):
        denied(request(client, path, who, circle_id=first))
    denied(request(client, path, a, circle_id=first, confirmed_adult=False))
    denied(request(client, path, a))
    assert not provider


def test_each_audience_change_revokes_the_right_media_scope(client, floor, provider):
    path, host, a, b, c, _ = floor
    outside = connect(client, path, host)
    lead = connect(client, path, a)
    invited = connect(client, path, b)
    _, offer = invite(client, path, a, b)
    assert provider == [lead]
    assert peers(client, path, a, lead[1]) is None
    assert peers(client, path, b, invited[1]) == [{"user_id": user_of(host), "voice_id": outside[1]}]
    first = change(client, path, b, "accept", offer_id=offer)["id"]
    assert invited in provider and outside not in provider
    aa, bb = [join_voice(client, path, who, first) for who in (a, b)]
    second = pair(client, path, a, c, first)
    assert aa in provider and bb in provider
    assert peers(client, path, a, aa[1]) is None
    denied(request(client, path, b, circle_id=first))
    replacement = join_voice(client, path, b, second)
    assert replacement[0] not in (aa[0], outside[0])
    change(client, path, b, "leave", circle_id=second)
    assert replacement in provider
    assert peers(client, path, b, replacement[1]) is None
    assert peers(client, path, host, outside[1]) == []
    # Returning to party voice is a new opt-in with a fresh identity.
    back = connect(client, path, b)
    assert back[0] == outside[0] and back[1] != replacement[1]


@pytest.mark.parametrize("change_type", ["kick", "space", "expiry"])
def test_a_lost_member_or_changed_destination_invalidates_old_notes_and_grants(
    client, floor, provider, database, change_type,
):
    path, host, a, b, _, _ = floor
    key = pair(client, path, a, b)
    send(client, path, b, key, "A short secret")
    aa, bb = [join_voice(client, path, who, key) for who in (a, b)]
    zone = "garden"
    if change_type == "kick":
        assert client.delete(path + "/members/" + user_of(b), headers=host).status_code == 200
        denied(pulse(client, path, b, voice_id=bb[1]))
    elif change_type == "space":
        zone = "reef"
        assert configure(client, path, host, zone).status_code == 200
    else:
        # Expire one pose and its shorter voice lease without adjusting provider JWT clocks.
        with database.begin() as session:
            entry = session.get(PartyPresence, (path.split("/")[-1], user_of(b)))
            entry.seen_at -= 11
            entry.voice_seen_at -= 11
        assert pulse(client, path, b, voice_id=bb[1]).json()["voice_peers"] is None
    current = pulse(client, path, a, zone=zone, voice_id=aa[1])
    assert current.status_code == 200 and current.json()["voice_peers"] is None
    empty(current.json()["circle"])
    assert "A short secret" not in current.text
    assert bb in provider
    denied(request(client, path, a, zone=zone, circle_id=key))
    denied(post(client, path, a, "send", zone=zone, circle_id=key, text="Old thread"))


def test_party_membership_and_current_floor_are_required(client, floor, monkeypatch):
    path, host, a, b, _, _ = floor
    for who in (player(client), linked_player(client)):
        denied(post(client, path, who, "invite", target_id=user_of(a)))
        denied(post(client, path, a, "invite", target_id=user_of(who)))
    denied(post(client, path, a, "invite", target_id=user_of(a)))
    assert post(client, path, {}, "invite", target_id=user_of(a)).status_code == 401
    first = pair(client, path, host, b)
    monkeypatch.setattr(settings(), "lounge_access", "off")
    denied(post(client, path, b, "send", circle_id=first, text="No access"))


def test_same_party_members_and_destination_cannot_reuse_another_rooms_circle(client, floor):
    first, host, a, *_ = floor
    room = create(client, host)
    second = "/v1/rooms/" + room["id"]
    assert configure(client, second, host).status_code == 200
    assert join(client, a, room["code"]).status_code == 200
    for who in (host, a):
        empty(read(client, second, who))
    _, offer = invite(client, first, host, a)
    denied(post(client, second, a, "accept", offer_id=offer))
    key = change(client, first, a, "accept", offer_id=offer)["id"]
    send(client, first, a, key, "First room only")
    denied(post(client, second, a, "send", circle_id=key, text="Wrong room"))
    empty(read(client, second, host))
    empty(read(client, second, a))
    screen = client.get(first + "/screen", headers=host)
    assert screen.status_code == 200 and key not in screen.text and "First room only" not in screen.text


@pytest.mark.parametrize("reason", ["kick", "block"])
def test_pending_offer_does_not_revive_after_readmission(client, floor, reason):
    path, host, leader, guest, *_ = floor
    _, offer = invite(client, path, leader, guest)
    if reason == "kick":
        code = client.get(path, headers=host).json()["code"]
        assert client.delete(path + "/members/" + user_of(guest), headers=host).status_code == 200
        assert join(client, guest, code).status_code == 200
    else:
        block = "/v1/lounge/blocks"
        assert client.post(block, headers=guest, json={"user_id": user_of(leader)}).status_code == 200
        assert client.delete(block + "/" + user_of(leader), headers=guest).status_code == 200
    empty(read(client, path, guest))
    denied(post(client, path, guest, "accept", offer_id=offer))
    assert not read(client, path, leader)["pending_id"]


def test_persisted_circle_notes_are_bounded_and_sealed_for_one_audience(client, floor, database):
    path, host, a, *_ = floor
    first = pair(client, path, host, a)
    for i in range(10):
        send(client, path, a, first, f"Private lantern note {i}")
    visible = read(client, path, host)["notes"]
    assert [n["text"] for n in visible] == [f"Private lantern note {i}" for i in range(2, 10)]

    room_id = path.split("/")[-1]
    with database.begin() as session:
        leader = session.get(PartyPresence, (room_id, user_of(host)))
        state = leader.circle_state
        assert "Private lantern note" not in str(state)
        saved = state["notes"]
        assert len(saved) == 8 and all("text" not in note and note["ciphertext"] for note in saved)
        assert [n["id"] for n in saved] == [n["id"] for n in visible]
        leader.circle_state = {
            **state,
            "notes": [{**saved[0], "ciphertext": "invalid"}, *saved[1:]],
        }
    assert read(client, path, a)["notes"] == visible[1:]

    # Re-form the same pair, then replay a complete record from its previous scope.
    change(client, path, host, "leave", circle_id=first)
    second = pair(client, path, host, a)
    send(client, path, a, second, "New audience")
    with database.begin() as session:
        leader = session.get(PartyPresence, (room_id, user_of(host)))
        leader.circle_state = {
            **leader.circle_state,
            "notes": [*leader.circle_state["notes"], saved[0]],
        }
    assert [n["text"] for n in read(client, path, a)["notes"]] == ["New audience"]


def groups(client, path, who, **fields):
    response = pulse(client, path, who, **fields)
    assert response.status_code == 200
    return response.json()["circles"]


def test_a_circle_is_seen_across_the_room_and_joined_only_while_it_is_open(client, floor):
    path, host, a, b, c, _ = floor
    key = pair(client, path, a, b)
    seen = groups(client, path, c)
    assert seen == [{
        "host_id": user_of(a), "member_ids": [user_of(a), user_of(b)], "open": False,
    }]
    # The circle's own identity stays inside it.
    assert key not in pulse(client, path, c).text
    closed = post(client, path, c, "join", target_id=user_of(a))
    assert closed.status_code == 409
    # Only the person hosting it decides, and opening it starts with a clean page.
    denied(post(client, path, b, "open", circle_id=key))
    send(client, path, b, key, "Just us two")
    opened = change(client, path, a, "open", circle_id=key)
    assert opened["open"] and opened["id"] != key and not opened["notes"]
    assert groups(client, path, c)[0]["open"]
    joined = change(client, path, c, "join", target_id=user_of(a))
    assert joined["member_ids"] == [user_of(x) for x in (a, b, c)]
    assert joined["host_id"] == user_of(a) and joined["open"] and not joined["notes"]
    # You are in one circle at a time, and only the person hosting it names it.
    denied(post(client, path, c, "join", target_id=user_of(a)))
    denied(post(client, path, host, "join", target_id=user_of(b)))
    shut = change(client, path, a, "close", circle_id=joined["id"])
    assert not shut["open"] and shut["id"] != joined["id"]
    assert post(client, path, host, "join", target_id=user_of(a)).status_code == 409


def test_a_block_with_anyone_inside_hides_the_circle_and_refuses_without_a_reason(client, floor):
    path, _, a, b, c, d = floor
    key = change(client, path, a, "open", circle_id=pair(client, path, a, b))["id"]
    gone = post(client, path, d, "join", target_id=str(uuid4()))
    assert client.post(
        "/v1/lounge/blocks", headers=b, json={"user_id": user_of(c)},
    ).status_code == 200
    assert groups(client, path, c) == []
    refused = post(client, path, c, "join", target_id=user_of(a))
    assert refused.status_code == gone.status_code == 409
    assert refused.json() == gone.json()
    assert "block" not in refused.text.lower()
    # A third person sees the circle as it is, and the others keep talking.
    assert groups(client, path, d)[0]["member_ids"] == [user_of(a), user_of(b)]
    assert read(client, path, a)["id"] == key


def test_a_crowded_circle_can_split_and_the_person_asked_still_chooses(client, floor):
    path, host, a, b, c, d = floor
    key = change(client, path, host, "open", circle_id=pair(client, path, host, a))["id"]
    for guest in (b, c, d):
        key = change(client, path, guest, "join", target_id=user_of(host))["id"]
    assert len(read(client, path, a)["member_ids"]) == 5
    denied(post(client, path, c, "split", circle_id=key, target_id=user_of(c)))
    aside = change(client, path, c, "split", circle_id=key, target_id=user_of(d))
    assert aside["member_ids"] == [user_of(c)] and aside["pending_id"] == user_of(d)
    asked = read(client, path, d)
    # Still talking to the others until they decide.
    assert len(asked["member_ids"]) == 4 and asked["offer"]["host_id"] == user_of(c)
    for other in (a, b, host):
        assert not read(client, path, other)["offer"]
        denied(post(client, path, other, "accept", offer_id=asked["offer"]["id"]))
    moved = change(client, path, d, "accept", offer_id=asked["offer"]["id"])
    assert moved["member_ids"] == [user_of(c), user_of(d)] and not moved["open"]
    assert {tuple(g["member_ids"]) for g in groups(client, path, host)} == {
        (user_of(host), user_of(a), user_of(b)), (user_of(c), user_of(d)),
    }


def test_declining_a_split_leaves_you_where_you_were(client, floor):
    path, host, a, b, *_ = floor
    key = pair(client, path, host, b, pair(client, path, host, a))
    change(client, path, a, "split", circle_id=key, target_id=user_of(b))
    offer = read(client, path, b)["offer"]["id"]
    change(client, path, b, "decline", offer_id=offer)
    stayed = read(client, path, b)
    assert stayed["member_ids"] == [user_of(host), user_of(b)] and not stayed["offer"]


def test_an_open_circle_talks_on_the_floor_and_closing_it_ends_every_voice(client, floor, provider):
    path, host, a, b, *_ = floor
    outside = connect(client, path, host)
    key = pair(client, path, a, b)
    private = join_voice(client, path, a, key)
    opened = change(client, path, a, "open", circle_id=key)["id"]
    # More people can hear it now, so nobody's private microphone is carried across.
    assert private in provider
    assert peers(client, path, a, private[1]) is None
    denied(request(client, path, a, circle_id=opened))
    talking = connect(client, path, a)
    assert talking[0] == outside[0]
    # Nearby guests hear it. Someone across the room does not.
    heard = {"user_id": user_of(a), "voice_id": talking[1]}
    assert heard in peers(client, path, host, outside[1])
    assert peers(client, path, host, outside[1], x=-16) == []
    # Walking in and out of an open circle does not interrupt anyone.
    assert pulse(client, path, host, voice_id=outside[1]).status_code == 200
    joined = change(client, path, host, "join", target_id=user_of(a))["id"]
    assert outside not in provider and talking not in provider
    assert heard in peers(client, path, host, outside[1])
    change(client, path, a, "close", circle_id=joined)
    assert outside in provider and talking in provider
    assert peers(client, path, host, outside[1]) is None


def goes(client, path, database, who, how, host):
    """One guest stops being there, in each way that happens at a real party."""
    if how == "phone locks":
        with database.begin() as session:
            entry = session.get(PartyPresence, (path.split("/")[-1], user_of(who)))
            entry.seen_at -= 11
            if entry.voice_seen_at:
                entry.voice_seen_at -= 11
    elif how == "goes home":
        assert client.post(path + "/leave", headers=who).status_code == 200
    else:
        assert client.delete(path + "/members/" + user_of(who), headers=host).status_code == 200


@pytest.mark.parametrize("how", ["phone locks", "goes home", "is removed"])
@pytest.mark.parametrize("leader", [True, False])
@pytest.mark.parametrize("is_open", [True, False])
def test_one_person_going_leaves_the_others_talking(
    client, floor, database, provider, how, leader, is_open,
):
    path, host, a, b, c, d = floor
    key = pair(client, path, a, b)
    if is_open:
        key = change(client, path, a, "open", circle_id=key)["id"]
        for guest in (c, d):
            key = change(client, path, guest, "join", target_id=user_of(a))["id"]
    else:
        for guest in (c, d):
            key = pair(client, path, a, guest, key)
    send(client, path, b, key, "Before you went")
    voices = {
        who: connect(client, path, guest) if is_open else join_voice(client, path, guest, key)
        for who, guest in {"a": a, "b": b, "c": c, "d": d}.items()
    }
    gone, left = (a, [b, c, d]) if leader else (c, [a, b, d])
    goes(client, path, database, gone, how, host)

    # Each looks again by themselves, as their own devices do, and they all see the same circle.
    seen = [read(client, path, who) for who in left]
    assert {circle["id"] for circle in seen} == {seen[0]["id"]} and seen[0]["id"] not in (None, key)
    for circle in seen:
        # The one who has been there longest hosts, and it stays as open or private as it was.
        assert circle["member_ids"] == [user_of(who) for who in left]
        assert circle["host_id"] == user_of(left[0]) and circle["open"] is is_open
        assert not circle["notes"]
    assert groups(client, path, host) == [{
        "host_id": user_of(left[0]), "member_ids": [user_of(who) for who in left], "open": is_open,
    }]
    # It works like any other circle from here.
    send(client, path, left[1], seen[0]["id"], "Still here")
    assert read(client, path, left[2])["notes"][0]["text"] == "Still here"
    named = {"a": a, "b": b, "c": c, "d": d}
    stay = [name for name, who in named.items() if who in left]
    if is_open:
        # The same people nearby can hear them, so nobody's voice is interrupted.
        assert not any(voices[name] in provider for name in stay)
        assert peers(client, path, named[stay[0]], voices[stay[0]][1])
    else:
        # The old private line is closed for everyone. Whoever went cannot listen on it.
        assert all(voices[name] in provider for name in stay)
        denied(request(client, path, left[0], circle_id=key))
        assert join_voice(client, path, left[0], seen[0]["id"])[0] != voices["b"][0]


def test_a_returning_guest_is_not_put_back_in_the_circle_they_dropped_out_of(
    client, floor, database,
):
    path, host, a, b, c, _ = floor
    key = pair(client, path, a, c, pair(client, path, a, b))
    goes(client, path, database, a, "phone locks", host)
    mended = read(client, path, b)
    assert mended["member_ids"] == [user_of(b), user_of(c)]
    empty(read(client, path, a))
    denied(post(client, path, a, "send", circle_id=key, text="Hello again"))
    assert read(client, path, c)["id"] == mended["id"]


def test_two_people_left_apart_by_a_block_are_not_put_back_together(client, floor, database):
    path, host, a, b, c, d = floor
    key = pair(client, path, a, b)
    for guest in (c, d):
        key = pair(client, path, a, guest, key)
    assert client.post(
        "/v1/lounge/blocks", headers=b, json={"user_id": user_of(c)},
    ).status_code == 200
    goes(client, path, database, d, "phone locks", host)
    for who in (a, b, c):
        empty(read(client, path, who))
    assert groups(client, path, host) == []


def test_mending_a_circle_checks_again_who_may_be_together(client, floor, database):
    path, host, a, b, c, d = floor
    key = pair(client, path, a, b)
    for guest in (c, d):
        key = pair(client, path, a, guest, key)
    # A block that reached the database by itself, without ending the circle on its way.
    with database.begin() as session:
        session.add(LoungeBlock(blocker_id=user_of(b), blocked_id=user_of(c)))
    goes(client, path, database, d, "phone locks", host)
    empty(read(client, path, a))
    with database.begin() as session:
        room = path.split("/")[-1]
        rows = [session.get(PartyPresence, (room, user_of(who))) for who in (a, b, c)]
        assert not any(row.circle_id or row.circle_state for row in rows)


def test_blocking_someone_outside_an_open_circle_cuts_your_voice_from_them_at_once(
    client, floor, provider,
):
    path, host, a, b, c, d = floor
    key = change(client, path, a, "open", circle_id=pair(client, path, a, b))["id"]
    speaking, listening, friend = [connect(client, path, who) for who in (a, c, b)]
    assert not provider
    assert client.post(
        "/v1/lounge/blocks", headers=a, json={"user_id": user_of(c)},
    ).status_code == 200
    # On the open floor the person who blocks is disconnected. Being in an open circle is no different.
    assert provider == [speaking]
    assert read(client, path, b)["id"] == key == read(client, path, a)["id"]
    assert {"user_id": user_of(b), "voice_id": friend[1]} in peers(client, path, c, listening[1])
    # A private line the other person was never on is left alone.
    private = pair(client, path, host, d)
    line = join_voice(client, path, host, private)
    assert client.post(
        "/v1/lounge/blocks", headers=d, json={"user_id": user_of(c)},
    ).status_code == 200
    assert line not in provider
