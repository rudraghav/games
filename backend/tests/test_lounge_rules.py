"""Pure lounge rules: the zone registry, channel names and the feature flag modes."""

from datetime import UTC, date, datetime

import pytest
from pydantic import ValidationError

from app.auth import Identity
from app.games.registry import ENGINES
from app.lounge.access import is_lounge_moderator, lounge_open_to
from app.lounge.schemas import ReportInput, SayInput, ZoneBanInput
from app.lounge.service import may_repeat, near_today, server_day
from app.lounge.zones import (
    SOFT_CAPACITY,
    ZONE_CAPACITY,
    ZONES,
    choose_instance,
    inbox,
    is_listed,
    topic,
    zone_of,
)
from app.rooms.views import screen_table
from app.settings import settings

OWNER = "0b1f5a8e-3c2d-4e6f-8a9b-0c1d2e3f4a5b"
FRIEND = "1c2e6b9f-4d3e-4f70-9bac-1d2e3f4a5b6c"
STRANGER = "2d3f7ca0-5e4f-4a81-8cbd-2e3f4a5b6c7d"


def test_zones_list_registered_multiplayer_games_once():
    assert ZONE_CAPACITY == 50
    assert set(ZONES) == {
        "salon", "terrace", "garden", "reef", "stars", "dunes", "frat", "beach", "fair", "lodge",
    }
    seen: set[str] = set()
    for zone in ZONES.values():
        assert zone.id.isalpha() and zone.id.islower()
        for game_id in zone.games:
            assert game_id in ENGINES, game_id
            assert ENGINES[game_id].manifest.play_mode != "solo", game_id
            assert game_id not in seen, game_id
            seen.add(game_id)
    assert zone_of("uno") is ZONES["salon"] and zone_of("twenty-nine") is ZONES["salon"]
    assert zone_of("four-in-a-row") is ZONES["garden"] and zone_of("tarot") is None
    assert seen == {
        game_id for game_id, engine in ENGINES.items() if engine.manifest.play_mode != "solo"
    }
    assert topic("salon", 3) == "lounge:salon:3"


def test_zone_table_keys_fit_storage_and_never_share_an_audience():
    keys = set()
    for zone in ZONES.values():
        assert len(zone.placements) == len(zone.tables) + 1
        for key in zone.placements:
            assert key is None or len(key) <= 8
            assert key not in keys
            keys.add(key)
        for game_id in zone.games:
            game = ENGINES[game_id].manifest
            assert any(game.min_players <= t.cushions for t in zone.tables)
    assert ZONES["salon"].spot_key("t3") == "t3"
    assert ZONES["salon"].spot_key() is None


@pytest.mark.parametrize(("zone", "command"), [
    ("terrace", "/lanterns"), ("garden", "/koi"), ("reef", "/bubbles"), ("stars", "/planets"),
    ("dunes", "/beacons"), ("frat", "/rally"), ("beach", "/bonfire"), ("fair", "/fireworks"),
    ("lodge", "/lights"),
])
def test_only_the_local_object_can_repeat(zone, command):
    assert [z.id for z in ZONES.values() if may_repeat(command, z)] == [zone]
    assert not may_repeat(command + " later", ZONES[zone])
    assert may_repeat("/wave", ZONES[zone])


def test_every_zone_game_starts_and_can_be_watched_at_each_offered_capacity():
    for zone in ZONES.values():
        for game_id in sorted(zone.games):
            engine = ENGINES[game_id]
            rules = {s.key: s.default for s in engine.manifest.settings}
            for count in range(engine.manifest.min_players, min(engine.manifest.max_players, 6) + 1):
                players = [f"visitor-{seat}" for seat in range(count)]
                state = engine.setup(players, rules, seed=29)
                view = screen_table(game_id, state)
                assert not view.hand and not view.actions, (game_id, count)


def test_a_listing_requires_the_game_and_the_host_choice_to_share_a_zone():
    for zone in ZONES.values():
        for game_id in zone.games:
            for other in ZONES.values():
                for key in other.placements:
                    assert is_listed(game_id, 1, key) is (zone == other)
                    assert not is_listed(game_id, None, key)
    assert not is_listed("tarot", 1, None)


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


def test_newcomers_fill_the_fullest_copy_below_the_soft_cap():
    assert SOFT_CAPACITY == 40 < ZONE_CAPACITY
    assert choose_instance({}) == 1
    assert choose_instance({1: 5, 2: 30}) == 2  # Livelier, not least full.
    assert choose_instance({1: 30, 2: 30}) == 1  # A tie goes to the lowest number.
    assert choose_instance({1: 40, 2: 39}) == 2
    # Every copy at the soft cap (some above it, by people who already held tickets).
    assert choose_instance({1: 40, 2: 48, 4: 40}) == 3
    assert inbox("lounge:salon:2", OWNER) == f"lounge:salon:2:to:{OWNER}"


def test_chat_bubbles_are_short_plain_text():
    assert SayInput.model_validate({"body": "  Anyone   for Uno? "}).body == "Anyone for Uno?"
    assert SayInput.model_validate({"body": "नमस्ते 👋🏽"}).body == "नमस्ते 👋🏽"
    # Zero-width joiners stay: Indic scripts and emoji sequences need them.
    joined = "क्‍ष 👩‍💻"
    assert SayInput.model_validate({"body": joined}).body == joined
    assert len(SayInput.model_validate({"body": "x" * 140}).body) == 140
    for bad in ("x" * 141, "", "   ", "one\ntwo", "tab\there", "bell\x07", "hidden​space",
                "flip‮it", "see https://x.y", "www.example", "visit games.com"):
        with pytest.raises(ValidationError):
            SayInput.model_validate({"body": bad})
    with pytest.raises(ValidationError):
        SayInput.model_validate({"body": "hi", "user_id": OWNER})


def test_a_device_day_counts_only_within_a_day_of_the_servers():
    # Late evening on the server's clock: Kiribati is already a day ahead, Samoa a day behind.
    now = datetime(2026, 12, 10, 23, 30, tzinfo=UTC).timestamp()
    assert server_day(now) == date(2026, 12, 10)
    for day in (date(2026, 12, 9), date(2026, 12, 10), date(2026, 12, 11)):
        assert near_today(day, now) == day
    # Further off is a wrong clock, not a time zone.
    assert near_today(date(2026, 12, 12), now) is None
    assert near_today(date(2026, 12, 8), now) is None
    assert near_today(None, now) is None
