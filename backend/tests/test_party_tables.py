"""Simultaneous private games through real FastAPI and disposable SQLite.

Room identities and invitations here are all synthetic. Never print a RoomView
or inspect private match state to choose a move. PostgreSQL concurrency and
RLS have their own isolated suite.
"""

from uuid import uuid4

import pytest
from room_helpers import create, linked_player, player, user_of
from test_private_party import client as client
from test_private_party import configure, join, pulse
from test_private_party import database as database
from test_private_party import house as house

from app.bots import choose_action
from app.core.contracts import GameView
from app.models import LoungeBan, Member, Room
from app.rooms.service import RoomService
from app.settings import settings


def path(room):
    return "/v1/rooms/" + room["id"]


def opening(client, root, who, **options):
    return client.post(root + "/party/tables", headers=who, json={
        "zone": "garden", "game_id": "four-in-a-row", "capacity": 2, "slot": 1, **options,
    })


def open_table(client, root, who, **options):
    response = opening(client, root, who, **options)
    assert response.status_code == 201
    assert response.headers["cache-control"] == "private, no-store"
    table = response.json()
    assert table["parent_party_id"] == root.split("/")[-1]
    assert table["party_slot"] == options.get("slot", 1)
    assert table["code"] == "" and not table.get("invite_token")
    assert not table.get("party_zone") and not table.get("listed")
    return table


def visit(client, root, table, who, action="join", zone="garden"):
    return client.post(
        f"{root}/party/tables/{table['id']}/{action}", headers=who, json={"zone": zone},
    )


def tables(client, root, who, zone="garden"):
    response = pulse(client, root, who, zone=zone)
    assert response.status_code == 200
    items = response.json()["tables"]
    assert all(set(item) == {
        "id", "slot", "game_id", "capacity", "seated", "status", "joined", "my_seat", "can_close",
    } for item in items)
    assert len({item["slot"] for item in items}) == len(items)
    assert sum(item["joined"] for item in items) == 1
    assert sum(item["my_seat"] for item in items) <= 1
    return {item["slot"]: item for item in items}


def member(room, who):
    return next(m for m in room["members"] if m["id"] == user_of(who))


def start(client, room, who):
    result = client.post(path(room) + "/start", headers=who)
    assert result.status_code == 200
    return result.json()


def move(client, room, who, memory=None):
    # Even a scripted human only chooses from their own authorized projection.
    view = GameView.model_validate(room["game"])
    choice = choose_action(view, user_of(who), memory)
    result = client.post(path(room) + "/actions", headers=who, json={
        "match_id": room["match_id"], "expected_version": room["match_version"],
        "action_id": str(uuid4()), "action": choice.action.model_dump(),
    })
    assert result.status_code == 200
    return result.json(), choice.memory


@pytest.fixture
def group(client, house):
    host, room, root = house
    assert configure(client, root, host).status_code == 200
    guests = []
    for name in ("Mira", "Dev", "Neha"):
        who = linked_player(client)
        assert join(client, who, room["code"], name).status_code == 200
        guests.append(who)
    return host, room, root, guests


def test_two_matches_advance_independently_and_never_send_hands_to_the_map(client, group):
    host, main, root, (friend, leader, guest) = group
    table = open_table(client, root, leader)
    assert visit(client, root, table, guest).status_code == 200
    initial = tables(client, root, host)
    assert initial[0] == {
        "id": main["id"], "slot": 0, "game_id": "uno", "capacity": 4, "seated": 2,
        "status": "lobby", "joined": True, "my_seat": True, "can_close": False,
    }
    assert initial[1]["seated"] == 2 and not initial[1]["my_seat"]
    assert initial[1]["can_close"] and not tables(client, root, friend)[1]["can_close"]
    left = start(client, main, host)
    right = start(client, table, leader)
    assert left["match_id"] != right["match_id"]
    assert left["game"]["hand"]
    assert client.get(root, headers=guest).json()["game"] is None
    assert client.get(path(table), headers=host).status_code == 404
    assert client.get(path(table) + "/screen", headers=host).status_code == 404
    for room, pair, other, viewer in [
        (left, [host, friend], right, leader),
        (right, [leader, guest], left, host),
    ]:
        actor = next(h for h in pair if user_of(h) == room["game"]["current_player"])
        before = client.get(path(other), headers=viewer).json()
        moved, _ = move(client, client.get(path(room), headers=actor).json(), actor)
        assert moved["match_version"] == room["match_version"] + 1
        after = client.get(path(other), headers=viewer).json()
        for field in ("match_id", "match_version", "game"):
            assert after[field] == before[field]
    for who, slot in ((host, 0), (friend, 0), (guest, 1), (leader, 1)):
        board = tables(client, root, who)
        assert all(t["status"] == "playing" and not t["can_close"] for t in board.values())
        assert board[slot]["joined"] and board[slot]["my_seat"]
        destination = table if slot == 0 else main
        assert visit(client, root, destination, who).status_code == 409
        assert opening(client, root, who, slot=2).status_code == 409
    assert visit(client, root, table, host, "close").status_code == 409
    assert configure(client, root, host, None).status_code == 409
    assert client.get(path(table), headers=guest).json()["match_id"] == right["match_id"]


def test_one_human_completes_a_side_game_with_an_existing_bot(client, house, monkeypatch):
    monkeypatch.setattr("app.rooms.service.BOT_DELAY_SECONDS", 0)
    monkeypatch.setattr("app.rooms.service.bot_delay", lambda *args: 0)
    host, main, root = house
    assert configure(client, root, host).status_code == 200
    table = open_table(client, root, host)
    assert client.post(path(table) + "/bots", headers=host, json={"count": 1}).status_code == 200
    room = start(client, table, host)
    match_id = room["match_id"]
    memory = None
    # A complete board is 42 moves. No unbounded loop or direct engine access.
    for _ in range(42):
        if room["status"] == "finished":
            break
        if room["bot_pending"]:
            result = client.post(path(table) + "/bots/drive", headers=host, json={
                "match_id": match_id, "expected_version": room["match_version"],
            })
            assert result.status_code == 200
            room = result.json()
        else:
            room, memory = move(client, room, host, memory)
    assert room["status"] == "finished" and room["match_id"] == match_id
    assert tables(client, root, host)[1]["status"] == "finished"
    returned = visit(client, root, main, host)
    assert returned.status_code == 200 and member(returned.json(), host)["seated"]
    assert returned.json()["match_id"] is None


def test_late_arrivals_wait_without_receiving_a_hand(client, group):
    host, main, root, (leader, opponent, late) = group
    table = open_table(client, root, leader, game_id="uno")
    assert visit(client, root, table, opponent).status_code == 200
    assert start(client, table, leader)["game"]["hand"]
    arrival = visit(client, root, table, late)
    assert arrival.status_code == 200
    view = arrival.json()
    assert not member(view, late)["seated"]
    assert view["game"] is None and not view["activity"]
    screen = client.get(path(table) + "/screen", headers=late)
    assert screen.status_code == 200 and screen.json()["code"] == ""
    assert not screen.json()["game"]["hand"]
    board = tables(client, root, late)
    assert board[1]["joined"] and not board[1]["my_seat"]
    assert visit(client, root, main, late).status_code == 200
    assert client.get(path(table), headers=late).status_code == 404
    assert client.get(root, headers=host).json()["status"] == "lobby"


def test_role_checks_slots_and_safe_reuse_after_closing(client, group, database):
    host, main, root, (first, second, third) = group
    one = open_table(client, root, first)
    assert opening(client, root, second).status_code == 409
    assert tables(client, root, second)[0]["my_seat"]
    open_table(client, root, second, slot=2, game_id="housie", capacity=12)
    three = open_table(client, root, third, slot=3)
    assert set(tables(client, root, host)) == {0, 1, 2, 3}
    assert visit(client, root, one, second, "close").status_code == 403
    assert visit(client, root, three, third, "close").status_code == 204
    assert visit(client, root, one, host, "close").status_code == 204
    assert client.get(path(one), headers=first).status_code == 404
    replacement = open_table(client, root, first)
    assert replacement["id"] != one["id"]
    assert visit(client, root, one, second).status_code == 404
    with database() as db:
        old = db.get(Room, one["id"])
        assert (old.status, old.parent_party_id, old.party_slot) == ("closed", main["id"], 1)
        assert not db.get(Member, (one["id"], user_of(first))).active


def test_invalid_open_and_join_cannot_displace_existing_seats(client, group):
    host, main, root, (first, second, _) = group
    table = open_table(client, root, first)
    for bad in [
        {"slot": 0}, {"slot": 4}, {"slot": True}, {"slot": "2"}, {"capacity": 21},
        {"owner_id": user_of(second)}, {"zone": "bogus"}, {"game_id": "unregistered"},
        {"capacity": 3}, {"game_id": "tarot", "capacity": 1},
    ]:
        assert opening(client, root, first, **{"slot": 2, **bad}).status_code == 422
    assert opening(client, root, second, zone="reef", slot=2).status_code == 409
    assert visit(client, root, table, second, zone="salon").status_code == 409
    assert visit(client, root, {"id": str(uuid4())}, first).status_code == 404
    assert tables(client, root, first)[1]["my_seat"]
    assert tables(client, root, second)[0]["my_seat"]
    assert client.get(root, headers=host).json()["id"] == main["id"]


def test_child_cannot_grow_a_second_door_or_become_public(client, group, database):
    host, _, root, (leader, friend, _) = group
    table = open_table(client, root, leader)
    child = path(table)
    outsider = linked_player(client)
    assert client.put("/v1/profile", headers=outsider, json={"name": "Pat"}).status_code == 200
    handle = {"username": "newperson"}
    assert client.put("/v1/profile/username", headers=outsider, json=handle).status_code == 200
    with database() as db:
        stored = db.get(Room, table["id"])
        token = RoomService(db).cipher.decrypt(stored.invite_ciphertext.encode()).decode()
        code = stored.code
    # Even if the room's internal invite credentials were known, they grant nothing.
    for credential in (token, code):
        assert join(client, outsider, credential).status_code == 404
        assert join(client, friend, credential).status_code == 404
        assert client.get("/v1/rooms/lookup/" + credential, headers=leader).status_code == 404
    assert client.get(f"/v1/invites/{token}/card").status_code == 404
    assert client.post(child + "/invite", headers=leader).status_code == 409
    assert client.post(child + "/invites", headers=leader, json=handle).status_code == 409
    assert client.post(child + "/listing", headers=leader, json={"listed": True}).status_code == 409
    assert client.post(
        child + "/watching", headers=leader, json={"allowed": True},
    ).status_code == 409
    assert configure(client, child, leader).status_code == 409
    assert opening(client, child, leader).status_code == 409
    assert client.put(
        child + "/settings", headers=leader, json={"game_id": "tarot", "capacity": 1},
    ).status_code == 409
    assert opening(client, root, outsider).status_code == 404
    assert visit(client, root, table, outsider).status_code == 404
    assert client.get(child, headers=outsider).status_code == 404
    assert client.get(child + "/screen", headers=outsider).status_code == 404
    assert configure(client, root, host, locked=True).status_code == 200
    assert visit(client, root, table, friend).status_code == 200
    assert tables(client, root, host)[1]["seated"] == 2


def test_same_guest_in_two_parties_cannot_attach_or_close_a_foreign_table(client, group):
    host, _, root, (leader, _, _) = group
    table = open_table(client, root, leader)
    other = create(client, host)
    elsewhere = path(other)
    assert configure(client, elsewhere, host).status_code == 200
    assert visit(client, elsewhere, table, host).status_code == 404
    assert visit(client, elsewhere, table, host, "close").status_code == 404
    assert set(tables(client, elsewhere, host)) == {0}
    assert tables(client, root, host)[1]["id"] == table["id"]
    assert tables(client, root, leader)[1]["my_seat"]


def test_host_can_set_out_an_empty_lobby_and_first_arrival_hosts_it(client, house):
    host, main, root = house
    assert configure(client, root, host).status_code == 200
    table = open_table(client, root, host)
    assert visit(client, root, main, host).status_code == 200
    board = tables(client, root, host)
    assert board[0]["my_seat"] and board[1]["seated"] == 0
    assert client.get(path(table), headers=host).status_code == 404
    first = player(client)
    assert join(client, first, main["code"]).status_code == 200
    # A guest can join an existing table or open another without a linked account.
    take = visit(client, root, table, first)
    assert take.status_code == 200 and take.json()["owner_id"] == user_of(first)
    other = open_table(client, root, first, slot=2)
    assert other["owner_id"] == user_of(first)
    assert tables(client, root, first)[1]["seated"] == 0
    assert configure(client, root, host, None).status_code == 200
    assert client.get(path(other), headers=first).status_code == 404
    assert configure(client, root, host).status_code == 200
    assert set(tables(client, root, first)) == {0}


def test_switching_tables_never_duplicates_a_seat_or_erases_parent_membership(client, group):
    host, main, root, (leader, guest, _) = group
    table = open_table(client, root, leader)
    assert visit(client, root, table, guest).status_code == 200
    assert visit(client, root, table, guest).status_code == 200
    assert tables(client, root, guest)[1]["seated"] == 2
    for ready in (True, False):
        assert client.put(root + "/ready", headers=guest, json={"ready": ready}).status_code == 409
    # Returning via the original invitation should keep an existing member unseated.
    assert join(client, guest, main["code"], "Dev").status_code == 200
    parent = client.put(root + "/settings", headers=host, json={"game_id": "uno", "capacity": 4})
    assert parent.status_code == 200
    for who in (leader, guest):
        assert not member(parent.json(), who)["seated"]
        assert not member(parent.json(), who)["ready"]
    assert visit(client, root, main, leader).status_code == 200
    now = client.get(path(table), headers=guest).json()
    assert now["owner_id"] == user_of(guest)
    assert client.get(path(table), headers=leader).status_code == 404
    assert member(client.get(root, headers=leader).json(), leader)["seated"]
    assert client.post(path(table) + "/leave", headers=guest).status_code == 200
    assert set(tables(client, root, guest)) == {0}


def test_switching_places_keeps_child_games_but_rejects_old_floor_actions(client, group):
    host, _, root, (leader, friend, _) = group
    table = open_table(client, root, leader)
    assert visit(client, root, table, friend).status_code == 200
    playing = start(client, table, leader)
    assert configure(client, root, host, "stars").status_code == 200
    assert visit(client, root, table, host).status_code == 409
    assert tables(client, root, leader, "stars")[1]["id"] == table["id"]
    assert client.get(path(table), headers=friend).json()["match_id"] == playing["match_id"]


@pytest.mark.parametrize("action", ["leave", "kick", "ban"])
def test_parent_membership_loss_deactivates_child_even_after_readmission(
    client, group, database, action,
):
    host, main, root, (leader, guest, _) = group
    table = open_table(client, root, leader)
    assert visit(client, root, table, guest).status_code == 200
    if action == "leave":
        removed = client.post(root + "/leave", headers=leader)
    else:
        removed = client.delete(
            f"{root}/members/{user_of(leader)}", headers=host, params={"ban": action == "ban"},
        )
    assert removed.status_code == 200
    with database() as db:
        assert not db.get(Member, (table["id"], user_of(leader))).active
    assert client.get(path(table), headers=leader).status_code == 404
    assert client.post(path(table) + "/heartbeat", headers=leader).status_code == 404
    assert client.get(path(table), headers=guest).json()["owner_id"] == user_of(guest)
    assert visit(client, root, table, leader).status_code == 404
    again = join(client, leader, main["code"])
    if action == "ban":
        assert again.status_code == 403
    else:
        assert again.status_code == 200
        assert client.get(path(table), headers=leader).status_code == 404
        assert visit(client, root, table, leader).status_code == 200


@pytest.mark.parametrize("action", ["child_leave", "parent_leave", "parent_kick"])
def test_departure_during_play_hands_seat_to_a_bot_and_preserves_other_human(
    client, group, action,
):
    host, _, root, (leader, guest, _) = group
    table = open_table(client, root, leader)
    assert visit(client, root, table, guest).status_code == 200
    started = start(client, table, leader)
    if action == "parent_kick":
        result = client.delete(f"{root}/members/{user_of(guest)}", headers=host)
    else:
        target = root if action == "parent_leave" else path(table)
        result = client.post(target + "/leave", headers=guest)
    assert result.status_code == 200
    room = client.get(path(table), headers=leader).json()
    assert room["match_id"] == started["match_id"] and room["status"] == "playing"
    assert not room["paused"] and len(room["members"]) == 2
    assert sum(m["is_bot"] and m["seated"] for m in room["members"]) == 1
    assert client.get(path(table), headers=guest).status_code == 404


@pytest.mark.parametrize("restriction", ["zone_ban", "blocked", "disabled", "adult_gate"])
def test_child_rechecks_party_authorization_on_every_entry(
    client, group, database, monkeypatch, restriction,
):
    host, _, root, (leader, guest, _) = group
    table = open_table(client, root, leader)
    assert visit(client, root, table, guest).status_code == 200
    if restriction == "zone_ban":
        with database.begin() as db:
            db.add(LoungeBan(
                id=str(uuid4()), scope="zone", scope_id="garden",
                user_id=user_of(guest), by_user_id=user_of(host),
            ))
    elif restriction == "blocked":
        assert client.post(
            "/v1/lounge/blocks", headers=host, json={"user_id": user_of(guest)},
        ).status_code == 200
    elif restriction == "disabled":
        monkeypatch.setattr(settings(), "lounge_access", "off")
    else:
        assert client.put(root + "/settings", headers=host, json={
            "game_id": "truth-or-dare", "capacity": 4, "settings": {"adults_only": True},
        }).status_code == 200
    child = path(table)
    assert client.get(child, headers=guest).status_code == 403
    assert client.get(child + "/screen", headers=guest).status_code == 403
    assert client.post(child + "/heartbeat", headers=guest).status_code == 403
    assert visit(client, root, table, guest).status_code == 403


@pytest.mark.parametrize("blocker_is_host", [True, False])
def test_block_denies_a_sibling_join_without_losing_the_old_seat(client, group, blocker_is_host):
    _, _, root, (leader, guest, rival) = group
    first = open_table(client, root, leader)
    second = open_table(client, root, rival, slot=2)
    assert visit(client, root, first, guest).status_code == 200
    source, target = (rival, leader) if blocker_is_host else (leader, rival)
    assert client.post(
        "/v1/lounge/blocks", headers=source, json={"user_id": user_of(target)},
    ).status_code == 200
    before = client.get(path(first), headers=leader).json()
    assert visit(client, root, second, leader).status_code == 403
    # A rejected move must roll back the tentative seat and host transfer.
    after = client.get(path(first), headers=leader).json()
    assert before["revision"] == after["revision"]
    assert after["owner_id"] == user_of(leader) and member(after, leader)["seated"]
    assert tables(client, root, leader)[1]["my_seat"]
    assert tables(client, root, rival)[2]["seated"] == 1
    assert client.get(path(second), headers=leader).status_code == 404


def test_table_ban_does_not_lock_a_guest_out_of_the_party(client, group):
    host, main, root, (leader, guest, _) = group
    table = open_table(client, root, leader)
    assert visit(client, root, table, guest).status_code == 200
    target = user_of(guest)
    ban = client.delete(path(table) + "/members/" + target, headers=leader, params={"ban": True})
    assert ban.status_code == 200
    assert visit(client, root, table, guest).status_code == 403
    assert visit(client, root, main, guest).status_code == 200
    assert tables(client, root, guest)[0]["my_seat"]
    assert client.delete(path(table) + "/bans/" + target, headers=leader).status_code == 200
    assert visit(client, root, table, guest).status_code == 200
    assert tables(client, root, host)[0]["seated"] == 2


def test_full_parent_is_spectatable_without_displacing_a_waiting_guest(client, group):
    host, main, root, (leader, _, _) = group
    open_table(client, root, leader)
    newcomer = player(client)
    assert join(client, newcomer, main["code"]).status_code == 200
    assert tables(client, root, newcomer)[0]["my_seat"]
    returned = visit(client, root, main, leader)
    assert returned.status_code == 200 and not member(returned.json(), leader)["seated"]
    assert member(returned.json(), newcomer)["seated"]
    assert start(client, main, host)["status"] == "playing"
    assert client.get(root, headers=leader).json()["game"] is None
    # A spectator remains free to set up another table while the main game runs.
    extra = open_table(client, root, leader, slot=2)
    assert extra["status"] == "lobby"
    assert client.put(root + "/ready", headers=leader, json={"ready": True}).status_code == 409
    assert tables(client, root, leader)[2]["my_seat"]
