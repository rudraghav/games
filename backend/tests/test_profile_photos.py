"""Profile photos: only a small square picture is kept, and only the right people see it."""

import base64
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from room_helpers import create, linked_player, player, require_isolated, user_of
from sqlalchemy import delete, func, select

from app.db import sessions
from app.lounge.service import LoungeService
from app.main import app
from app.models import LoungeBan, LoungeBlock, LoungeTicket, Member, Profile, ProfilePhoto, Room
from app.rooms.photos import PHOTO_BYTES, BadPhoto, clean_jpeg
from app.rooms.service import RoomService
from app.settings import settings

FIXTURES = Path(__file__).parent / "fixtures"
TAGGED = (FIXTURES / "photo-with-location.jpg").read_bytes()
SALON = "/v1/lounge/zones/salon"


def letters(image: bytes = TAGGED) -> str:
    return base64.b64encode(image).decode()


def test_location_and_notes_are_dropped_and_the_picture_kept():
    assert b"HIDDEN-NOTE" in TAGGED and b"Exif" in TAGGED
    clean = clean_jpeg(TAGGED + b"<script>after the picture</script>")
    assert b"HIDDEN-NOTE" not in clean and b"Exif" not in clean and b"script" not in clean
    assert clean.startswith(b"\xff\xd8") and clean.endswith(b"\xff\xd9")
    # The compressed picture itself is byte for byte the same.
    scan = TAGGED[TAGGED.index(b"\xff\xda") :]
    assert clean.endswith(scan)
    assert clean_jpeg(clean) == clean


def test_a_progressive_photo_keeps_every_scan():
    data = (FIXTURES / "photo-progressive.jpg").read_bytes()
    assert data.count(b"\xff\xda") > 1
    assert clean_jpeg(data).count(b"\xff\xda") == data.count(b"\xff\xda")


@pytest.mark.parametrize("data", [
    b"", b"\xff\xd8", b"GIF89a" + b"\0" * 400, b"<svg onload=alert(1)>" + b" " * 400,
    TAGGED[:200], TAGGED[: len(TAGGED) // 2], TAGGED[:-2],
    b"\xff\xd8" + b"\xff\xd9" * 100, b"\xff\xd8" + b"\xff\xe1\x00\x01" * 60,
    b"\xff\xd8" + b"\xff" * 500, TAGGED + b"\0" * PHOTO_BYTES,
    (FIXTURES / "photo-not-square.jpg").read_bytes(),
])
def test_anything_else_is_refused(data):
    with pytest.raises(BadPhoto):
        clean_jpeg(data)


@pytest.fixture
def client(monkeypatch):
    require_isolated()
    with sessions()() as db, db.begin():
        for model in (LoungeTicket, LoungeBan, LoungeBlock):
            db.execute(delete(model))
    monkeypatch.setattr(settings(), "lounge_access", "everyone")
    monkeypatch.setattr(LoungeService, "_rate", lambda *args, **kwargs: None)
    monkeypatch.setattr(RoomService, "_rate", lambda *args, **kwargs: None)
    with TestClient(app) as client:
        yield client


def someone(client, name="Mira", linked=False):
    headers = linked_player(client) if linked else player(client)
    saved = client.put("/v1/profile", headers=headers, json={"name": name, "avatar": 1})
    assert saved.status_code == 200, saved.text
    return headers


def save(client, headers, **data):
    return client.put("/v1/profile/photo", headers=headers, json={"image": letters(), **data})


def seen(client, headers, *ids) -> list[str]:
    read = client.post("/v1/photos", headers=headers, json={"ids": list(ids)})
    assert read.status_code == 200, read.text
    return [photo["id"] for photo in read.json()["photos"]]


def test_a_guest_can_add_change_and_delete_their_own_photo(client):
    mira = someone(client)
    first = save(client, mira)
    assert first.status_code == 200 and first.json()["photo_public"] is False
    photo = first.json()["photo"]
    read = client.post("/v1/photos", headers=mira, json={"ids": [photo]}).json()["photos"]
    assert base64.b64decode(read[0]["image"]) == clean_jpeg(TAGGED)
    second = save(client, mira).json()["photo"]
    assert second != photo and seen(client, mira, photo, second) == [second]
    # Changing a name keeps the photo.
    renamed = client.put("/v1/profile", headers=mira, json={"name": "Mia", "avatar": 2}).json()
    assert renamed["photo"] == second
    gone = client.delete("/v1/profile/photo", headers=mira).json()
    assert gone["photo"] is None and seen(client, mira, second) == []
    with sessions()() as db:
        assert db.scalar(
            select(func.count()).select_from(ProfilePhoto)
            .where(ProfilePhoto.user_id == user_of(mira))
        ) == 0


def test_a_photo_needs_a_name_first_and_a_real_picture(client):
    nameless = player(client)
    assert save(client, nameless).status_code == 409
    mira = someone(client)
    refused = client.put("/v1/profile/photo", headers=mira, json={"image": letters(b"x" * 300)})
    assert refused.status_code == 422 and "another photo" in refused.json()["detail"]
    assert client.put("/v1/profile/photo", headers=mira, json={}).status_code == 409
    assert client.put("/v1/profile/photo", headers=mira, json={"image": "%%%"}).status_code == 422


def test_only_people_in_the_same_room_see_a_private_photo(client):
    mira, ravi, stranger = someone(client), someone(client, "Ravi"), someone(client, "Nila")
    photo = save(client, mira).json()["photo"]
    assert seen(client, ravi, photo) == []
    room = create(client, mira)
    joined = client.post(
        "/v1/rooms/join", headers=ravi, json={"invite": room["code"], "name": "Ravi"}
    ).json()
    looks = {member["name"]: member["photo"] for member in joined["members"]}
    assert photo in looks.values() and looks["Ravi"] is None
    assert seen(client, ravi, photo) == [photo]
    assert seen(client, stranger, photo, str(uuid4())) == []
    client.post(f"/v1/rooms/{room['id']}/leave", headers=ravi)
    assert seen(client, ravi, photo) == []


def test_a_block_hides_photos_both_ways(client):
    mira, ravi = someone(client, linked=True), someone(client, "Ravi", linked=True)
    photos = [
        save(client, who, public=True, confirmed_adult=True).json()["photo"]
        for who in (mira, ravi)
    ]
    assert set(seen(client, mira, *photos)) == set(photos)
    with sessions()() as db, db.begin():
        db.add(LoungeBlock(blocker_id=user_of(mira), blocked_id=user_of(ravi)))
    assert seen(client, mira, *photos) == [photos[0]]
    assert seen(client, ravi, *photos) == [photos[1]]


def test_strangers_see_a_photo_only_when_an_adult_with_google_says_so(client):
    guest, mira, visitor = someone(client), someone(client, linked=True), someone(client, "Nila")
    assert save(client, guest, public=True, confirmed_adult=True).status_code == 403
    assert save(client, mira, public=True).status_code == 422
    photo = save(client, mira).json()["photo"]
    for headers in (mira, visitor):
        assert client.post(SALON + "/enter", headers=headers).status_code == 200

    def in_salon():
        people = client.get(SALON + "/people", headers=visitor).json()["people"]
        return next(p["photo"] for p in people if p["id"] == user_of(mira))

    assert in_salon() is None and seen(client, visitor, photo) == []
    shown = client.put(
        "/v1/profile/photo", headers=mira, json={"public": True, "confirmed_adult": True}
    )
    assert shown.json()["photo"] == photo and shown.json()["photo_public"] is True
    assert in_salon() == photo and seen(client, visitor, photo) == [photo]
    client.put("/v1/profile/photo", headers=mira, json={"public": False})
    assert in_salon() is None and seen(client, visitor, photo) == []


def test_a_listed_room_shows_strangers_only_public_photos(client):
    host = someone(client, linked=True)
    photo = save(client, host).json()["photo"]
    room = create(client, host)
    path = f"/v1/rooms/{room['id']}"
    assert client.get(path, headers=host).json()["members"][0]["photo"] == photo
    listed = client.post(path + "/listing", headers=host, json={"listed": True})
    assert listed.status_code == 200, listed.text
    assert client.get(path, headers=host).json()["members"][0]["photo"] is None


def test_a_room_strangers_could_join_never_shows_a_private_photo_again(client):
    """Ending the listing does not ask the strangers at the table to leave."""
    host, visitor = someone(client, linked=True), someone(client, "Nila", linked=True)
    photo = save(client, host).json()["photo"]
    room = create(client, host)
    path = f"/v1/rooms/{room['id']}"

    def shown(where=path):
        members = client.get(where, headers=visitor).json()["members"]
        return next(m["photo"] for m in members if m["id"] == user_of(host))

    client.post(path + "/listing", headers=host, json={"listed": True})
    client.post("/v1/rooms/join", headers=visitor, json={"invite": room["code"], "name": "Nila"})
    assert shown() is None and seen(client, visitor, photo) == []
    # The host closes the listing, and the visitor is still at the table.
    client.post(path + "/listing", headers=host, json={"listed": False})
    assert shown() is None and seen(client, visitor, photo) == []
    # The room becomes a private party, with an extra table for a second game.
    party = client.put(path + "/party", headers=host, json={"zone": "garden", "locked": False})
    assert party.status_code == 200, party.text
    for guest in (host, visitor):
        floor = client.post(
            path + "/party/pulse", headers=guest, json={"zone": "garden", "x": 0, "z": 0},
        )
        assert floor.status_code == 200, floor.text
    assert [guest["photo"] for guest in floor.json()["people"]] == [None, None]
    table = client.post(path + "/party/tables", headers=host, json={
        "zone": "garden", "slot": 1, "game_id": "uno", "capacity": 4,
    })
    assert table.status_code == 201, table.text
    assert [member["photo"] for member in table.json()["members"]] == [None]
    assert seen(client, visitor, photo) == []
    # Friends still find each other's photos in a room that was always private.
    private = create(client, host)
    client.post("/v1/rooms/join", headers=visitor, json={"invite": private["code"], "name": "Nila"})
    assert shown(f"/v1/rooms/{private['id']}") == photo and seen(client, visitor, photo) == [photo]


@pytest.mark.parametrize("end", ["claim", "leave", "game"])
def test_a_listing_that_ends_by_itself_leaves_photos_hidden(client, end):
    host, visitor = someone(client, linked=True), someone(client, "Nila", linked=True)
    photo = save(client, visitor).json()["photo"]
    room = create(client, host)
    path = f"/v1/rooms/{room['id']}"
    client.post(path + "/listing", headers=host, json={"listed": True})
    client.post("/v1/rooms/join", headers=visitor, json={"invite": room["code"], "name": "Nila"})
    if end == "game":
        moved = client.put(path + "/settings", headers=host, json={
            "game_id": "checkers", "capacity": 2, "settings": {},
        })
        assert moved.status_code == 200, moved.text
    elif end == "leave":
        assert client.post(path + "/leave", headers=host).status_code == 200
    else:
        with sessions()() as db, db.begin():
            db.get(Member, (room["id"], user_of(host))).seen_at = 0
        assert client.post(path + "/claim-host", headers=visitor).status_code == 200
    with sessions()() as db:
        ended = db.get(Room, room["id"])
        assert ended.listed_at is None and ended.met_strangers
    members = client.get(path, headers=visitor).json()["members"]
    assert photo not in [member["photo"] for member in members]


def test_only_a_moderator_can_take_down_a_photo(client, monkeypatch):
    mira, owner = someone(client, linked=True), someone(client, "Owner", linked=True)
    photo = save(client, mira, public=True, confirmed_adult=True).json()["photo"]
    path = f"/v1/lounge/photos/{user_of(mira)}"
    assert client.delete(path, headers=owner).status_code == 403
    monkeypatch.setattr(settings(), "lounge_owner_id", user_of(owner))
    assert client.delete(path, headers=owner).status_code == 204
    assert seen(client, owner, photo) == [] and seen(client, mira, photo) == []
    with sessions()() as db:
        profile = db.get(Profile, user_of(mira))
        assert profile.photo is None and profile.photo_public is False
