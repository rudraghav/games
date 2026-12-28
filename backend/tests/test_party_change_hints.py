"""Exercise the real pulse service and pose upsert. Only the optional delivery is intercepted."""

import time
from uuid import uuid4

import pytest
from room_helpers import player, user_of
from sqlalchemy import event
from test_party_voice import connect, leave
from test_party_voice import party as party
from test_party_voice import provider as provider
from test_private_party import client as client
from test_private_party import configure, join, people, pulse
from test_private_party import database as database
from test_private_party import house as house

from app.models import PartyPresence
from app.rooms.repository import Repository
from app.rooms.schemas import PartyGuest
from app.rooms.service import motion_targets
from app.settings import settings


@pytest.fixture
def hints(monkeypatch):
    sent = []

    def record(self, room_id, zone, sender, recipients):
        sent.append((room_id, zone, sender, set(recipients)))

    monkeypatch.setattr(Repository, "notify_party_change", record)
    return sent


@pytest.fixture
def floor(client, house):
    host, room, path = house
    guest = player(client)
    assert configure(client, path, host).status_code == 200
    assert join(client, guest, room["code"]).status_code == 200
    return host, guest, room, path


def test_only_arrivals_new_poses_and_explicit_cues_wake_other_visitors(client, floor, hints):
    host, guest, room, path = floor
    assert pulse(client, path, host).status_code == 200
    assert not hints
    revision = pulse(client, path, guest).json()["revision"]
    assert hints == [(room["id"], "garden", user_of(guest), {user_of(host)})]
    hints.clear()
    body = {}
    for change in [
        {"x": 4}, {"z": 1}, {"held": "chai"}, {"held": None},
        {"dance": "spin"}, {"dance": None}, {"cue": "wave"}, {"cue": "wave"},
    ]:
        assert pulse(client, path, host, **body).status_code == 200
        assert pulse(client, path, guest).status_code == 200
        assert not hints
        body.update(change)
        assert pulse(client, path, host, **body).json()["revision"] == revision
        assert hints == [(room["id"], "garden", user_of(host), {user_of(guest)})]
        hints.clear()
        body.pop("cue", None)
    assert people(pulse(client, path, host, **body))[user_of(host)]["cue"] == "wave"
    assert not hints


def test_pulse_sql_skips_admission_secrets_private_handles_and_game_state(client, floor, database):
    host, guest, _, path = floor
    assert pulse(client, path, guest).status_code == 200
    statements = []

    def read_sql(_conn, _cursor, statement, _parameters, _context, _many):
        # Only inspect SQL identifiers. No guest values, tokens or hands.
        statements.append(statement.lower())

    with database() as session:
        engine = session.get_bind()
    event.listen(engine, "before_cursor_execute", read_sql)
    try:
        response = pulse(client, path, host)
    finally:
        event.remove(engine, "before_cursor_execute", read_sql)
    assert user_of(guest) in people(response)
    assert response.json()["tables"]
    sql = " ".join(statements)
    assert "party_presence" in sql and "rooms" in sql
    for private in ("invite_hash", "invite_ciphertext", "rooms.code", "party_requests",
                    "profiles.username", "matches.state"):
        assert private not in sql


def test_wrong_zone_block_both_directions_removal_and_access_revocation(
    client, floor, hints, monkeypatch,
):
    host, guest, room, path = floor
    third = player(client)
    assert join(client, third, room["code"], "Third").status_code == 200
    for visitor in (host, guest, third):
        assert pulse(client, path, visitor).status_code == 200
    assert hints[-1][-1] == {user_of(host), user_of(guest)}
    hints.clear()
    assert pulse(client, path, guest, zone="reef").status_code == 409
    assert pulse(client, path, guest, cue="gather").status_code == 403
    assert client.post(
        "/v1/lounge/blocks", headers=guest, json={"user_id": user_of(third)},
    ).status_code == 200
    assert pulse(client, path, guest, x=4).status_code == 200
    assert pulse(client, path, third, x=4).status_code == 200
    assert [item[-1] for item in hints] == [{user_of(host)}, {user_of(host)}]
    hints.clear()
    assert client.delete(f"{path}/members/{user_of(third)}", headers=host).status_code == 200
    assert pulse(client, path, third, x=5).status_code == 404
    assert pulse(client, path, host, cue="gather").status_code == 200
    assert hints == [(room["id"], "garden", user_of(host), {user_of(guest)})]
    hints.clear()
    monkeypatch.setattr(settings(), "lounge_access", "owner")
    monkeypatch.setattr(settings(), "lounge_owner_id", user_of(host))
    assert pulse(client, path, host, x=6).status_code == 200
    assert not hints


def test_expiry_reentry_and_stale_voice_tabs(client, database, floor, hints):
    host, guest, room, path = floor
    for visitor in (host, guest):
        assert pulse(client, path, visitor).status_code == 200
    hints.clear()
    with database.begin() as db:
        db.get(PartyPresence, (room["id"], user_of(guest))).seen_at = time.time() - 11
    assert pulse(client, path, host, x=5).status_code == 200
    assert not hints
    assert pulse(client, path, guest).status_code == 200
    assert hints == [(room["id"], "garden", user_of(guest), {user_of(host)})]
    hints.clear()
    with database.begin() as db:
        entry = db.get(PartyPresence, (room["id"], user_of(host)))
        entry.voice_id, entry.voice_seen_at = str(uuid4()), time.time()
    blocked = pulse(client, path, host, x=7, cue="wave", voice_id=str(uuid4()))
    assert people(blocked)[user_of(host)]["x"] == 5
    assert not hints


def test_seven_visitors_share_bounded_motion_hints_and_keep_full_interactions(client, house, hints):
    host, room, path = house
    assert configure(client, path, host).status_code == 200
    assert pulse(client, path, host).status_code == 200
    guests = [player(client) for _ in range(6)]
    for i, guest in enumerate(guests):
        assert join(client, guest, room["code"], f"Visitor {i}").status_code == 200
        if i == 5:
            hints.clear()
            # Six on the floor, even though seven people hold memberships.
            assert pulse(client, path, host, x=1).status_code == 200
            assert hints == [(room["id"], "garden", user_of(host), set(map(user_of, guests[:5])))]
            hints.clear()
        assert pulse(client, path, guest).status_code == 200
    assert hints == [(
        room["id"], "garden", user_of(guests[-1]), set(map(user_of, [host, *guests[:5]])),
    )]
    hints.clear()
    for i, visitor in enumerate([host, *guests]):
        assert pulse(client, path, visitor, x=7 + i).status_code == 200
    assert people(pulse(client, path, guests[0], x=8))[user_of(host)]["x"] == 7
    assert len(hints) == 7
    assert all(len(targets) == 4 and actor not in targets for _, _, actor, targets in hints)
    # Guest 0 is now one unit from the host and five from all others.
    assert user_of(host) in hints[1][-1]
    hints.clear()
    for change in ({"cue": "wave"}, {"held": "chai"}, {"dance": "spin"}, {"dance": None}):
        assert pulse(client, path, host, x=8, **change).status_code == 200
        assert hints == [(room["id"], "garden", user_of(host), set(map(user_of, guests)))]
        hints.clear()
    assert client.post(
        "/v1/lounge/blocks", headers=host, json={"user_id": user_of(guests[-1])},
    ).status_code == 200
    assert pulse(client, path, host, x=9).status_code == 200
    assert hints == [(room["id"], "garden", user_of(host), set(map(user_of, guests[:5])))]


def test_motion_delivery_cost_for_every_room_size_and_equal_distance_ties():
    for count in range(2, 31):
        guests = [
            PartyGuest(
                id=str(i), name="Guest", avatar=1, held=None, cue=None,
                cue_id=None, x=0, z=0,
            ) for i in range(count)
        ]
        for second in (0, 1, 1723310079):
            deliveries = []
            for sender in guests:
                others = [g for g in guests if g.id != sender.id]
                selected = motion_targets(sender, others, second)
                targets = {guest.id for guest in selected}
                assert 1 <= len(targets) == len(selected) <= 5
                assert sender.id not in targets
                deliveries.extend(targets)
            assert len(deliveries) <= 30
            assert set(deliveries) == {guest.id for guest in guests}
    # In a packed room the sole hint goes to the closest eligible observer,
    # even if all other listeners have lower IDs.
    guests[0].x = 10
    guests[-1].x = 9
    assert motion_targets(guests[0], guests[1:], 0) == [guests[-1]]


def test_late_voice_pulse_uses_newer_position_preserves_lease_and_allows_leave(
    client, party, provider, database, hints,
):
    host, guest, path = party
    _, host_id = connect(client, path, host)
    connect(client, path, guest)
    key = (path.split("/")[-1], user_of(host))
    newer = time.time() + 2
    with database.begin() as db:
        entry = db.get(PartyPresence, key)
        entry.seen_at = entry.voice_seen_at = newer
        entry.x = -12
    hints.clear()
    # Simulate an older pulse that resumes after a newer write. Its location
    # would be within voice range of the guest, unlike the accepted pose.
    result = pulse(client, path, host, x=3, cue="wave", voice_id=host_id)
    assert result.status_code == 200
    data = result.json()
    assert data["voice_available"] is True and data["voice_peers"] == []
    assert next(p for p in data["people"] if p["id"] == user_of(host))["x"] == -12
    assert not hints
    with database() as db:
        row = db.get(PartyPresence, key)
        assert row.seen_at == row.voice_seen_at == newer and row.cue is None
    leave(client, path, host, host_id)
    with database() as db:
        assert db.get(PartyPresence, key).voice_id is None
    assert provider[-1][1] == host_id
