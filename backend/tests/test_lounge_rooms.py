"""The lounge over HTTP: the flag, tickets and instances, the table directory,
who is here, chat bubbles, blocks, reports and zone moderation."""

import re
import time
from collections import Counter
from datetime import UTC, datetime
from typing import get_args

import pytest
from fastapi.testclient import TestClient
from room_helpers import create, linked_player, player, require_isolated, user_of
from sqlalchemy import delete, select, update

from app.db import sessions
from app.lounge.schemas import CheerInput
from app.lounge.service import LoungeService
from app.lounge.toys import toy_result
from app.main import app
from app.models import (
    LoungeBan,
    LoungeMessage,
    LoungeReport,
    LoungeTicket,
    Match,
    Member,
    Message,
    Profile,
    Room,
)
from app.rooms.schemas import REACTIONS
from app.rooms.service import RoomService
from app.settings import settings

ZONES = "/v1/lounge/zones"
SALON = ZONES + "/salon"


@pytest.fixture
def client():
    require_isolated()
    # Each test starts with an empty lounge in this disposable database.
    with sessions()() as db, db.begin():
        for model in (LoungeTicket, LoungeBan, LoungeReport, LoungeMessage):
            db.execute(delete(model))
        db.execute(update(Room).values(listed_at=None, lounge_spot=None, watchable=True))
    with TestClient(app) as client:
        yield client


@pytest.fixture
def flag(monkeypatch):
    config = settings()

    def set_flag(mode="everyone", owner="", allow=()):
        monkeypatch.setattr(config, "lounge_access", mode)
        monkeypatch.setattr(config, "lounge_owner_id", owner)
        monkeypatch.setattr(config, "lounge_allow_list", list(allow))

    set_flag()
    return set_flag


@pytest.fixture
def unlimited(monkeypatch):
    monkeypatch.setattr(LoungeService, "_rate", lambda *args, **kwargs: None)
    monkeypatch.setattr(RoomService, "_rate", lambda *args, **kwargs: None)


def named(client, headers, name="Ada", avatar=3):
    response = client.put("/v1/profile", headers=headers, json={"name": name, "avatar": avatar})
    assert response.status_code == 200, response.text
    return headers


def visitor(client, name="Ada", linked=False, avatar=3):
    return named(client, linked_player(client) if linked else player(client), name, avatar)


def ticket(user_id):
    with sessions()() as db:
        return db.get(LoungeTicket, user_id)


def expire(user_id):
    with sessions()() as db, db.begin():
        db.execute(update(LoungeTicket).where(LoungeTicket.user_id == user_id)
                   .values(expires_at=time.time() - 1))


def salon(client, headers):
    zones = client.get(ZONES, headers=headers)
    assert zones.status_code == 200, zones.text
    return next(z for z in zones.json()["zones"] if z["id"] == "salon")


def test_flag_modes_gate_entry(client, flag):
    owner, friend, stranger = visitor(client, "Owner", True), visitor(client, "Friend"), visitor(client, "Stranger")
    owner_id, friend_id = user_of(owner), user_of(friend)
    assert client.get(ZONES).status_code == 401
    flag("off", owner_id, [friend_id])
    for headers in (owner, friend, stranger):
        assert salon(client, headers)["may_enter"] is False
        refused = client.post(SALON + "/enter", headers=headers)
        assert refused.status_code == 403 and refused.json()["detail"] == "The lounge isn't open to you yet."
    flag("owner", owner_id, [friend_id])
    assert [client.post(SALON + "/enter", headers=h).status_code for h in (owner, friend, stranger)] == [200, 403, 403]
    flag("allow-list", owner_id, [friend_id])
    assert [client.post(SALON + "/enter", headers=h).status_code for h in (owner, friend, stranger)] == [200, 200, 403]
    assert client.get(SALON + "/tables", headers=stranger).status_code == 403
    flag("everyone")
    # Guests may enter.
    assert client.post(SALON + "/enter", headers=stranger).status_code == 200
    assert client.post(ZONES + "/attic/enter", headers=stranger).status_code == 404


def test_enter_fills_the_fullest_copy_below_the_soft_cap(client, flag, unlimited, monkeypatch):
    monkeypatch.setattr("app.lounge.zones.SOFT_CAPACITY", 2)
    people = [visitor(client, f"P{i}") for i in range(5)]
    first = client.post(SALON + "/enter", headers=people[0]).json()
    assert first["topic"] == "lounge:salon:1" and first["instance"] == 1
    assert first["inbox"] == f"lounge:salon:1:to:{user_of(people[0])}"
    assert 290 < first["expires_at"] - time.time() <= 300 and first["renew_after"] == 120
    assert first["profile"] == {"id": user_of(people[0]), "name": "P0", "avatar": 3, "frame": None,
                                "photo": None}
    instances = [first["instance"]] + [
        client.post(SALON + "/enter", headers=h).json()["instance"] for h in people[1:4]
    ]
    # The first copy fills to the soft cap before the second opens.
    assert instances == [1, 1, 2, 2]
    # Entering again keeps your instance; it never counts you twice.
    assert client.post(SALON + "/enter", headers=people[2]).json()["instance"] == 2
    assert salon(client, people[0])["people"] == 4
    assert client.post(SALON + "/leave", headers=people[0]).status_code == 204
    assert client.post(SALON + "/enter", headers=people[4]).json()["instance"] == 1
    # Every copy at the soft cap: a new copy opens.
    late = visitor(client, "Late")
    assert client.post(SALON + "/enter", headers=late).json()["instance"] == 3
    # Copies 1 and 2 hold two each, copy 3 one: with a higher soft cap the fullest
    # open copy (the lowest number on a tie) wins over the emptier one.
    monkeypatch.setattr("app.lounge.zones.SOFT_CAPACITY", 3)
    assert client.post(SALON + "/enter", headers=visitor(client, "Fourth")).json()["instance"] == 1
    # An expired ticket frees its place.
    expire(user_of(people[1]))
    assert salon(client, late)["people"] == 5


def test_renew_leave_and_expiry(client, flag):
    guest = player(client)
    refused = client.post(SALON + "/enter", headers=guest)
    assert refused.status_code == 409 and "display name" in refused.json()["detail"]
    named(client, guest)
    me = user_of(guest)
    assert client.post(SALON + "/renew", headers=guest).status_code == 409
    entered = client.post(SALON + "/enter", headers=guest).json()
    renewed = client.post(SALON + "/renew", headers=guest)
    assert renewed.status_code == 200 and renewed.json()["expires_at"] >= entered["expires_at"]
    assert renewed.json()["topic"] == entered["topic"]
    expire(me)
    lapsed = client.post(SALON + "/renew", headers=guest)
    assert lapsed.status_code == 409 and lapsed.json()["detail"] == "Your lounge pass has expired. Enter the zone again."
    assert client.post(SALON + "/enter", headers=guest).status_code == 200
    assert client.post(SALON + "/leave", headers=guest).status_code == 204
    assert ticket(me) is None
    assert client.post(SALON + "/leave", headers=guest).status_code == 204
    assert client.post(SALON + "/renew", headers=guest).status_code == 409
    # Closing the lounge refuses the renewal and removes the ticket on the server.
    assert client.post(SALON + "/enter", headers=guest).status_code == 200
    flag("off")
    assert client.post(SALON + "/renew", headers=guest).status_code == 403
    assert ticket(me) is None


def test_zone_moderation_kick_and_ban(client, flag, event_caplog):
    owner = visitor(client, "Owner", True)
    flag("everyone", user_of(owner))
    rude = visitor(client, "Rude Name")
    rude_id = user_of(rude)
    caplog = event_caplog
    assert client.post(SALON + "/enter", headers=rude).status_code == 200
    body = {"user_id": rude_id}
    assert client.post(SALON + "/kick", headers=rude, json={"user_id": user_of(owner)}).status_code == 403
    kicked = client.post(SALON + "/kick", headers=owner, json=body)
    assert kicked.status_code == 200 and kicked.json() == {"zone": "salon", "user_id": rude_id, "removed": 1}
    # The ticket is gone, so the Realtime policy refuses the next check; renewing fails too.
    assert ticket(rude_id) is None
    assert client.post(SALON + "/renew", headers=rude).status_code == 409
    # A kick is not a ban: they may come back.
    assert client.post(SALON + "/enter", headers=rude).status_code == 200
    banned = client.post(SALON + "/bans", headers=owner, json={**body, "reason": "abuse", "minutes": 60})
    assert banned.status_code == 200 and banned.json()["removed"] == 1
    assert 3500 < banned.json()["expires_at"] - time.time() <= 3600
    assert ticket(rude_id) is None
    refused = client.post(SALON + "/enter", headers=rude)
    assert refused.status_code == 403 and refused.json()["detail"] == "You can't enter this zone."
    zone = salon(client, rude)
    assert zone["may_enter"] is False and zone["banned"] is True
    assert abs(zone["banned_until"] - banned.json()["expires_at"]) < 1
    # Only the banned person learns of their ban; nobody else sees it on their zone.
    assert salon(client, owner)["banned"] is False and salon(client, owner)["banned_until"] is None
    assert client.get(SALON + "/tables", headers=rude).status_code == 403
    # The moderator's list of bans in force, with the note; nobody else may read it.
    assert client.get(SALON + "/bans", headers=rude).status_code == 403
    listed = client.get(SALON + "/bans", headers=owner).json()
    assert listed["zone"] == "salon" and [(b["user_id"], b["name"], b["reason"]) for b in listed["bans"]] == [
        (rude_id, "Rude Name", "abuse")]
    # A timed ban lifts by itself.
    with sessions()() as db, db.begin():
        db.execute(update(LoungeBan).where(LoungeBan.user_id == rude_id).values(expires_at=time.time() - 1))
    assert client.post(SALON + "/enter", headers=rude).status_code == 200
    # An open-ended ban lasts until lifted.
    assert client.post(SALON + "/bans", headers=owner, json=body).json()["expires_at"] is None
    assert client.post(SALON + "/enter", headers=rude).status_code == 403
    assert salon(client, rude)["banned"] is True and salon(client, rude)["banned_until"] is None
    assert client.delete(f"{SALON}/bans/{rude_id}", headers=rude).status_code == 403
    assert client.delete(f"{SALON}/bans/{rude_id}", headers=owner).status_code == 204
    assert client.get(SALON + "/bans", headers=owner).json()["bans"] == []
    assert salon(client, rude)["banned"] is False
    assert client.post(SALON + "/enter", headers=rude).status_code == 200
    assert client.post(SALON + "/bans", headers=owner, json={"user_id": user_of(owner)}).status_code == 422
    assert client.post(SALON + "/bans", headers=rude, json={"user_id": user_of(owner)}).status_code == 403
    # Counts and reasons are logged; never names or ids.
    lines = [r.getMessage() for r in caplog.records if r.getMessage().startswith("games.lounge.")]
    assert {"games.lounge.kick zone=salon removed=1", "games.lounge.refused zone=salon reason=banned",
            "games.lounge.ban zone=salon timed=True", "games.lounge.enter zone=salon"} <= set(lines)
    assert not any("Rude" in line or rude_id in line for line in lines)


def tables(client, headers):
    response = client.get(SALON + "/tables", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()["tables"]


def listing(client, headers, room, listed=True):
    return client.post(f"/v1/rooms/{room['id']}/listing", headers=headers, json={"listed": listed})


def test_listing_and_the_table_directory(client, flag):
    host = linked_player(client)
    guest_host = player(client)
    viewer = visitor(client, "Viewer")
    listed = create(client, host, "uno", 3)
    hidden = create(client, host, "rummy", 2)
    off_zone = create(client, host, "four-in-a-row", 2)
    guest_room = create(client, guest_host, "uno", 2)
    solo = client.post("/v1/rooms", headers=host, json={"name": "Host", "game_id": "tarot", "capacity": 1}).json()
    assert tables(client, viewer) == []
    refused = listing(client, guest_host, guest_room)
    assert refused.status_code == 403 and "Google" in refused.json()["detail"]
    friend = player(client)
    joined = client.post("/v1/rooms/join", headers=friend, json={"invite": listed["code"], "name": "Secret Friend"})
    assert joined.status_code == 200
    assert listing(client, friend, listed).status_code == 403
    assert listing(client, viewer, listed).status_code == 404
    assert listing(client, host, solo).status_code == 409
    assert listing(client, host, off_zone).json()["zone"] == "garden"
    garden = client.get(ZONES + "/garden/tables", headers=viewer).json()["tables"]
    assert [t["code"] for t in garden] == [off_zone["code"]]
    done = listing(client, host, listed)
    assert done.status_code == 200 and done.json() == {"room_id": listed["id"], "listed": True, "zone": "salon", "watchable": True}
    # Members can see their room is listed; the field is absent when it is not.
    assert client.get(f"/v1/rooms/{listed['id']}", headers=friend).json()["listed"] is True
    assert "listed" not in client.get(f"/v1/rooms/{hidden['id']}", headers=host).json()
    directory = tables(client, viewer)
    assert [t["code"] for t in directory] == [listed["code"]]
    table = directory[0]
    assert set(table) == {"code", "name", "game_id", "seats_taken", "seats_total", "status", "host_name", "listed_at", "spot", "watchable"}
    # Rooms listed the old way take the first free table, by the doorway.
    assert (table["spot"], table["watchable"]) == ("t3", True)
    assert (table["game_id"], table["seats_taken"], table["seats_total"], table["status"], table["host_name"]) == (
        "uno", 2, 3, "open", "Host")
    # Nothing about any other member, and nothing about unlisted rooms.
    text = str(directory)
    assert "Secret Friend" not in text and hidden["code"] not in text and listed["id"] not in text
    # A listed table that starts shows as playing.
    for headers in (host, friend):
        client.put(f"/v1/rooms/{listed['id']}/ready", headers=headers, json={"ready": True})
    assert client.post(f"/v1/rooms/{listed['id']}/start", headers=host).status_code == 200
    assert tables(client, viewer)[0]["status"] == "playing"
    # Unlisting needs no Google link and hides it at once.
    assert listing(client, host, listed, False).json()["listed"] is False
    assert tables(client, viewer) == []
    # Closing the lounge to the host stops new listings, and a closed room drops out.
    assert listing(client, host, hidden).status_code == 200
    flag("off")
    assert listing(client, host, listed).status_code == 403
    flag("everyone")
    assert client.post(f"/v1/rooms/{hidden['id']}/leave", headers=host).status_code == 200
    assert tables(client, viewer) == []


def test_host_change_and_zone_ban_hide_a_listing(client, flag):
    owner = visitor(client, "Owner", True)
    flag("everyone", user_of(owner))
    host, friend, viewer = linked_player(client), player(client), visitor(client, "Viewer")
    room = create(client, host, "uno", 2)
    client.post("/v1/rooms/join", headers=friend, json={"invite": room["code"], "name": "Friend"})
    assert listing(client, host, room).status_code == 200
    assert len(tables(client, viewer)) == 1
    # The host banned from the zone takes their tables out of its directory.
    client.post(SALON + "/bans", headers=owner, json={"user_id": user_of(host)})
    assert tables(client, viewer) == []
    client.delete(f"{SALON}/bans/{user_of(host)}", headers=owner)
    assert len(tables(client, viewer)) == 1
    # A new host starts unlisted.
    assert client.post(f"/v1/rooms/{room['id']}/leave", headers=host).json()["owner_id"] == user_of(friend)
    assert tables(client, viewer) == []


def test_a_table_shows_the_match_it_just_finished(client, flag, unlimited, monkeypatch):
    host = with_pass(client, visitor(client, "Host", True))
    friend = visitor(client, "Friend")
    viewer = with_pass(client, visitor(client, "Viewer"))
    room = start(client, host, "t3", capacity=2).json()["room"]
    assert client.post("/v1/rooms/join", headers=friend, json={"invite": room["code"], "name": "Friend"}).status_code == 200
    for headers in (host, friend):
        client.put(f"/v1/rooms/{room['id']}/ready", headers=headers, json={"ready": True})
    assert client.post(f"/v1/rooms/{room['id']}/start", headers=host).status_code == 200
    # While the game is on there is no result.
    assert "result" not in tables(client, viewer)[0]

    def finish(result):
        with sessions()() as db, db.begin():
            match_id = db.get(Room, room["id"]).match_id
            db.execute(update(Match).where(Match.id == match_id).values(result=result))
            db.execute(update(Room).where(Room.id == room["id"]).values(status="finished"))

    finish({"winners": [user_of(friend)], "scores": {}})
    (table,) = tables(client, viewer)
    assert table["status"] == "open" and table["result"] == {"winners": ["Friend"]}
    # A match with no winner still says it just finished.
    finish({"winners": [], "scores": {}})
    assert tables(client, viewer)[0]["result"] == {"winners": []}
    # Never for an abandoned match, a table nobody may watch, an 18+ room, or a winner in a block.
    finish({"abandoned": True, "winners": [], "scores": {}})
    assert "result" not in tables(client, viewer)[0]
    finish({"winners": [user_of(friend)], "scores": {}})
    client.post(f"/v1/rooms/{room['id']}/watching", headers=host, json={"allowed": False})
    assert "result" not in tables(client, viewer)[0]
    client.post(f"/v1/rooms/{room['id']}/watching", headers=host, json={"allowed": True})
    assert client.post("/v1/lounge/blocks", headers=friend, json={"user_id": user_of(viewer)}).status_code == 200
    assert "result" not in tables(client, viewer)[0]
    assert tables(client, host)[0]["result"] == {"winners": ["Friend"]}
    monkeypatch.setattr("app.lounge.service.adult_room", lambda *args: True)
    assert "result" not in tables(client, host)[0]


def test_cheering_from_the_rail(client, flag, unlimited):
    host = with_pass(client, visitor(client, "Host", True))
    friend = visitor(client, "Friend")
    fan = with_pass(client, visitor(client, "Fan"))
    room = start(client, host, "t3", capacity=2).json()["room"]
    assert client.post("/v1/rooms/join", headers=friend, json={"invite": room["code"], "name": "Friend"}).status_code == 200
    for headers in (host, friend):
        client.put(f"/v1/rooms/{room['id']}/ready", headers=headers, json={"ready": True})
    assert client.post(f"/v1/rooms/{room['id']}/start", headers=host).status_code == 200
    before = client.get(f"/v1/rooms/{room['id']}", headers=host).json()
    assert "cheers" not in before

    sent = client.post(f"{SALON}/tables/t3/cheers", headers=fan, json={"emoji": "🎉"})
    assert sent.status_code == 204, sent.text
    seen = client.get(f"/v1/rooms/{room['id']}", headers=host).json()
    (cheer,) = seen["cheers"]
    # It names nobody, bumps the revision so players refresh, and is not chat.
    assert set(cheer) == {"id", "emoji"} and cheer["emoji"] == "🎉"
    assert seen["revision"] == before["revision"] + 1
    assert all(m["kind"] != "cheer" for m in seen["messages"])
    # The rail sees it too.
    assert client.get(f"{SALON}/tables/t3/screen", headers=fan).json()["cheers"] == [cheer]

    # Only the six reactions; players use their chat; the same gates as watching.
    assert client.post(f"{SALON}/tables/t3/cheers", headers=fan, json={"emoji": "💩"}).status_code == 422
    assert client.post(f"{SALON}/tables/t3/cheers", headers=fan, json={"emoji": "🎉", "x": 1}).status_code == 422
    playing = client.post(f"{SALON}/tables/t3/cheers", headers=with_pass(client, host), json={"emoji": "👏"})
    assert playing.status_code == 409 and playing.json()["detail"] == "You're at this table. Use its chat instead."
    assert client.post(f"{SALON}/tables/t2/cheers", headers=fan, json={"emoji": "👏"}).status_code == 404
    assert client.post(f"{SALON}/tables/t3/cheers", headers=visitor(client, "Nopass"), json={"emoji": "👏"}).status_code == 409

    # A block either way keeps a fan's cheers from that player.
    assert client.post("/v1/lounge/blocks", headers=friend, json={"user_id": user_of(fan)}).status_code == 200
    assert client.post(f"{SALON}/tables/t3/cheers", headers=fan, json={"emoji": "🔥"}).status_code == 204
    assert "cheers" not in client.get(f"/v1/rooms/{room['id']}", headers=friend).json()
    assert [c["emoji"] for c in client.get(f"/v1/rooms/{room['id']}", headers=host).json()["cheers"]] == ["🎉", "🔥"]

    # The host's switch stops cheers with the view; cheers fade from the views after a few seconds.
    client.post(f"/v1/rooms/{room['id']}/watching", headers=host, json={"allowed": False})
    assert client.post(f"{SALON}/tables/t3/cheers", headers=fan, json={"emoji": "👏"}).status_code == 403
    with sessions()() as db, db.begin():
        db.execute(update(Message).where(Message.room_id == room["id"]).values(created_at=time.time() - 60))
    assert "cheers" not in client.get(f"/v1/rooms/{room['id']}", headers=host).json()


def test_cheers_match_the_room_reactions():
    assert set(get_args(CheerInput.model_fields["emoji"].annotation)) == set(REACTIONS)


def test_blocks(client, flag, unlimited):
    me, other = visitor(client, "Me"), visitor(client, "Other", avatar=5)
    other_id = user_of(other)
    assert client.get("/v1/lounge/blocks", headers=me).json() == {"blocks": []}
    added = client.post("/v1/lounge/blocks", headers=me, json={"user_id": other_id})
    assert added.status_code == 200
    (block,) = added.json()["blocks"]
    assert (block["user_id"], block["name"], block["avatar"]) == (other_id, "Other", 5)
    assert len(client.post("/v1/lounge/blocks", headers=me, json={"user_id": other_id}).json()["blocks"]) == 1
    assert client.get("/v1/lounge/blocks", headers=other).json() == {"blocks": []}
    assert client.post("/v1/lounge/blocks", headers=me, json={"user_id": user_of(me)}).status_code == 422
    assert client.post("/v1/lounge/blocks", headers=me, json={"user_id": "bot:" + "a" * 32}).status_code == 422
    unknown = "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b"
    assert client.post("/v1/lounge/blocks", headers=me, json={"user_id": unknown}).status_code == 404
    assert client.delete(f"/v1/lounge/blocks/{other_id}", headers=me).json() == {"blocks": []}
    assert client.delete(f"/v1/lounge/blocks/{other_id}", headers=me).status_code == 200


def report(client, headers, **body):
    return client.post("/v1/lounge/reports", headers=headers, json={"reason": "harassment", **body})


def test_reports(client, flag, unlimited, event_caplog):
    owner = visitor(client, "Owner", True)
    flag("everyone", user_of(owner))
    reporter, target = visitor(client, "Reporter", True), visitor(client, "Target")
    target_id = user_of(target)
    caplog = event_caplog
    guest = visitor(client, "Guest")
    refused = report(client, guest, user_id=target_id, zone="salon")
    assert refused.status_code == 403 and "Google" in refused.json()["detail"]
    seen = [{"user_id": target_id, "body": f"rude words {i}", "sent_at": 1000.0 + i} for i in range(20)]
    sent = report(client, reporter, user_id=target_id, zone="salon", note=" said things ", messages=seen)
    assert sent.status_code == 201, sent.text
    assert report(client, reporter, user_id=target_id, zone="salon", messages=seen + seen[:1]).status_code == 422
    assert report(client, reporter, user_id=target_id, zone="salon", note="x" * 501).status_code == 422
    assert report(client, reporter, user_id=target_id).status_code == 422
    assert report(client, reporter, user_id=user_of(reporter), zone="salon").status_code == 422
    assert report(client, reporter, user_id=target_id, zone="attic").status_code == 404
    # A room report stores the room's own last messages, whatever the client sends.
    room = create(client, target, "uno", 2)
    outsider = report(client, reporter, user_id=target_id, room_id=room["id"])
    assert outsider.status_code == 404
    client.post("/v1/rooms/join", headers=reporter, json={"invite": room["code"], "name": "Reporter"})
    for i in range(22):
        client.post(f"/v1/rooms/{room['id']}/chat", headers=target if i % 2 else reporter,
                    json={"body": f"line {i}", "kind": "message"})
    stranger = visitor(client, "Stranger")
    assert report(client, reporter, user_id=user_of(stranger), room_id=room["id"]).status_code == 404
    in_room = report(client, reporter, user_id=target_id, room_id=room["id"], reason="spam",
                     messages=[{"user_id": target_id, "body": "invented", "sent_at": 1.0}])
    assert in_room.status_code == 201
    with sessions()() as db:
        saved = db.get(LoungeReport, in_room.json()["id"])
        assert saved.zone is None and saved.room_id == room["id"]
        assert [m["body"] for m in saved.context] == [f"line {i}" for i in range(2, 22)]
        first = db.get(LoungeReport, sent.json()["id"])
        assert first.note == "said things" and len(first.context) == 20
    # Owner-readable only.
    assert client.get("/v1/lounge/reports", headers=reporter).status_code == 403
    listed = client.get("/v1/lounge/reports", headers=owner).json()["reports"]
    assert [r["id"] for r in listed[:2]] == [in_room.json()["id"], sent.json()["id"]]
    # Names are the profiles' current ones (creating the room renamed the target).
    with sessions()() as db:
        now_named = db.get(Profile, target_id).name
    assert {(r["reporter_name"], r["target_name"]) for r in listed[:2]} == {("Reporter", now_named)}
    lines = [r.getMessage() for r in caplog.records if r.getMessage().startswith("games.lounge.report")]
    assert lines and set(lines) <= {"games.lounge.report place=zone reason=harassment",
                                     "games.lounge.report place=room reason=spam"}


def test_lounge_writes_are_rate_limited(client, flag, monkeypatch):
    # The limiter counts in fixed one-minute windows; freeze the clock so a burst
    # never straddles two windows (which let a 31st request through).
    frozen = time.time()
    monkeypatch.setattr(time, "time", lambda: frozen)
    person = visitor(client, "Busy")
    codes = [client.post(SALON + "/enter", headers=person).status_code for _ in range(31)]
    assert codes[:30] == [200] * 30 and codes[30] == 429
    other = visitor(client, "Other")
    blocks = [client.post("/v1/lounge/blocks", headers=person, json={"user_id": user_of(other)}).status_code
              for _ in range(31)]
    assert blocks[-1] == 429
    # Ten reports an hour per reporter; a refused attempt spends one too.
    reporter = visitor(client, "Reporter", True)
    assert report(client, reporter, user_id=user_of(reporter), zone="salon").status_code == 422
    sent = [report(client, reporter, user_id=user_of(other), zone="salon").status_code for _ in range(10)]
    assert sent == [201] * 9 + [429]
    with sessions()() as db:
        assert len(db.scalars(select(LoungeReport).where(LoungeReport.reporter_id == user_of(reporter))).all()) == 9


def entered(client, headers):
    response = client.post(SALON + "/enter", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def say(client, headers, body):
    return client.post(SALON + "/say", headers=headers, json={"body": body})


def names(client, headers):
    response = client.get(SALON + "/people", headers=headers)
    assert response.status_code == 200, response.text
    return [person["name"] for person in response.json()["people"]]


def test_people_lists_the_instance_without_blocked_people(client, flag, unlimited, monkeypatch):
    owner = visitor(client, "Owner", True)
    flag("everyone", user_of(owner))
    monkeypatch.setattr("app.lounge.zones.SOFT_CAPACITY", 3)
    ada, ben, cy = visitor(client, "Ada"), visitor(client, "Ben", avatar=1), visitor(client, "Cy")
    assert client.get(SALON + "/people", headers=ada).status_code == 409
    for headers in (ada, ben, cy):
        entered(client, headers)
    assert entered(client, visitor(client, "Elsewhere"))["instance"] == 2
    listed = client.get(SALON + "/people", headers=ada).json()
    assert (listed["zone"], listed["instance"], listed["moderator"]) == ("salon", 1, False)
    assert [p["name"] for p in listed["people"]] == ["Ada", "Ben", "Cy"]
    assert listed["people"][1] == {"id": user_of(ben), "name": "Ben", "avatar": 1, "frame": None,
                                   "photo": None}
    # A block hides both people from each other, whoever blocked.
    assert client.post("/v1/lounge/blocks", headers=ada, json={"user_id": user_of(ben)}).status_code == 200
    assert names(client, ada) == ["Ada", "Cy"]
    assert names(client, ben) == ["Ben", "Cy"]
    assert names(client, cy) == ["Ada", "Ben", "Cy"]
    assert entered(client, owner)["instance"] == 2
    assert client.get(SALON + "/people", headers=owner).json()["moderator"] is True
    flag("off")
    assert client.get(SALON + "/people", headers=ada).status_code == 403


def test_say_reaches_only_people_without_a_block(client, flag, unlimited, monkeypatch):
    monkeypatch.setattr("app.lounge.zones.SOFT_CAPACITY", 4)
    ada, ben, cy, dee = (visitor(client, name) for name in ("Ada", "Ben", "Cy", "Dee"))
    assert say(client, ada, "hello").status_code == 409  # No ticket yet.
    for headers in (ada, ben, cy, dee):
        entered(client, headers)
    assert entered(client, visitor(client, "Far"))["instance"] == 2
    client.post("/v1/lounge/blocks", headers=cy, json={"user_id": user_of(ada)})
    client.post("/v1/lounge/blocks", headers=ada, json={"user_id": user_of(dee)})
    sent = say(client, ada, "  Anyone   for Uno? ")
    assert sent.status_code == 200, sent.text
    message = sent.json()["message"]
    assert (message["zone"], message["instance"], message["user_id"], message["body"]) == (
        "salon", 1, user_of(ada), "Anyone for Uno?")
    # Locally there is no Realtime, so the response names who may receive it: never the
    # speaker, Cy (who blocked Ada), Dee (whom Ada blocked) or anyone in another copy.
    assert sent.json()["relay_to"] == [user_of(ben)]
    from_cy = say(client, cy, "hi").json()
    assert sorted(from_cy["relay_to"]) == sorted([user_of(ben), user_of(dee)])


def test_say_rules(client, flag):
    ada = visitor(client, "Ada")
    entered(client, ada)
    for body, detail in [
        ("x" * 141, "140 characters"),
        ("line\nbreak", "control characters"),
        ("see example.com", "a link"),
        ("   ", "Write something"),
    ]:
        refused = say(client, ada, body)
        assert refused.status_code == 422 and detail in refused.text, (body, refused.text)
    assert say(client, ada, "x" * 140).status_code == 200
    assert say(client, ada, "Good game").status_code == 200
    repeat = say(client, ada, "good   GAME")
    assert repeat.status_code == 409 and repeat.json()["detail"] == "You just said that."
    with sessions()() as db, db.begin():
        db.execute(update(LoungeMessage).values(sent_at=LoungeMessage.sent_at - 61))
    assert say(client, ada, "Good game").status_code == 200
    # Eight bubbles in 20 seconds (a refused repeat counts too); the next waits.
    codes = [say(client, ada, f"line {i}").status_code for i in range(10)]
    assert codes[:4] == [200] * 4 and 429 in codes
    flag("off")
    assert say(client, visitor(client, "Late"), "hi").status_code == 403


def test_an_emote_may_repeat_but_still_counts_toward_the_limit(client, flag):
    ada = visitor(client, "Ada")
    entered(client, ada)
    # The emote tray's fixed set: waving twice in a row is fine.
    assert say(client, ada, "/wave").status_code == 200
    assert say(client, ada, "/wave").status_code == 200
    # Anything else that looks like a command is ordinary chat and keeps the repeat rule.
    assert say(client, ada, "/shout").status_code == 200
    assert say(client, ada, "/shout").status_code == 409
    codes = [say(client, ada, "/cheer").status_code for _ in range(8)]
    assert 429 in codes


def test_local_emotes_repeat_only_in_their_destination(client, flag):
    who = with_pass(client, visitor(client))
    assert say(client, who, "/koi").status_code == 200
    assert say(client, who, "/koi").status_code == 409
    path = ZONES + "/garden"
    assert client.post(path + "/enter", headers=who).status_code == 200
    for _ in range(2):
        result = client.post(path + "/say", headers=who, json={"body": "/koi"})
        assert result.status_code == 200 and result.json()["message"]["body"] == "/koi"


def test_a_photo_call_and_its_answers_may_repeat(client, flag, unlimited):
    """The photo booth (house-party B9): two photos in a row send the same words twice."""
    ada = visitor(client, "Ada")
    entered(client, ada)
    first = say(client, ada, "/photo")
    assert first.status_code == 200 and first.json()["message"]["body"] == "/photo"
    assert say(client, ada, "/photo").status_code == 200
    call = first.json()["message"]["id"]
    for answer in (f"/join-photo {call}", f"/leave-photo {call}"):
        assert say(client, ada, answer).status_code == 200
        again = say(client, ada, answer)
        assert again.status_code == 200 and again.json()["message"]["body"] == answer
    # Only an exact answer is exempt: other words that start the same keep the repeat rule.
    assert say(client, ada, "/join-photo now").status_code == 200
    assert say(client, ada, "/join-photo now").status_code == 409


def test_toys_draw_their_result_on_the_server(client, flag, unlimited):
    ada = visitor(client, "Ada")
    entered(client, ada)
    rolls = set()
    for _ in range(60):
        # Whatever follows the command is ignored: nobody picks their own number.
        said = say(client, ada, "/roll 6")
        assert said.status_code == 200, said.text
        body = said.json()["message"]["body"]
        assert re.fullmatch(r"/roll [1-6]", body)
        rolls.add(body)
    assert len(rolls) > 1
    assert say(client, ada, "/flip").json()["message"]["body"] in {"/flip heads", "/flip tails"}
    card = say(client, ada, "/DRAW the ace").json()["message"]["body"]
    assert re.fullmatch(r"/draw (?:[2-9]|10|[JQKA])[SHDC]", card)
    # A word that only starts like a toy is ordinary chat.
    assert say(client, ada, "/rollercoaster").json()["message"]["body"] == "/rollercoaster"


def test_toy_results_are_fair_and_well_formed(monkeypatch):
    assert toy_result("hello") is None and toy_result("") is None
    faces = Counter(toy_result("/roll") for _ in range(3000))
    assert set(faces) == {f"/roll {n}" for n in range(1, 7)}
    assert min(faces.values()) > 350
    cards = {toy_result("/draw") for _ in range(4000)}
    assert len(cards) == 52


def test_say_broadcasts_to_each_inbox_where_realtime_exists(client, flag, unlimited, monkeypatch):
    sent: list[tuple[list[str], str, dict]] = []
    monkeypatch.setattr("app.lounge.repository.LoungeRepository.realtime", lambda self: True)
    monkeypatch.setattr(
        "app.lounge.repository.LoungeRepository.broadcast",
        lambda self, topics, event, payload: sent.append((topics, event, payload)),
    )
    ada, ben = visitor(client, "Ada"), visitor(client, "Ben")
    ticket_ada, ticket_ben = entered(client, ada), entered(client, ben)
    response = say(client, ada, "Hi Ben").json()
    assert response["relay_to"] is None
    ((topics, event, payload),) = sent
    assert topics == [ticket_ben["inbox"]] and event == "say"
    assert ticket_ada["inbox"] not in topics
    assert payload == {"id": response["message"]["id"], "userId": user_of(ada), "body": "Hi Ben",
                       "sentAt": response["message"]["sent_at"]}


def test_chat_buffer_is_bounded_and_feeds_zone_reports(client, flag, unlimited):
    reporter, target = visitor(client, "Reporter", True), visitor(client, "Target")
    entered(client, reporter)
    entered(client, target)
    for i in range(25):
        assert say(client, target, f"rude {i}").status_code == 200
    with sessions()() as db:
        kept = db.scalars(select(LoungeMessage.body).order_by(LoungeMessage.sent_at)).all()
    assert kept == [f"rude {i}" for i in range(5, 25)]
    # A report from inside the zone keeps the server's copy, not what the client sends,
    # even after the reporter blocked the target.
    client.post("/v1/lounge/blocks", headers=reporter, json={"user_id": user_of(target)})
    sent = report(client, reporter, user_id=user_of(target), zone="salon",
                  messages=[{"user_id": user_of(target), "body": "invented", "sent_at": 1.0}])
    assert sent.status_code == 201
    with sessions()() as db:
        saved = db.get(LoungeReport, sent.json()["id"])
        assert [m["body"] for m in saved.context] == [f"rude {i}" for i in range(5, 25)]
        assert {m["user_id"] for m in saved.context} == {user_of(target)}
    # Nothing older than an hour is kept anywhere.
    with sessions()() as db, db.begin():
        db.execute(update(LoungeMessage).values(sent_at=time.time() - 3700))
    assert say(client, target, "fresh").status_code == 200
    with sessions()() as db:
        assert db.scalars(select(LoungeMessage.body)).all() == ["fresh"]


# Tables you start games at, and watching them (docs/LOUNGE_PARTY_PLAN.md, phase 1)
def start(client, headers, table, game="uno", capacity=4, name="Host"):
    return client.post(
        f"{SALON}/tables/{table}/start", headers=headers,
        json={"name": name, "avatar": 1, "game_id": game, "capacity": capacity, "room_name": "At the table"},
    )


def with_pass(client, headers):
    response = client.post(SALON + "/enter", headers=headers)
    assert response.status_code == 200, response.text
    return headers


def test_start_a_game_at_a_table(client, flag, unlimited):
    host = with_pass(client, visitor(client, "Host", True))
    other = with_pass(client, visitor(client, "Other", True))
    guest = with_pass(client, visitor(client, "Guest"))
    viewer = visitor(client, "Viewer")
    started = start(client, host, "t6")
    assert started.status_code == 201, started.text
    body = started.json()
    assert (body["zone"], body["spot"], body["room"]["game_id"], body["room"]["listed"]) == ("salon", "t6", "uno", True)
    code = body["room"]["code"]
    # The room keeps the table it was started at; a room listed the old way takes the
    # first free table in the zone's order.
    old_way = create(client, other, "rummy", 2)
    assert listing(client, other, old_way).status_code == 200
    spots = {t["code"]: t["spot"] for t in tables(client, viewer)}
    assert spots == {code: "t6", old_way["code"]: "t3"}
    # A held table refuses another start; so does the table an old-way room took.
    for table in ("t6", "t3"):
        taken = start(client, other, table)
        assert taken.status_code == 409 and taken.json()["detail"] == "Someone just started a game at this table."
    # Refusals: guests, no pass, too many seats, a game from elsewhere, an unknown table.
    refused = start(client, guest, "t2")
    assert refused.status_code == 403 and "Google" in refused.json()["detail"]
    assert start(client, visitor(client, "Nopass", True), "t2").status_code == 409
    assert start(client, other, "t6", capacity=5).status_code in (409, 422)
    too_many = start(client, other, "t4", capacity=5)
    assert too_many.status_code == 422 and too_many.json()["detail"] == "This table has 4 cushions."
    assert start(client, other, "t2", game="four-in-a-row", capacity=2).status_code == 422
    assert start(client, other, "t2", game="tarot", capacity=1).status_code == 422
    assert start(client, other, "t9").status_code == 404
    flag("off")
    assert start(client, other, "t2").status_code == 403
    flag("everyone")
    # Unlisting frees the table and forgets it; closing does too.
    room_id = body["room"]["id"]
    assert listing(client, host, {"id": room_id}, False).status_code == 200
    with sessions()() as db:
        assert db.get(Room, room_id).lounge_spot is None
    assert start(client, other, "t6").status_code == 201
    assert client.post(f"/v1/rooms/{old_way['id']}/leave", headers=other).status_code == 200
    assert start(client, host, "t3", game="rummy", capacity=2).status_code == 201


def test_two_starts_at_one_table_make_one_room(client, flag, unlimited):
    from concurrent.futures import ThreadPoolExecutor

    hosts = [with_pass(client, visitor(client, f"Racer {i}", True)) for i in range(2)]
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda headers: start(client, headers, "t2"), hosts))
    assert sorted(r.status_code for r in results) == [201, 409]
    assert [t["spot"] for t in tables(client, visitor(client, "Viewer"))] == ["t2"]


def test_a_quiet_table_is_free_again(client, flag, unlimited):
    host = with_pass(client, visitor(client, "Host", True))
    room = start(client, host, "t3").json()["room"]
    viewer = visitor(client, "Viewer")
    assert [t["spot"] for t in tables(client, viewer)] == ["t3"]
    # The host mingling in the lounge keeps the table even when the room page is shut.
    long_ago = time.time() - 3600
    with sessions()() as db, db.begin():
        db.execute(update(Room).where(Room.id == room["id"]).values(created_at=long_ago))
        db.execute(update(Member).where(Member.room_id == room["id"]).values(seen_at=long_ago))
    assert [t["spot"] for t in tables(client, viewer)] == ["t3"]
    # Gone from the lounge too: the room is quiet, drops out, and the table is free.
    assert client.post(SALON + "/leave", headers=host).status_code == 204
    assert tables(client, viewer) == []
    assert start(client, with_pass(client, visitor(client, "Next", True)), "t3").status_code == 201


def test_watching_a_table(client, flag, unlimited, monkeypatch):
    host = with_pass(client, visitor(client, "Host", True))
    friend = visitor(client, "Friend")
    watcher = with_pass(client, visitor(client, "Watcher"))
    room = start(client, host, "t3", capacity=2).json()["room"]
    assert client.post("/v1/rooms/join", headers=friend, json={"invite": room["code"], "name": "Friend"}).status_code == 200
    for headers in (host, friend):
        client.put(f"/v1/rooms/{room['id']}/ready", headers=headers, json={"ready": True})
    assert client.post(f"/v1/rooms/{room['id']}/start", headers=host).status_code == 200
    seen = client.get(f"{SALON}/tables/t3/screen", headers=watcher)
    assert seen.status_code == 200, seen.text
    # Exactly the big screen's public projection: no hand, no controls.
    big_screen = client.get(f"/v1/rooms/{room['id']}/screen", headers=host).json()
    assert seen.json()["game"] == big_screen["game"] and seen.json()["status"] == "playing"
    assert {m["name"] for m in seen.json()["members"]} == {"Host", "Friend"}
    # Nobody at a table, no pass, and the host's switch.
    assert client.get(f"{SALON}/tables/t2/screen", headers=watcher).status_code == 404
    assert client.get(f"{SALON}/tables/t3/screen", headers=visitor(client, "Nopass")).status_code == 409
    assert client.post(f"/v1/rooms/{room['id']}/watching", headers=friend, json={"allowed": False}).status_code == 403
    off = client.post(f"/v1/rooms/{room['id']}/watching", headers=host, json={"allowed": False})
    assert off.status_code == 200 and off.json()["watchable"] is False
    assert client.get(f"/v1/rooms/{room['id']}", headers=host).json()["watching_off"] is True
    assert tables(client, watcher)[0]["watchable"] is False
    refused = client.get(f"{SALON}/tables/t3/screen", headers=watcher)
    assert refused.status_code == 403 and refused.json()["detail"] == "The host doesn't allow watching this table."
    client.post(f"/v1/rooms/{room['id']}/watching", headers=host, json={"allowed": True})
    assert "watching_off" not in client.get(f"/v1/rooms/{room['id']}", headers=host).json()
    # 18+ tables are never watchable.
    monkeypatch.setattr("app.lounge.service.adult_room", lambda *args: True)
    adult = client.get(f"{SALON}/tables/t3/screen", headers=watcher)
    assert adult.status_code == 403 and adult.json()["detail"] == "This table is for adults only."


def test_switching_zones_moves_the_pass_and_separates_chat_reports_and_guestbooks(client, flag):
    garden = ZONES + "/garden"
    host, ben, cy = visitor(client, "Host", True), visitor(client, "Ben"), visitor(client, "Cy")
    for headers in (host, ben):
        with_pass(client, headers)
    today = datetime.now(UTC).date().isoformat()
    line = {"body": "The salon", "day": today}
    signed = client.put(SALON + "/guestbook", headers=host, json=line).json()
    assert say(client, ben, "In the salon").json()["relay_to"] == [user_of(host)]
    assert client.post(garden + "/enter", headers=cy).status_code == 200
    moved = client.post(garden + "/enter", headers=host).json()
    assert moved["topic"] == "lounge:garden:1"
    assert moved["inbox"] == f"lounge:garden:1:to:{user_of(host)}"
    # A late leave must not destroy a newer pass. A stale tab must not auto-reenter.
    assert client.post(SALON + "/leave", headers=host).status_code == 204
    assert client.post(SALON + "/renew", headers=host).status_code == 403
    assert client.get(SALON + "/people", headers=host).status_code == 403
    assert client.get(SALON + "/guestbook", headers=host).status_code == 403
    assert say(client, host, "Old tab").status_code == 403
    assert report(client, host, user_id=user_of(ben), zone="salon").status_code == 403
    assert client.post(garden + "/renew", headers=host).status_code == 200
    assert names(client, ben) == ["Ben"]
    assert say(client, ben, "Anyone there?").json()["relay_to"] == []
    assert client.get(garden + "/guestbook", headers=host).json()["own"] is None
    assert client.delete(f"{garden}/guestbook/{signed['id']}", headers=host).status_code == 404
    response = client.post(garden + "/say", headers=cy, json={"body": "In the garden"})
    assert response.json()["relay_to"] == [user_of(host)]
    sent = report(client, host, user_id=user_of(cy), zone="garden")
    with sessions()() as db:
        saved = db.get(LoungeReport, sent.json()["id"])
        assert saved.zone == "garden"
        assert [m["body"] for m in saved.context] == ["In the garden"]
    counts = {z["id"]: z["people"] for z in client.get(ZONES, headers=host).json()["zones"]}
    assert counts == {"salon": 1, "garden": 2} | dict.fromkeys(
        ("terrace", "reef", "stars", "dunes", "frat", "beach", "fair", "lodge"), 0,
    )


def test_concurrent_first_visits_keep_exactly_one_destination(client, flag):
    from concurrent.futures import ThreadPoolExecutor

    who = visitor(client)
    paths = [ZONES + "/reef", ZONES + "/stars"]
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda path: client.post(path + "/enter", headers=who), paths))
    assert [r.status_code for r in results] == [200, 200]
    assert sorted(client.post(path + "/renew", headers=who).status_code for path in paths) == [200, 403]


def test_zone_bans_do_not_cancel_other_passes(client, flag):
    owner = visitor(client, "Owner", True)
    flag("everyone", user_of(owner))
    who = with_pass(client, visitor(client, "Guest"))
    path = ZONES + "/stars"
    banned = client.post(path + "/bans", headers=owner, json={"user_id": user_of(who)})
    assert banned.json()["removed"] == 0
    assert client.post(path + "/enter", headers=who).status_code == 403
    assert client.post(SALON + "/renew", headers=who).status_code == 200
    zones = client.get(ZONES, headers=who).json()["zones"]
    assert [z["id"] for z in zones if not z["may_enter"]] == ["stars"]


@pytest.mark.parametrize(("zone", "game", "count"), [
    ("garden", "four-in-a-row", 2),
    ("terrace", "two-truths", 3),
    ("reef", "gem-market", 3),
    ("stars", "word-agents", 5),
])
def test_start_join_and_watch_in_each_destination(client, flag, zone, game, count):
    # Each table has its own audience even when the public id t5 is the same.
    host = visitor(client, "Host", True)
    watcher = with_pass(client, visitor(client, "Watcher"))
    salon_room = start(client, with_pass(client, visitor(client, "Ada", True)), "t5").json()["room"]
    path = f"{ZONES}/{zone}"
    assert client.post(path + "/enter", headers=host).status_code == 200
    payload = {"game_id": game, "capacity": count, "name": "Host"}
    started = client.post(f"{path}/tables/t5/start", headers=host, json=payload)
    assert started.status_code == 201, started.text
    room = started.json()["room"]
    assert room["listed"] and room["capacity"] == count
    assert [t["code"] for t in tables(client, watcher)] == [salon_room["code"]]
    seen = client.get(path + "/tables", headers=watcher).json()["tables"]
    assert [(t["spot"], t["code"]) for t in seen] == [("t5", room["code"])]
    assert client.get(path + "/tables/t5/screen", headers=watcher).status_code == 403
    assert client.post(path + "/enter", headers=watcher).status_code == 200
    for seat in range(1, count):
        joined = client.post("/v1/rooms/join", headers=player(client),
                             json={"invite": room["code"], "name": f"Friend {seat}"})
        assert joined.status_code == 200
    assert client.post(f"/v1/rooms/{room['id']}/start", headers=host).status_code == 200
    screen = client.get(path + "/tables/t5/screen", headers=watcher)
    assert screen.status_code == 200
    assert screen.json()["game_id"] == game and screen.json()["status"] == "playing"
    assert screen.json()["game"] == client.get(
        f"/v1/rooms/{room['id']}/screen", headers=host
    ).json()["game"]


def test_adult_edition_on_the_terrace_never_offers_watching(client, flag):
    path = ZONES + "/terrace"
    host = visitor(client, "Host", True)
    watcher = visitor(client, "Watcher")
    for who in (host, watcher):
        assert client.post(path + "/enter", headers=who).status_code == 200
    started = client.post(f"{path}/tables/t3/start", headers=host, json={
        "game_id": "truth-or-dare", "capacity": 3, "name": "Host",
        "settings": {"adults_only": True},
    })
    assert started.status_code == 201
    (table,) = client.get(path + "/tables", headers=watcher).json()["tables"]
    assert table["watchable"] is False
    assert client.get(path + "/tables/t3/screen", headers=watcher).status_code == 403


def test_switching_games_keeps_a_table_only_for_the_same_audience(client, flag):
    host = with_pass(client, visitor(client, "Host", True))
    room = start(client, host, "t6").json()["room"]
    path = f"/v1/rooms/{room['id']}/settings"
    same = client.put(path, headers=host, json={"game_id": "bluff", "capacity": 4})
    assert same.json()["listed"] is True
    assert tables(client, host)[0]["spot"] == "t6"
    moved = client.put(path, headers=host, json={"game_id": "mancala", "capacity": 2})
    assert moved.status_code == 200 and "listed" not in moved.json()
    with sessions()() as db:
        stored = db.get(Room, room["id"])
        assert stored.listed_at is None and stored.lounge_spot is None
    assert tables(client, host) == []
    assert client.get(ZONES + "/garden/tables", headers=host).json()["tables"] == []
    assert listing(client, host, room).json()["zone"] == "garden"
    assert client.get(ZONES + "/garden/tables", headers=host).json()["tables"][0]["spot"] == "t3"


@pytest.mark.parametrize("old_spot", [None, "t3"])
def test_legacy_salon_listing_cannot_grant_an_unrequested_audience(client, flag, old_spot):
    host = linked_player(client)
    room = create(client, host, "mancala", 2)
    # Before destinations, changing from a listed card game could leave these dormant fields.
    with sessions()() as db, db.begin():
        db.execute(update(Room).where(Room.id == room["id"])
                   .values(listed_at=time.time(), lounge_spot=old_spot))
    path = ZONES + "/garden/tables"
    assert client.get(path, headers=host).json()["tables"] == []
    assert "listed" not in client.get(f"/v1/rooms/{room['id']}", headers=host).json()
    assert listing(client, host, room).json()["listed"]
    assert client.get(path, headers=host).json()["tables"][0]["code"] == room["code"]
