"""A host's secret invite link previews a card; codes, closed, rotated and 18+ rooms never do (C11)."""

import pytest
from fastapi.testclient import TestClient
from room_helpers import create, player, require_isolated

from app.main import app

NO_CARD = {"detail": "No preview for that link."}


@pytest.fixture
def client():
    require_isolated()
    with TestClient(app) as client:
        yield client


def card(client, invite):
    # No Authorization header: a chat app's link fetcher is nobody.
    return client.get(f"/v1/invites/{invite}/card")


def test_secret_link_shows_game_host_and_seats_without_signing_in(client):
    host = player(client)
    # The name given when opening the room is the host's name on the card.
    made = client.post("/v1/rooms", headers=host, json={"name": "Mira", "game_id": "uno", "capacity": 4, "room_name": "Uno night"})
    assert made.status_code == 201, made.text
    room = made.json()
    shown = card(client, room["invite_token"])
    assert shown.status_code == 200, shown.text
    assert shown.json() == {"game_id": "uno", "host_name": "Mira", "seats_left": 3, "seats_total": 4, "playing": False}
    friend = player(client)
    assert client.post("/v1/rooms/join", headers=friend, json={"invite": room["code"], "name": "Ben"}).status_code == 200
    assert card(client, room["invite_token"]).json()["seats_left"] == 2


def test_codes_and_unknown_or_malformed_links_get_the_same_404(client):
    room = create(client, player(client))
    for invite in (room["code"], "A" * 32, "not-a-token", room["invite_token"][:20], room["invite_token"] + "!"):
        response = card(client, invite)
        assert response.status_code == 404, invite
        assert response.json() == NO_CARD


def test_rotated_closed_and_adult_rooms_show_no_card(client):
    host = player(client)
    adult = client.post("/v1/rooms", headers=host, json={
        "name": "Host", "game_id": "truth-or-dare", "capacity": 2, "room_name": "Late night",
        "settings": {"adults_only": True}})
    assert adult.status_code == 201, adult.text
    assert card(client, adult.json()["invite_token"]).json() == NO_CARD
    # A new link retires the old one.
    room = create(client, host)
    rotated = client.post(f"/v1/rooms/{room['id']}/invite", headers=host)
    assert rotated.status_code == 200, rotated.text
    assert card(client, room["invite_token"]).json() == NO_CARD
    fresh = rotated.json()["invite_token"]
    assert card(client, fresh).status_code == 200
    # The last one out closes the room: its link previews nothing.
    assert client.post(f"/v1/rooms/{room['id']}/leave", headers=host).status_code == 200
    assert card(client, fresh).json() == NO_CARD
