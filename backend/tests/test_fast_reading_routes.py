"""Fast-reading model routing with mock transports only: no provider traffic, no real keys."""

import json

import httpx
import pytest
from test_gemini import provider_body
from test_tarot import example_reading

from app.games.tarot import reading
from app.games.tarot.reading import ReadingLimitError, ReadingView, generate_reading
from app.settings import settings

CARDS = ["major-00", "cups-03", "swords-10"]
STANDARD_KEY, PAID_KEY = "standard-test-key", "paid-test-key"


@pytest.fixture(autouse=True)
def routes(monkeypatch):
    from app.games.tarot.characters import find_character

    pairs = [("Chihiro", "Spirited Away"), ("Miles Morales", "Spider-Man: Into the Spider-Verse"),
             ("Leslie Knope", "Parks and Recreation")]
    monkeypatch.setattr(reading, "reference_candidates",
                        lambda *_args, **_kwargs: [[find_character(*pair)] for pair in pairs])
    config = settings()
    for name, value in {
        "gemini_api_key": STANDARD_KEY, "gemini_paid_api_key": PAID_KEY,
        "tarot_model": "gemini-3.5-flash-lite", "tarot_paid_model": "gemini-4-hydrogen",
        "tarot_paid_fallback_model": "gemini-3.5-flash-lite-paid-fallback",
        "tarot_provider_order": ["gemini"],
    }.items():
        monkeypatch.setattr(config, name, value)


def transport(monkeypatch, responses):
    real = httpx.Client
    calls: list[httpx.Request] = []

    def respond(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return responses[min(len(calls) - 1, len(responses) - 1)]

    monkeypatch.setattr(reading.httpx, "Client", lambda **kwargs: real(transport=httpx.MockTransport(respond), **kwargs))
    return calls


def ok() -> httpx.Response:
    return httpx.Response(200, json=provider_body(json.dumps(example_reading(CARDS))))


def sent(calls):
    return [(call.headers["x-goog-api-key"], json.loads(call.content)["model"]) for call in calls]


def test_a_fast_reading_uses_the_paid_key_and_model_and_reserves_the_paid_budget(monkeypatch):
    calls = transport(monkeypatch, [ok()])
    budgets = []
    result = generate_reading(CARDS, "Synthetic question", fast=True,
                              before_attempt=lambda paid=False: budgets.append(paid))
    assert sent(calls) == [(PAID_KEY, "gemini-4-hydrogen")]
    assert budgets == [True]
    assert result.reader == "fast" and result._served_model == "gemini-4-hydrogen"
    assert result.model_dump()["reader"] == "fast"
    assert ReadingView(status="complete", reading=result).api_tier == "paid"


def test_a_standard_reading_never_sees_the_paid_key(monkeypatch):
    calls = transport(monkeypatch, [ok()])
    budgets = []
    result = generate_reading(CARDS, "Synthetic question", before_attempt=lambda paid=False: budgets.append(paid))
    assert sent(calls) == [(STANDARD_KEY, "gemini-3.5-flash-lite")]
    assert budgets == [False]
    assert result.reader is None and "reader" not in result.model_dump()
    assert ReadingView(status="complete", reading=result).api_tier == settings().tarot_api_tier


def test_without_a_paid_key_a_fast_slot_still_reads_on_the_standard_path(monkeypatch):
    monkeypatch.setattr(settings(), "gemini_paid_api_key", "")
    calls = transport(monkeypatch, [ok()])
    result = generate_reading(CARDS, "Synthetic question", fast=True)
    assert sent(calls) == [(STANDARD_KEY, "gemini-3.5-flash-lite")]
    assert result.reader is None


@pytest.mark.parametrize("status", [402, 429, 503])
def test_paid_failures_fall_back_to_the_paid_fallback_then_the_standard_reader(monkeypatch, status):
    calls = transport(monkeypatch, [httpx.Response(status), httpx.Response(status), ok()])
    result = generate_reading(CARDS, "Synthetic question", fast=True)
    assert sent(calls) == [
        (PAID_KEY, "gemini-4-hydrogen"),
        (PAID_KEY, "gemini-3.5-flash-lite-paid-fallback"),
        (STANDARD_KEY, "gemini-3.5-flash-lite"),
    ]
    assert result.reader is None


def test_the_paid_fallback_model_can_write_the_fast_reading(monkeypatch):
    calls = transport(monkeypatch, [httpx.Response(503), ok()])
    result = generate_reading(CARDS, "Synthetic question", fast=True)
    assert [model for _, model in sent(calls)] == ["gemini-4-hydrogen", "gemini-3.5-flash-lite-paid-fallback"]
    assert result.reader == "fast" and result._served_model == "gemini-3.5-flash-lite-paid-fallback"


def test_a_spent_paid_budget_skips_the_paid_routes_without_a_transmission(monkeypatch):
    calls = transport(monkeypatch, [ok()])
    budgets = []

    def reserve(paid=False):
        budgets.append(paid)
        if paid:
            raise ReadingLimitError("Paid budget spent.")

    result = generate_reading(CARDS, "Synthetic question", fast=True, before_attempt=reserve)
    assert sent(calls) == [(STANDARD_KEY, "gemini-3.5-flash-lite")]
    assert budgets == [True, False]
    assert result.reader is None


def test_a_refusal_on_the_paid_route_does_not_seek_another_reader(monkeypatch):
    blocked = httpx.Response(400, json={"error": {"code": "SAFETY"}})
    calls = transport(monkeypatch, [blocked, ok()])
    with pytest.raises(reading.ReadingOutputError):
        generate_reading(CARDS, "Synthetic question", fast=True)
    assert len(calls) == 1
