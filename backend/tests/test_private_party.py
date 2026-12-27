"""Private party API journeys with a disposable in-memory database.

These cover the real authentication, rate limiter, routes, services and repositories
without TCP. SQLite's single connection cannot verify PostgreSQL locking, migrations
or RLS. Those checks belong to the isolated PostgreSQL suites.
"""

import secrets
import time
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from room_helpers import create, linked_player, player, user_of
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.lounge import router as lounge_routes
from app.main import app
from app.models import Base, LoungeBan, LoungeTicket, Member, Room
from app.rooms import router as room_routes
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
        "beat_ms", "circle",
    }
    assert type(data["beat_ms"]) is int and 0 <= data["beat_ms"] < 8000
    assert data["tables"][0]["slot"] == 0
    assert data["voice_available"] is False
    assert data["voice_peers"] is None
    for person in data["people"]:
        assert set(person) == {
            "id", "name", "avatar", "frame", "x", "z", "held", "cue", "cue_id", "dance",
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


@pytest.mark.parametrize("zone", ["salon", "terrace", "garden", "reef", "stars", "dunes", "frat"])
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
        {"x": 18.01}, {"z": -12.01}, {"x": True}, {"x": "NaN"}, {"held": "unknown"},
        {"cue": "custom words"}, {"user_id": str(uuid4())}, {"cue_id": str(uuid4())},
        {"zone": "garden:0"}, {"owner_id": user_of(host)},
        {"dance": "custom"}, {"dance": True}, {"dance": {"step": "spin"}}, {"beat_ms": 123},
    ]:
        assert pulse(client, path, host, **bad).status_code == 422
    assert people(pulse(client, path, host))[user_of(host)]["cue"] is None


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
