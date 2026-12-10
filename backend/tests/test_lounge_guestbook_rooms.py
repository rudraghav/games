"""The salon's guestbook (house-party B8): visits counted once a day on the visitor's own day,
one signed line per person per day, blocks hidden both ways, and who may remove a line."""

import time
from datetime import UTC, date, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from room_helpers import linked_player, player, require_isolated, user_of
from sqlalchemy import delete, select

from app.db import sessions
from app.lounge.service import LoungeService
from app.main import app
from app.models import LoungeBan, LoungeGuestbookEntry, LoungeTicket, LoungeVisit
from app.rooms.service import RoomService
from app.settings import settings

SALON = "/v1/lounge/zones/salon"
GUESTBOOK = SALON + "/guestbook"


@pytest.fixture
def client():
    require_isolated()
    # Each test starts with an empty lounge and guestbook in this disposable database.
    with sessions()() as db, db.begin():
        for model in (LoungeTicket, LoungeBan, LoungeVisit, LoungeGuestbookEntry):
            db.execute(delete(model))
    with TestClient(app) as client:
        yield client


@pytest.fixture
def flag(monkeypatch):
    config = settings()

    def set_flag(mode="everyone", owner=""):
        monkeypatch.setattr(config, "lounge_access", mode)
        monkeypatch.setattr(config, "lounge_owner_id", owner)
        monkeypatch.setattr(config, "lounge_allow_list", [])

    set_flag()
    return set_flag


@pytest.fixture
def unlimited(monkeypatch):
    monkeypatch.setattr(LoungeService, "_rate", lambda *args, **kwargs: None)
    monkeypatch.setattr(RoomService, "_rate", lambda *args, **kwargs: None)


def today() -> date:
    # The server's own day, as `server_day` works it out.
    return datetime.fromtimestamp(time.time(), UTC).date()


def visitor(client, name, linked=False):
    headers = linked_player(client) if linked else player(client)
    named = client.put("/v1/profile", headers=headers, json={"name": name, "avatar": 2})
    assert named.status_code == 200, named.text
    return headers


def enter(client, headers, day: date | None = None):
    body = {"day": day.isoformat()} if day else None
    entered = client.post(SALON + "/enter", headers=headers, json=body)
    assert entered.status_code == 200, entered.text


def book(client, headers, day: date | None = None):
    read = client.get(GUESTBOOK, headers=headers, params={"today": (day or today()).isoformat()})
    assert read.status_code == 200, read.text
    return read.json()


def sign(client, headers, body, day: date | None = None):
    return client.put(GUESTBOOK, headers=headers, json={"body": body, "day": (day or today()).isoformat()})


def test_a_visit_counts_once_a_day_on_the_visitors_own_day(client, flag, unlimited):
    ada, ben, cleo = visitor(client, "Ada"), visitor(client, "Ben"), visitor(client, "Cleo")
    enter(client, ada, today())
    enter(client, ada, today())  # Coming back the same day counts once.
    enter(client, ben)  # No day: the server's.
    yesterday = today() - timedelta(days=1)
    enter(client, cleo, yesterday)  # Late on their evening, an hour west of the server.
    days = book(client, ada)["days"]
    assert [d["day"] for d in days] == [(today() - timedelta(days=n)).isoformat() for n in range(7)]
    assert [d["visitors"] for d in days[:2]] == [2, 1]
    # A device whose date is days off counts on the server's day instead, and still enters.
    dave = visitor(client, "Dave")
    enter(client, dave, today() + timedelta(days=4))
    assert book(client, ada)["days"][0]["visitors"] == 3
    # The count never says who came.
    assert set(days[0]) == {"day", "visitors"}


def test_visits_are_kept_eight_days(client, flag, unlimited):
    ada = visitor(client, "Ada")
    enter(client, ada)
    with sessions()() as db, db.begin():
        ada_id = user_of(ada)
        for back in (7, 8, 9, 30):
            db.add(LoungeVisit(zone="salon", day=today() - timedelta(days=back), user_id=ada_id))
    enter(client, visitor(client, "Ben"))  # Any entry clears what is older than eight days.
    with sessions()() as db:
        kept = sorted(db.scalars(select(LoungeVisit.day)).all())
    assert kept == [today() - timedelta(days=8), today() - timedelta(days=7), today(), today()]


def test_signing_is_one_plain_line_a_day(client, flag, unlimited):
    ada = visitor(client, "Ada")
    enter(client, ada)
    for body, reason in (
        ("see https://example.com", "A line can't contain a link."),
        ("two\nlines", "A line can't contain line breaks or control characters."),
        ("x" * 81, "Sign in 80 characters or fewer."),
        ("   ", "Write something to sign."),
    ):
        refused = sign(client, ada, body)
        assert refused.status_code == 422, body
        assert reason in refused.text
    off = sign(client, ada, "Hello", today() + timedelta(days=3))
    assert off.status_code == 422 and "more than a day away" in off.json()["detail"]
    first = sign(client, ada, "  What   a night  ")
    assert first.status_code == 200, first.text
    line = first.json()
    assert line["body"] == "What a night" and line["name"] == "Ada" and line["mine"] is True
    assert line["day"] == today().isoformat()
    # Signing again the same day replaces the line, and keeps its id.
    again = sign(client, ada, "Best Uno ever").json()
    assert again["id"] == line["id"] and again["body"] == "Best Uno ever"
    read = book(client, ada)
    assert [entry["body"] for entry in read["entries"]] == ["Best Uno ever"]
    assert read["own"]["id"] == line["id"] and read["moderator"] is False
    # A new day is a new line.
    tomorrow = sign(client, ada, "Back again", today() + timedelta(days=1))
    assert tomorrow.status_code == 200 and tomorrow.json()["id"] != line["id"]


def test_lines_show_newest_first_and_never_across_a_block(client, flag, unlimited):
    ada, ben, cleo = visitor(client, "Ada"), visitor(client, "Ben"), visitor(client, "Cleo")
    for person, body in ((ada, "From Ada"), (ben, "From Ben"), (cleo, "From Cleo")):
        enter(client, person)
        assert sign(client, person, body).status_code == 200
    assert [e["body"] for e in book(client, cleo)["entries"]] == ["From Cleo", "From Ben", "From Ada"]
    assert client.post("/v1/lounge/blocks", headers=ada, json={"user_id": user_of(ben)}).status_code == 200
    assert [e["body"] for e in book(client, ada)["entries"]] == ["From Cleo", "From Ada"]
    # Both ways: the blocked person no longer sees the blocker's line either.
    assert [e["body"] for e in book(client, ben)["entries"]] == ["From Cleo", "From Ben"]
    # Everyone else still sees all three; counts are unchanged by blocks.
    cleo_view = book(client, cleo)
    assert len(cleo_view["entries"]) == 3 and cleo_view["days"][0]["visitors"] == 3
    # Lines older than the seven days shown are left out.
    with sessions()() as db, db.begin():
        db.add(LoungeGuestbookEntry(
            id=str(uuid4()), zone="salon", user_id=user_of(cleo), day=today() - timedelta(days=7),
            body="Last week", signed_at=time.time() - 7 * 86400,
        ))
    assert "Last week" not in [e["body"] for e in book(client, cleo)["entries"]]


def test_only_the_signer_or_a_moderator_removes_a_line(client, flag, unlimited):
    owner, ada, ben = visitor(client, "Owner", linked=True), visitor(client, "Ada"), visitor(client, "Ben")
    flag("everyone", owner=user_of(owner))
    for person in (owner, ada, ben):
        enter(client, person)
    ada_line = sign(client, ada, "From Ada").json()["id"]
    ben_line = sign(client, ben, "From Ben").json()["id"]
    refused = client.delete(f"{GUESTBOOK}/{ada_line}", headers=ben)
    assert refused.status_code == 403
    assert refused.json()["detail"] == "Only the person who signed a line, or a lounge moderator, can remove it."
    assert client.delete(f"{GUESTBOOK}/{ada_line}", headers=ada).status_code == 204
    assert book(client, owner)["moderator"] is True
    assert client.delete(f"{GUESTBOOK}/{ben_line}", headers=owner).status_code == 204
    assert book(client, owner)["entries"] == []
    for missing in (ada_line, str(uuid4()), "not-a-line"):
        assert client.delete(f"{GUESTBOOK}/{missing}", headers=owner).status_code == 404


def test_the_guestbook_is_read_and_signed_in_the_salon(client, flag, unlimited):
    owner, ada = visitor(client, "Owner", linked=True), visitor(client, "Ada")
    flag("everyone", owner=user_of(owner))
    # No ticket: enter the zone first.
    assert client.get(GUESTBOOK, headers=ada).status_code == 409
    assert sign(client, ada, "Hello").status_code == 409
    enter(client, ada)
    assert client.get(GUESTBOOK, headers=ada).status_code == 200
    # A zone ban ends the visit, and with it the guestbook.
    enter(client, owner)
    banned = client.post(SALON + "/bans", headers=owner, json={"user_id": user_of(ada), "reason": "abuse"})
    assert banned.status_code == 200, banned.text
    assert client.get(GUESTBOOK, headers=ada).status_code in (403, 409)
    assert sign(client, ada, "Hello").status_code in (403, 409)
    # The flag closes it like the rest of the lounge.
    flag("off", owner=user_of(owner))
    assert client.get(GUESTBOOK, headers=player(client)).status_code == 403


def test_signing_is_rate_limited_and_old_lines_are_dropped(client, flag):
    ada = visitor(client, "Ada")
    enter(client, ada)
    with sessions()() as db, db.begin():
        db.add(LoungeGuestbookEntry(
            id=str(uuid4()), zone="salon", user_id=user_of(ada), day=today() - timedelta(days=31),
            body="A month ago", signed_at=time.time() - 31 * 86400,
        ))
    statuses = [sign(client, ada, f"Line {n}").status_code for n in range(6)]
    assert statuses == [200, 200, 200, 200, 200, 429]
    with sessions()() as db:
        bodies = db.scalars(select(LoungeGuestbookEntry.body)).all()
    # Signing clears lines older than 30 days; today's line was replaced in place.
    assert bodies == ["Line 4"]
