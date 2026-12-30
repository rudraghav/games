"""Private party API journeys with a disposable in-memory database.

These cover the real authentication, rate limiter, routes, services and repositories
without TCP. SQLite's single connection cannot verify PostgreSQL locking, migrations
or RLS. Those checks belong to the isolated PostgreSQL suites.
"""

import secrets
import time
from typing import get_args
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from room_helpers import create, linked_player, player, user_of
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.friends import router as friend_routes
from app.lounge import router as lounge_routes
from app.main import app
from app.models import Base, LoungeBan, LoungeTicket, Member, Room
from app.rooms import router as room_routes
from app.rooms.party_types import PartyZone
from app.settings import settings


@pytest.fixture
def database(monkeypatch):
    # Never inherit a real database, third-party authentication or a signing secret.
    config = settings()
    monkeypatch.setattr(config, "database_url", "sqlite://")
    monkeypatch.setattr(config, "app_env", "development")
    monkeypatch.setattr(config, "app_secret", secrets.token_hex(32))
    monkeypatch.setattr(config, "dev_auth_enabled", True)
    monkeypatch.setattr(config, "lounge_access", "everyone")
    monkeypatch.setattr(config, "party_voice_enabled", False)
    monkeypatch.setattr(config, "push_private_key", "")
    for key in ("livekit_api_secret", "livekit_api_key", "livekit_url"):
        monkeypatch.setattr(config, key, "")
    engine = create_engine(
        "sqlite://",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
        execution_options={"schema_translate_map": {"games": None}},
    )

    @event.listens_for(engine, "connect")
    def sqlite_functions(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")
        connection.create_function("char_length", 1, len)
        # No concurrent transactions in this fixture. Let the real uniqueness check run.
        connection.create_function("pg_try_advisory_xact_lock", 1, lambda _: 1)
        connection.create_function("pg_advisory_xact_lock", 1, lambda _: 1)

    sessions = sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(room_routes, "sessions", lambda: sessions)
    monkeypatch.setattr(lounge_routes, "sessions", lambda: sessions)
    monkeypatch.setattr(friend_routes, "sessions", lambda: sessions)
    try:
        Base.metadata.create_all(engine)
        yield sessions
    finally:
        engine.dispose()


@pytest.fixture
def client(database):
    with TestClient(app) as client:
        yield client


@pytest.fixture
def house(client):
    host = linked_player(client)
    room = create(client, host, capacity=4)
    return host, room, f"/v1/rooms/{room['id']}"


def join(client, headers, invite, name="Guest"):
    return client.post("/v1/rooms/join", headers=headers, json={"invite": invite, "name": name})


def configure(client, path, headers, zone="garden", *, locked=False):
    return client.put(path + "/party", headers=headers, json={"zone": zone, "locked": locked})


def pulse(client, path, headers, **overrides):
    return client.post(
        path + "/party/pulse", headers=headers,
        json={"zone": "garden", "x": 3, "z": 0.5, **overrides},
    )


def people(response):
    assert response.status_code == 200
    assert response.headers["cache-control"] == "private, no-store"
    data = response.json()
    # This allowlist excludes even the public table, room code, private invite and chat.
    assert set(data) == {
        "zone", "owner_id", "revision", "people", "voice_available", "voice_peers", "tables",
        "beat_ms", "circle", "deck", "spaces", "elsewhere",
        "house", "house_table", "runs", "runs_available", "circles", "question",
    }
    assert data["circles"] == [] and data["question"] is None
    # One space, no doors: nobody is anywhere else.
    assert data["spaces"] == [] and data["elsewhere"] == []
    assert data["house"] == [] and data["house_table"] is None
    assert data["runs"] == [] and data["runs_available"] is False
    assert type(data["beat_ms"]) is int and 0 <= data["beat_ms"] < 8000
    assert data["tables"][0]["slot"] == 0
    assert data["voice_available"] is False
    assert data["voice_peers"] is None
    for person in data["people"]:
        assert set(person) == {
            "id", "name", "avatar", "frame", "photo", "x", "z", "held", "cue", "cue_id", "dance",
            "cue_for_you",
        }
    return {person["id"]: person for person in data["people"]}


def test_host_opens_a_room_without_ever_listing_it(client, house, database):
    host, room, path = house
    guest = player(client)
    assert configure(client, path, guest).status_code == 404
    assert pulse(client, path, host).status_code == 409
    assert join(client, guest, room["code"]).status_code == 200
    assert configure(client, path, guest).status_code == 403
    assert configure(client, path, host, "unknown").status_code == 422
    current = client.get(path, headers=host).json()
    opened = configure(client, path, host)
    assert opened.status_code == 200
    assert opened.json()["party_zone"] == "garden" and not opened.json().get("party_locked", False)
    assert opened.json()["revision"] == current["revision"] + 1
    assert configure(client, path, host).json()["revision"] == opened.json()["revision"]
    assert set(people(pulse(client, path, guest))) == {user_of(guest)}
    assert client.post(path + "/listing", headers=host, json={"listed": True}).status_code == 409
    with database() as db:
        assert db.get(Room, room["id"]).listed_at is None
        assert db.scalar(select(LoungeTicket)) is None
    # Switching off the party never lists the room. The two audiences are mutually exclusive.
    ended = configure(client, path, host, None, locked=True).json()
    assert ended.get("party_zone") is None and not ended.get("party_locked", False)
    assert pulse(client, path, guest).status_code == 409
    assert client.post(path + "/listing", headers=host, json={"listed": True}).status_code == 200
    assert configure(client, path, host).status_code == 409


def test_create_party_is_atomic_and_cannot_be_combined_with_public_table_start(client, database):
    host = linked_player(client)
    data = {"name": "Host", "game_id": "uno", "capacity": 4, "party_zone": "stars"}
    assert client.post("/v1/rooms", headers=player(client), json=data).status_code == 403
    assert client.post("/v1/rooms", headers=host, json={**data, "party_zone": "bad"}).status_code == 422
    result = client.post("/v1/rooms", headers=host, json=data)
    assert result.status_code == 201
    room = result.json()
    assert room["party_zone"] == "stars" and not room.get("party_locked", False)
    salon = "/v1/lounge/zones/salon"
    assert client.post(salon + "/enter", headers=host, json={}).status_code == 200
    assert client.post(salon + "/tables/t3/start", headers=host, json=data).status_code == 409
    with database() as db:
        assert list(db.scalars(select(Room.id))) == [room["id"]]
        assert db.get(Room, room["id"]).listed_at is None


def test_anonymous_hosts_and_private_solo_tables_cannot_start_a_party(client):
    anonymous = player(client)
    ordinary = create(client, anonymous)
    assert configure(client, "/v1/rooms/" + ordinary["id"], anonymous).status_code == 403
    host = linked_player(client)
    data = {"name": "Host", "game_id": "tarot", "capacity": 1}
    assert client.post(
        "/v1/rooms", headers=host, json={**data, "party_zone": "stars"},
    ).status_code == 409
    solo = client.post("/v1/rooms", headers=host, json=data)
    assert solo.status_code == 201
    assert configure(client, "/v1/rooms/" + solo.json()["id"], host).status_code == 409


def test_locked_door_applies_to_codes_links_and_invitation_acceptance(client, house):
    host, room, path = house
    current, newcomer = player(client), linked_player(client)
    assert join(client, current, room["code"]).status_code == 200
    assert client.put("/v1/profile", headers=newcomer, json={"name": "Mira"}).status_code == 200
    handle = {"username": "mirastar"}
    assert client.put("/v1/profile/username", headers=newcomer, json=handle).status_code == 200
    assert client.post(path + "/invites", headers=host, json=handle).status_code == 200
    accept = f"/v1/invitations/{room['id']}/accept"
    assert configure(client, path, host, locked=True).json()["party_locked"] is True
    assert join(client, current, room["code"]).status_code == 200
    assert pulse(client, path, current).status_code == 200
    assert join(client, newcomer, room["code"]).status_code == 409
    assert join(client, newcomer, room["invite_token"]).status_code == 409
    assert client.post(accept, headers=newcomer).status_code == 409
    assert pulse(client, path, newcomer).status_code == 404
    assert client.post(path + "/invite", headers=host).status_code == 200
    assert configure(client, path, host).status_code == 200
    # A rotated credential remains revoked even after unlocking.
    for old in [room["code"], room["invite_token"]]:
        assert join(client, player(client), old).status_code == 404
    assert client.post(accept, headers=newcomer).status_code == 200
    assert pulse(client, path, newcomer).status_code == 200


def test_removed_guests_do_not_reappear_until_they_rejoin_and_walk_in(client, house):
    host, room, path = house
    guest = player(client)
    uid = user_of(guest)
    assert configure(client, path, host).status_code == 200
    assert join(client, guest, room["code"]).status_code == 200
    assert uid in people(pulse(client, path, guest, cue="cheer"))
    for remove in ("leave", "kick", "ban"):
        if remove == "leave":
            removed = client.post(path + "/leave", headers=guest)
        else:
            removed = client.delete(
                f"{path}/members/{uid}", headers=host, params={"ban": remove == "ban"},
            )
        assert removed.status_code == 200
        assert pulse(client, path, guest).status_code == 404
        assert uid not in people(pulse(client, path, host))
        if remove == "ban":
            assert join(client, guest, room["code"]).status_code == 403
            break
        assert join(client, guest, room["code"]).status_code == 200
        assert uid not in people(pulse(client, path, host))
        assert people(pulse(client, path, guest))[uid]["cue"] is None
        assert pulse(client, path, guest, cue="cheer").status_code == 200


def test_host_transfer_preserves_the_locked_door_and_reassigns_the_call(client, house):
    host, room, path = house
    guest = player(client)
    assert join(client, guest, room["code"]).status_code == 200
    assert configure(client, path, host, locked=True).status_code == 200
    assert pulse(client, path, guest, cue="gather").status_code == 403
    assert pulse(client, path, host, cue="gather").status_code == 200
    assert client.post(path + "/leave", headers=host).status_code == 200
    assert pulse(client, path, host).status_code == 404
    assert join(client, host, room["code"]).status_code == 409
    transfer = pulse(client, path, guest, cue="gather")
    assert set(people(transfer)) == {user_of(guest)}
    assert transfer.json()["owner_id"] == user_of(guest)
    assert configure(client, path, guest, "terrace").status_code == 403
    assert configure(client, path, guest, locked=False).status_code == 200
    assert configure(client, path, guest, None).status_code == 200


def test_active_game_pulses_carry_no_table_state_or_invites_and_never_advance_play(client, house):
    host, room, path = house
    guest = player(client)
    assert join(client, guest, room["code"]).status_code == 200
    assert configure(client, path, host, locked=True).status_code == 200
    started = client.post(path + "/start", headers=host)
    assert started.status_code == 200
    before = started.json()
    assert before["status"] == "playing" and before["match_version"] == 1
    assert pulse(client, path, host, cue="gather").status_code == 200
    reply = pulse(client, path, guest, x=-2.75, z=3, held="chai", cue="wave", dance="spin")
    people_by_id = people(reply)
    assert set(people_by_id) == {user_of(host), user_of(guest)}
    guest_data = people_by_id[user_of(guest)]
    assert (guest_data["x"], guest_data["z"], guest_data["held"]) == (-2.75, 3, "chai")
    assert guest_data["name"] == "Guest" and guest_data["cue"] == "wave"
    assert guest_data["dance"] == "spin"
    assert reply.json()["revision"] == before["revision"]
    after = client.get(path, headers=host).json()
    for key in ("revision", "match_id", "match_version", "party_zone", "party_locked"):
        assert before[key] == after[key]
    screen = client.get(path + "/screen", headers=host)
    assert screen.status_code == 200
    for state in (after, screen.json()):
        assert {"people", "dance", "beat_ms"}.isdisjoint(state)


def test_switching_space_and_game_preserves_membership_but_resets_location(client, house):
    host, room, path = house
    guest = player(client)
    assert join(client, guest, room["code"]).status_code == 200
    assert configure(client, path, host).status_code == 200
    first = pulse(client, path, guest, cue="landmark")
    uid = user_of(guest)
    cue = people(first)[uid]["cue_id"]
    assert cue
    assert configure(client, path, host, locked=True).status_code == 200
    assert people(pulse(client, path, host))[uid]["cue_id"] == cue
    changed = client.put(
        path + "/settings", headers=host, json={"game_id": "four-in-a-row", "capacity": 2},
    )
    assert changed.status_code == 200
    assert changed.json()["party_zone"] == "garden" and changed.json()["party_locked"]
    assert configure(client, path, host, "terrace", locked=True).status_code == 200
    assert pulse(client, path, guest).status_code == 409
    assert set(people(pulse(client, path, host, zone="terrace"))) == {user_of(host)}
    assert configure(client, path, host, "reef").status_code == 200
    assert people(pulse(client, path, guest, zone="reef"))[uid]["cue"] is None
    assert configure(client, path, host, None).status_code == 200
    assert configure(client, path, host, "reef").status_code == 200
    assert set(people(pulse(client, path, host, zone="reef"))) == {user_of(host)}


def test_same_destination_in_two_rooms_never_mixes_guests(client, house):
    host, room, path = house
    guest = player(client)
    other = create(client, host)
    second = "/v1/rooms/" + other["id"]
    assert join(client, guest, room["code"]).status_code == 200
    for target in (path, second):
        assert configure(client, target, host).status_code == 200
    assert pulse(client, path, guest).status_code == 200
    assert pulse(client, second, guest).status_code == 404
    assert pulse(client, path, host, x=1, cue="gather").status_code == 200
    other_party = people(pulse(client, second, host, x=-3))
    assert set(other_party) == {user_of(host)}
    assert other_party[user_of(host)]["cue"] is None
    first_party = people(pulse(client, path, guest))
    assert first_party[user_of(host)]["x"] == 1
    assert first_party[user_of(host)]["cue"] == "gather"


@pytest.mark.parametrize("zone", get_args(PartyZone))
def test_dance_replaces_only_the_pose_and_leaves_wave_intact(client, house, zone):
    host, room, path = house
    guest = player(client)
    assert join(client, guest, room["code"]).status_code == 200
    assert configure(client, path, host, zone).status_code == 200
    uid = user_of(guest)
    first = people(pulse(client, path, guest, zone=zone, dance="sway", cue="wave"))[uid]
    assert first["dance"] == "sway" and first["cue_id"]
    for update in ({"dance": "bounce"}, {"dance": None}, {"dance": "spin"}, {}):
        assert pulse(client, path, guest, zone=zone, **update).status_code == 200
        visible = people(pulse(client, path, host, zone=zone))
        assert visible[uid]["dance"] == update.get("dance")
        assert visible[uid]["cue_id"] == first["cue_id"]
        assert visible[user_of(host)]["dance"] is None


def test_dance_clock_wraps_for_late_arrivals_and_expires_with_the_guest(
    client, house, monkeypatch,
):
    host, room, path = house
    guest = player(client)
    assert configure(client, path, host).status_code == 200
    assert join(client, guest, room["code"]).status_code == 200
    uid = user_of(guest)
    # Exact binary fractions on either side of the eight-second boundary.
    now = (int(time.time()) // 8 + 1) * 8 - 0.125
    monkeypatch.setattr(time, "time", lambda: now)
    response = pulse(client, path, guest, dance="spin", cue="wave")
    assert response.json()["beat_ms"] == 7875
    now += 0.25
    late = pulse(client, path, host)
    assert late.json()["beat_ms"] == 125
    assert people(late)[uid]["dance"] == "spin"
    now += 5
    still_here = people(pulse(client, path, host))[uid]
    assert still_here["dance"] == "spin" and still_here["cue"] is None
    now += 4.75
    assert uid not in people(pulse(client, path, host))
    assert people(pulse(client, path, guest))[uid]["dance"] is None


def test_cue_expiry_position_expiry_and_per_member_rate_limit(client, house, monkeypatch):
    host, room, path = house
    guest = player(client)
    assert join(client, guest, room["code"]).status_code == 200
    assert configure(client, path, host).status_code == 200
    uid = user_of(guest)
    now = time.time()
    monkeypatch.setattr(time, "time", lambda: now)
    first = people(pulse(client, path, guest, cue="cheer"))[uid]["cue_id"]
    second = people(pulse(client, path, guest, cue="cheer"))[uid]["cue_id"]
    assert first and second and first != second
    now += 2
    assert people(pulse(client, path, guest, held="coffee"))[uid]["cue_id"] == second
    now += 3
    expired = people(pulse(client, path, host))[uid]
    assert expired["cue"] is None and expired["cue_id"] is None
    assert expired["held"] == "coffee"
    now += 7
    assert uid not in people(pulse(client, path, host))
    # Begin in a fresh bucket. A user's own burst does not block a peer or a lock change.
    now += 60
    for _ in range(66):
        assert pulse(client, path, guest).status_code == 200
    assert pulse(client, path, guest).status_code == 429
    assert pulse(client, path, host).status_code == 200
    assert configure(client, path, host, locked=True).status_code == 200
    now += 60
    assert pulse(client, path, guest).status_code == 200


def test_invalid_pulses_cannot_impersonate_guests_or_carry_arbitrary_data(client, house):
    host, _, path = house
    assert configure(client, path, host).status_code == 200
    assert pulse(client, path, {}).status_code == 401
    for bad in [
        {"x": 32.01}, {"z": -23.01}, {"x": True}, {"x": "NaN"}, {"held": "unknown"},
        {"cue": "custom words"}, {"user_id": str(uuid4())}, {"cue_id": str(uuid4())},
        {"zone": "garden:0"}, {"owner_id": user_of(host)},
        {"dance": "custom"}, {"dance": True}, {"dance": {"step": "spin"}}, {"beat_ms": 123},
        # On the big maps, but outside this room.
        {"x": 18.01}, {"z": -12.01},
    ]:
        assert pulse(client, path, host, **bad).status_code == 422
    assert people(pulse(client, path, host))[user_of(host)]["cue"] is None
    assert configure(client, path, host, "beach").status_code == 200
    assert pulse(client, path, host, zone="beach", x=-31.5, z=22).status_code == 200
    assert pulse(client, path, host, zone="beach", x=-31.5, z=-23.01).status_code == 422


def test_blocks_are_bidirectional_and_the_host_can_exclude_a_guest(client, house):
    host, room, path = house
    a, b = player(client), player(client)
    assert configure(client, path, host).status_code == 200
    for who, name in [(a, "Asha"), (b, "Ben")]:
        assert join(client, who, room["code"], name).status_code == 200
        assert pulse(client, path, who, dance="bounce").status_code == 200
    assert people(pulse(client, path, host))[user_of(a)]["dance"] == "bounce"
    assert client.post(
        "/v1/lounge/blocks", headers=a, json={"user_id": user_of(b)},
    ).status_code == 200
    assert user_of(a) not in people(pulse(client, path, b, dance="spin"))
    assert user_of(b) not in people(pulse(client, path, a, dance="bounce"))
    assert len(people(pulse(client, path, host))) == 3
    assert client.post(
        "/v1/lounge/blocks", headers=host, json={"user_id": user_of(a)},
    ).status_code == 200
    assert pulse(client, path, a).status_code == 403
    assert user_of(a) not in people(pulse(client, path, host))
    assert client.post(path + "/leave", headers=a).status_code == 200
    assert join(client, a, room["code"]).status_code == 403


def test_bans_and_closing_the_lounge_revoke_presence_immediately(client, house, database, monkeypatch):
    host, room, path = house
    guest = player(client)
    assert configure(client, path, host).status_code == 200
    assert join(client, guest, room["code"]).status_code == 200
    assert pulse(client, path, guest).status_code == 200
    with database.begin() as db:
        db.add(LoungeBan(
            id=str(uuid4()), scope="zone", scope_id="garden",
            user_id=user_of(guest), by_user_id=user_of(host),
        ))
    assert pulse(client, path, guest).status_code == 403
    assert user_of(guest) not in people(pulse(client, path, host))
    assert configure(client, path, host, "salon").status_code == 200
    assert pulse(client, path, guest, zone="salon").status_code == 200
    monkeypatch.setattr(settings(), "lounge_access", "off")
    assert pulse(client, path, host, zone="salon").status_code == 403
    assert join(client, player(client), room["code"]).status_code == 403
    assert configure(client, path, host, None).status_code == 200
    assert configure(client, path, host).status_code == 403


def test_adult_edition_requires_confirmation_before_sharing_or_receiving_presence(client, house):
    host, room, path = house
    guest = player(client)
    assert configure(client, path, host).status_code == 200
    assert join(client, guest, room["code"]).status_code == 200
    assert pulse(client, path, guest).status_code == 200
    changed = client.put(path + "/settings", headers=host, json={
        "game_id": "truth-or-dare", "capacity": 2, "settings": {"adults_only": True},
    })
    assert changed.status_code == 200
    assert pulse(client, path, guest).status_code == 403
    assert user_of(guest) not in people(pulse(client, path, host))
    assert client.post(path + "/adult-confirmation", headers=guest).status_code == 200
    assert pulse(client, path, guest).status_code == 200


def test_last_member_leaving_closes_the_party_and_releases_the_lock(client, house, database):
    host, room, path = house
    assert configure(client, path, host, locked=True).status_code == 200
    assert pulse(client, path, host).status_code == 200
    assert client.post(path + "/leave", headers=host).status_code == 200
    assert pulse(client, path, host).status_code == 404
    with database() as db:
        saved = db.get(Room, room["id"])
        assert saved.status == "closed" and saved.party_zone is None and not saved.party_locked
        assert not db.get(Member, (room["id"], user_of(host))).active


def gathering(client, **options):
    host = linked_player(client)
    response = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "party_zone": "garden", "party_hangout": True,
        "party_limit": 4, "room_name": "Sunday supper", "game_id": "uno",
        **options,
    })
    assert response.status_code == 201
    room = response.json()
    return host, room, f"/v1/rooms/{room['id']}"


def ask(client, invite, who):
    return client.post("/v1/rooms/party/requests", headers=who, json={
        "name": "Pat", "avatar": 3, "invite": invite,
    })


def review(client, path, host, who, approve=True):
    return client.post(path + "/party/requests", headers=host, json={
        "user_id": user_of(who), "approve": approve,
    })


def test_hangout_has_no_seats_or_false_table_and_first_game_needs_host(client):
    host, room, path = gathering(client)
    guest = player(client)
    assert room["party_hangout"] and room["name"] == "Sunday supper"
    assert room["party_limit"] == 4 and room["party_access"] == "link"
    joined = join(client, guest, room["code"]).json()
    assert len(joined["members"]) == 2
    assert not any(m["seated"] or m["ready"] for m in joined["members"])
    assert client.get("/v1/me", headers=guest).json()["rooms"][0]["party_hangout"]
    assert client.get("/v1/rooms/lookup/" + room["code"], headers=guest).json()["party_hangout"]
    assert client.get("/v1/invites/" + room["invite_token"] + "/card").status_code == 404
    visit = pulse(client, path, guest).json()
    assert visit["party_hangout"] and visit["tables"] == []
    assert client.put(path + "/ready", headers=guest, json={"ready": True}).status_code == 409
    assert client.post(path + "/start", headers=host).status_code == 409
    assert client.get(path + "/screen", headers=host).status_code == 409
    assert client.post(path + "/bots", headers=host, json={"count": 1}).status_code == 409
    assert client.put(path + "/settings", headers=host, json={
        "game_id": "checkers", "capacity": 2,
    }).status_code == 409
    tables = path + "/party/tables"
    main = {"zone": "garden", "game_id": "checkers", "slot": 0, "capacity": 2}
    assert client.post(tables, headers=guest, json=main).status_code == 403
    assert client.post(tables, headers=guest, json={**main, "slot": 1}).status_code == 201
    assert [t["slot"] for t in pulse(client, path, host).json()["tables"]] == [1]
    opened = client.post(tables, headers=host, json=main)
    assert opened.status_code == 201
    active = opened.json()
    assert active["id"] == room["id"] and active["game_id"] == "checkers"
    assert active["party_limit"] == 4 and not active.get("party_hangout")
    assert [m["id"] for m in active["members"] if m["seated"]] == [user_of(host)]
    assert client.post(tables, headers=host, json=main).status_code == 422
    assert [t["slot"] for t in pulse(client, path, host).json()["tables"]] == [0, 1]
    assert client.post(tables + "/" + room["id"] + "/join", headers=guest, json={
        "zone": "garden",
    }).status_code == 200
    assert client.post(path + "/start", headers=host).status_code == 200


def test_hangout_closes_and_retires_access_without_a_game(client):
    host, room, path = gathering(client)
    guest = player(client)
    assert join(client, guest, room["code"]).status_code == 200
    ended = configure(client, path, host, zone=None)
    assert ended.status_code == 200 and ended.json()["status"] == "closed"
    for who in [host, guest]:
        assert client.get(path, headers=who).status_code == 404
        assert not client.get("/v1/me", headers=who).json()["rooms"]
        assert join(client, who, room["invite_token"]).status_code == 404


def test_attendance_is_independent_of_seats_and_survives_zone_changes(client):
    host, room, path = gathering(client, party_hangout=False, party_limit=3, capacity=2)
    one, two, three = [player(client) for _ in range(3)]
    assert join(client, one, room["code"]).status_code == 200
    audience = join(client, two, room["invite_token"]).json()["members"]
    assert len(audience) == 3 and sum(m["seated"] for m in audience) == 2
    assert configure(client, path, host, zone="stars").json()["party_limit"] == 3
    assert join(client, three, room["code"]).status_code == 409
    assert join(client, two, room["code"]).status_code == 200
    assert client.put(path + "/party", headers=host, json={
        "zone": "stars", "locked": False, "party_limit": 2,
    }).status_code == 409
    assert client.post(path + "/leave", headers=one).status_code == 200
    assert join(client, three, room["code"]).status_code == 200
    ended = configure(client, path, host, zone=None).json()
    assert not ended.get("party_zone") and ended["status"] == "lobby"
    assert ended["code"] != room["code"]
    assert join(client, one, room["invite_token"]).status_code == 404


def test_main_table_bot_counts_toward_party_limit_even_with_spare_game_seats(client):
    host, room, path = gathering(client, party_hangout=False, party_limit=2, capacity=4)
    guest = player(client)
    add = client.post(path + "/bots", headers=host, json={"count": 1})
    assert add.status_code == 200
    bot = next(member for member in add.json()["members"] if member["is_bot"])
    assert client.post(path + "/bots", headers=host, json={"count": 1}).status_code == 422
    assert join(client, guest, room["code"]).status_code == 409
    assert client.delete(path + "/members/" + bot["id"], headers=host).status_code == 200
    assert join(client, guest, room["code"]).status_code == 200


def test_named_only_requires_a_current_host_invitation_and_cannot_be_forwarded(client):
    host, room, path = gathering(client, party_access="named", party_limit=2)
    guest, stranger = linked_player(client), player(client)
    for invite in [room["invite_token"], room["code"]]:
        assert join(client, stranger, invite).status_code == 403
    assert ask(client, room["code"], stranger).status_code == 404
    assert client.put("/v1/profile", headers=guest, json={"name": "Mira"}).status_code == 200
    handle = {"username": "mira_name"}
    assert client.put("/v1/profile/username", headers=guest, json=handle).status_code == 200
    assert client.post(path + "/invites", headers=host, json=handle).status_code == 200
    inv = client.get("/v1/me", headers=guest).json()["invitations"][0]
    assert inv["party_hangout"] and inv["players"] == 1 and inv["capacity"] == 2
    accept = f"/v1/invitations/{room['id']}/accept"
    assert client.post(accept, headers=stranger).status_code == 404
    assert client.post(accept, headers=guest).status_code == 200
    assert client.post(path + "/invites", headers=guest, json=handle).status_code == 403
    assert configure(client, path, host, locked=True).status_code == 200
    assert join(client, guest, room["code"]).status_code == 200
    assert configure(client, path, host).status_code == 200
    assert client.post(path + "/leave", headers=guest).status_code == 200
    assert join(client, guest, room["code"]).status_code == 403


def test_private_requests_are_explicit_idempotent_and_approval_rechecks_limits(client):
    host, room, path = gathering(client, party_access="approval", party_limit=2)
    guest, other, stranger = [player(client) for _ in range(3)]
    code = room["code"]
    denied = join(client, guest, code)
    assert denied.status_code == 403 and denied.json()["detail"] == "Ask the host to approve your visit."
    assert "party_requests" not in client.get(path, headers=host).json()
    for _ in range(2):
        assert ask(client, code, guest).status_code == 204
    queued = client.get(path, headers=host).json()
    assert queued["party_requests"] == [{"id": user_of(guest), "name": "Pat", "avatar": 3}]
    assert queued["revision"] == room["revision"] + 1
    assert "party_requests" not in pulse(client, path, host).json()
    assert client.get(path, headers=guest).status_code == 404
    assert review(client, path, host, stranger).status_code == 404
    assert ask(client, code, other).status_code == 204
    assert ask(client, room["invite_token"], stranger).status_code == 204
    assert review(client, path, host, guest).status_code == 200
    assert review(client, path, host, other).status_code == 200
    assert review(client, path, host, other).status_code == 404
    assert configure(client, path, host, locked=True).status_code == 200
    assert join(client, guest, code).status_code == 409
    assert review(client, path, host, stranger).status_code == 409
    assert configure(client, path, host).status_code == 200
    joined = join(client, guest, code)
    assert joined.status_code == 200 and "party_requests" not in joined.json()
    assert review(client, path, guest, stranger).status_code == 403
    assert review(client, path, host, stranger, approve=False).status_code == 200
    assert join(client, stranger, code).status_code == 403
    assert join(client, other, room["invite_token"]).status_code == 409
    assert client.post(path + "/leave", headers=guest).status_code == 200
    assert join(client, other, code).status_code == 200
    assert join(client, guest, code).status_code == 403


def test_request_expiration_rotation_and_host_transfer(client, database):
    host, room, path = gathering(client, party_access="approval")
    guest, other, successor = [player(client) for _ in range(3)]
    assert ask(client, room["code"], guest).status_code == 204
    with database() as db, db.begin():
        db.get(Room, room["id"]).party_requests = {user_of(guest): time.time() - 1}
    assert "party_requests" not in client.get(path, headers=host).json()
    assert review(client, path, host, guest).status_code == 404
    assert ask(client, room["code"], other).status_code == 204
    next_code = client.post(path + "/invite", headers=host).json()["code"]
    assert review(client, path, host, other).status_code == 404
    assert ask(client, next_code, successor).status_code == 204
    assert review(client, path, host, successor).status_code == 200
    assert join(client, successor, next_code).status_code == 200
    assert ask(client, next_code, guest).status_code == 204
    assert review(client, path, host, guest).status_code == 200
    assert ask(client, next_code, other).status_code == 204
    assert client.post(path + "/leave", headers=host).status_code == 200
    assert join(client, guest, next_code).status_code == 403
    assert review(client, path, successor, other).status_code == 404


@pytest.mark.parametrize("invalid", [
    {"party_limit": True}, {"party_limit": 1}, {"party_limit": 31},
    {"party_access": "open"}, {"party_hangout": "yes"}, {"party_hangout": True, "bots": 1},
    {"party_hangout": True, "party_zone": None},
])
def test_party_setting_bounds_fail_before_room_creation(client, invalid):
    host = linked_player(client)
    assert client.post("/v1/rooms", headers=host, json={
        "name": "Host", "game_id": "uno", "party_zone": "stars", **invalid,
    }).status_code == 422
    assert not client.get("/v1/me", headers=host).json()["rooms"]


@pytest.mark.parametrize("access", ["named", "approval"])
def test_switching_to_restricted_entry_retires_existing_guest_invitations(client, access):
    host, room, path = gathering(client, party_hangout=False)
    member, outside = player(client), linked_player(client)
    assert join(client, member, room["code"]).status_code == 200
    assert client.put("/v1/profile", headers=outside, json={"name": "Lee"}).status_code == 200
    handle = {"username": "lee_party"}
    assert client.put("/v1/profile/username", headers=outside, json=handle).status_code == 200
    assert client.post(path + "/invites", headers=member, json=handle).status_code == 200
    assert client.get("/v1/me", headers=outside).json()["invitations"]
    changed = client.put(path + "/party", headers=host, json={
        "zone": "garden", "locked": False, "party_access": access,
    })
    assert changed.status_code == 200 and not changed.json()["pending_invites"]
    assert client.post(path + "/invites", headers=member, json=handle).status_code == 403
    assert not client.get("/v1/me", headers=outside).json()["invitations"]
    assert client.post(f"/v1/invitations/{room['id']}/accept", headers=outside).status_code == 404
    assert join(client, outside, room["code"]).status_code == 403
    assert client.get("/v1/invites/" + room["invite_token"] + "/card").status_code == 404
    assert client.post(path + "/invites", headers=host, json=handle).status_code == 200
    assert client.get(path, headers=member).json()["pending_invites"] == []
    assert join(client, outside, room["code"]).status_code == 200


def test_hangouts_never_create_a_match_or_history_entry(client, database):
    host, room, path = gathering(client, party_access="named")
    assert client.get("/v1/me", headers=host).json()["history"] == []
    assert configure(client, path, host, zone=None).json()["status"] == "closed"
    with database() as db:
        assert db.get(Room, room["id"]).match_id is None
    assert client.get("/v1/me", headers=host).json()["history"] == []


def test_a_game_is_optional_only_when_hosting_a_hangout(client):
    host = linked_player(client)
    body = {"name": "Host", "party_zone": "garden"}
    for data in [{"name": "Host"}, body, {**body, "party_hangout": False}]:
        assert client.post("/v1/rooms", headers=host, json=data).status_code == 422
    created = client.post("/v1/rooms", headers=host, json={**body, "party_hangout": True})
    assert created.status_code == 201 and created.json()["party_hangout"]
    assert created.json()["match_id"] is None


def test_pulse_can_skip_unchanged_table_counts_but_never_permissions(client, monkeypatch):
    from app.rooms.repository import Repository

    host, room, path = gathering(client, party_hangout=False)
    guest = player(client)
    first = pulse(client, path, host).json()
    assert first["tables"][0]["slot"] == 0
    revision = first["revision"]
    original = Repository.party_table_counts
    calls = []

    def counted(self, parent_id, user_id):
        calls.append(user_id)
        return original(self, parent_id, user_id)

    monkeypatch.setattr(Repository, "party_table_counts", counted)
    move = pulse(client, path, host, tables_revision=revision, x=5).json()
    assert move["tables_omitted"] and not move["tables"] and not calls
    assert move["people"][0]["x"] == 5
    assert pulse(client, path, guest, tables_revision=revision).status_code in (403, 404)
    assert not calls
    assert pulse(client, path, host, tables_revision=revision+1).json()["tables"]
    assert pulse(client, path, host).json()["tables"]
    assert len(calls) == 2


@pytest.mark.parametrize("identity", [player, linked_player])
def test_approval_uses_a_fresh_ten_minute_window_once(client, monkeypatch, identity):
    from types import SimpleNamespace

    host, room, path = gathering(client, party_access="approval")
    guest = identity(client)
    now = time.time()
    monkeypatch.setattr("app.rooms.service.time", SimpleNamespace(time=lambda: now))
    assert ask(client, room["code"], guest).status_code == 204
    now += 500
    assert review(client, path, host, guest).status_code == 200
    assert "party_requests" not in client.get(path, headers=host).json()
    assert not client.get("/v1/me", headers=guest).json()["invitations"]
    now += 599
    assert join(client, guest, room["invite_token"]).status_code == 200
    assert client.post(path + "/leave", headers=guest).status_code == 200
    assert join(client, guest, room["code"]).status_code == 403
    assert ask(client, room["code"], guest).status_code == 204
    assert review(client, path, host, guest).status_code == 200
    now += 600
    assert join(client, guest, room["code"]).status_code == 403
    assert ask(client, room["invite_token"], guest).status_code == 204
    assert review(client, path, host, guest).status_code == 200
    assert join(client, guest, room["code"]).status_code == 200


def test_only_live_approvals_compete_with_explicit_invites_for_the_limit(client, monkeypatch):
    from types import SimpleNamespace

    host, room, path = gathering(client, party_access="approval")
    first, other, named = player(client), player(client), linked_player(client)
    handle = {"username": "stillinvited"}
    assert client.put("/v1/profile", headers=named, json={"name": "Lee"}).status_code == 200
    assert client.put("/v1/profile/username", headers=named, json=handle).status_code == 200
    now = time.time()
    monkeypatch.setattr("app.rooms.service.time", SimpleNamespace(time=lambda: now))
    monkeypatch.setattr("app.rooms.service.MAX_PENDING_INVITES", 2)
    assert client.post(path + "/invites", headers=host, json=handle).status_code == 200
    assert ask(client, room["code"], first).status_code == 204
    assert review(client, path, host, first).status_code == 200
    now += 20
    assert ask(client, room["code"], other).status_code == 204
    assert review(client, path, host, other).status_code == 409
    now += 580
    assert review(client, path, host, other).status_code == 200
    assert join(client, first, room["code"]).status_code == 403
    replaced = client.post(path + "/invite", headers=host).json()
    assert join(client, other, replaced["code"]).status_code == 403
    assert client.post(f"/v1/invitations/{room['id']}/accept", headers=named).status_code == 200


def test_a_host_block_still_denies_an_approved_guest(client):
    host, room, path = gathering(client, party_access="approval")
    guest = player(client)
    assert ask(client, room["code"], guest).status_code == 204
    assert review(client, path, host, guest).status_code == 200
    assert client.post(
        "/v1/lounge/blocks", headers=host, json={"user_id": user_of(guest)},
    ).status_code == 200
    assert join(client, guest, room["code"]).status_code == 403
    assert ask(client, room["code"], guest).status_code == 403


def test_cancelling_an_explicit_invite_also_removes_any_prior_approval(client):
    host, room, path = gathering(client, party_access="approval")
    guest = linked_player(client)
    assert ask(client, room["code"], guest).status_code == 204
    handle = {"username": "guestwithname"}
    assert client.put("/v1/profile/username", headers=guest, json=handle).status_code == 200
    assert review(client, path, host, guest).status_code == 200
    assert client.post(path + "/invites", headers=host, json=handle).status_code == 200
    assert client.delete(path + "/invites/guestwithname", headers=host).status_code == 200
    assert join(client, guest, room["code"]).status_code == 403


@pytest.mark.parametrize("access", ["approval", "named"])
def test_open_link_replaces_credentials_shared_under_restricted_access(client, access):
    host, room, path = gathering(client, party_access=access)
    guest = player(client)
    if access == "approval":
        assert ask(client, room["code"], guest).status_code == 204
        assert review(client, path, host, guest, approve=False).status_code == 200
    opened = client.put(path + "/party", headers=host, json={
        "zone": "garden", "locked": False, "party_access": "link",
    })
    assert opened.status_code == 200
    for key in ("code", "invite_token"):
        assert opened.json()[key] != room[key]
        assert join(client, guest, room[key]).status_code == 404
    assert join(client, guest, opened.json()["invite_token"]).status_code == 200


@pytest.mark.parametrize(("start", "destination"), [
    ("dunes", "frat"), ("frat", "salon"), ("salon", "terrace"), ("terrace", "garden"),
    ("garden", "reef"), ("reef", "stars"), ("stars", "beach"), ("beach", "fair"),
    ("fair", "lodge"), ("lodge", "dunes"),
])
def test_approved_hangout_moves_with_its_limit_and_opens_a_table(client, start, destination):
    host, room, path = gathering(client, party_zone=start, party_access="approval", party_limit=2)
    guest, outsider = player(client), player(client)
    assert ask(client, room["code"], guest).status_code == 204
    assert review(client, path, host, guest).status_code == 200
    assert join(client, guest, room["invite_token"]).status_code == 200
    assert pulse(client, path, guest, zone=start).json()["tables"] == []
    move = configure(client, path, host, zone=destination)
    assert move.status_code == 200
    assert move.json()["party_limit"] == 2 and move.json()["party_access"] == "approval"
    assert pulse(client, path, guest, zone=start).status_code == 409
    assert ask(client, room["code"], outsider).status_code == 409
    tables = path + "/party/tables"
    main = {"zone": destination, "game_id": "checkers", "slot": 0, "capacity": 2}
    assert client.post(tables, headers=guest, json=main).status_code == 403
    assert client.post(tables, headers=host, json=main).status_code == 201
    visit = pulse(client, path, guest, zone=destination, tables_revision=move.json()["revision"])
    assert [table["slot"] for table in visit.json()["tables"]] == [0]
    assert not visit.json().get("party_hangout")
    assert join(client, outsider, room["code"]).status_code == 403
