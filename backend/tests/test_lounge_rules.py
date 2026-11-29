"""Pure lounge rules: the zone registry, channel names and the feature flag modes."""

import pytest
from pydantic import ValidationError

from app.auth import Identity
from app.games.registry import ENGINES
from app.lounge.access import is_lounge_moderator, lounge_open_to
from app.lounge.schemas import ReportInput, ZoneBanInput
from app.lounge.zones import ZONE_CAPACITY, ZONES, topic, zone_of
from app.settings import settings

OWNER = "0b1f5a8e-3c2d-4e6f-8a9b-0c1d2e3f4a5b"
FRIEND = "1c2e6b9f-4d3e-4f70-9bac-1d2e3f4a5b6c"
STRANGER = "2d3f7ca0-5e4f-4a81-8cbd-2e3f4a5b6c7d"


def test_zones_list_registered_multiplayer_games_once():
    assert ZONE_CAPACITY == 50
    assert set(ZONES) == {"salon"}
    seen: set[str] = set()
    for zone in ZONES.values():
        assert zone.id.isalpha() and zone.id.islower()
        for game_id in zone.games:
            assert game_id in ENGINES, game_id
            assert ENGINES[game_id].manifest.play_mode != "solo", game_id
            assert game_id not in seen, game_id
            seen.add(game_id)
    assert zone_of("uno") is ZONES["salon"] and zone_of("twenty-nine") is ZONES["salon"]
    assert zone_of("four-in-a-row") is None and zone_of("tarot") is None
    assert topic("salon", 3) == "lounge:salon:3"


@pytest.fixture
def flag(monkeypatch):
    config = settings()

    def set_flag(mode, owner="", allow=()):
        monkeypatch.setattr(config, "lounge_access", mode)
        monkeypatch.setattr(config, "lounge_owner_id", owner)
        monkeypatch.setattr(config, "lounge_allow_list", list(allow))

    return set_flag


def people():
    return Identity(OWNER, False), Identity(FRIEND, True), Identity(STRANGER, True)


def test_flag_modes(flag):
    owner, friend, stranger = people()
    flag("off", OWNER, [FRIEND])
    assert not any(lounge_open_to(p) for p in (owner, friend, stranger))
    assert is_lounge_moderator(owner) and not is_lounge_moderator(friend)
    flag("owner", OWNER, [FRIEND])
    assert [lounge_open_to(p) for p in (owner, friend, stranger)] == [True, False, False]
    flag("allow-list", OWNER, [FRIEND.upper()])
    assert [lounge_open_to(p) for p in (owner, friend, stranger)] == [True, True, False]
    flag("everyone")
    assert all(lounge_open_to(p) for p in (owner, friend, stranger))
    # Without a configured owner nobody moderates.
    assert not is_lounge_moderator(owner)


def test_the_flag_defaults_to_off():
    assert type(settings()).model_fields["lounge_access"].default == "off"
    assert type(settings()).model_fields["lounge_allow_list"].default == []


def test_report_and_ban_inputs_are_bounded():
    base = {"user_id": FRIEND, "zone": "salon", "reason": "spam"}
    assert ReportInput.model_validate(base).note == ""
    message = {"user_id": OWNER, "body": "hi", "sent_at": 1.0}
    assert len(ReportInput.model_validate({**base, "messages": [message] * 20}).messages) == 20
    for bad in (
        {**base, "messages": [message] * 21},
        {**base, "note": "x" * 501},
        {**base, "reason": "rude"},
        {**base, "user_id": "bot:" + "a" * 32},
        {**base, "messages": [{**message, "body": "x" * 301}]},
        {**base, "extra": True},
    ):
        with pytest.raises(ValidationError):
            ReportInput.model_validate(bad)
    assert ReportInput.model_validate({**base, "user_id": FRIEND.upper()}).user_id == FRIEND
    with pytest.raises(ValidationError):
        ZoneBanInput.model_validate({"user_id": FRIEND, "minutes": 0})
