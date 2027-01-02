"""Explicit capture for application diagnostics that do not propagate to root."""

import pytest

from app.ai_logging import get_ai_logger
from app.core.event_log import event_logger
from app.settings import settings

# Shared room helpers assert too; keep pytest's detailed failure output for them.
pytest.register_assert_rewrite("room_helpers")


@pytest.fixture
def client():
    """The whole app on the disposable database; refuses to run on any other.

    Imported here so suites without this fixture do not load the app. A suite that
    needs more set-up defines its own `client`.
    """
    from fastapi.testclient import TestClient
    from room_helpers import require_isolated

    from app.main import app

    require_isolated()
    with TestClient(app) as value:
        yield value


@pytest.fixture(autouse=True)
def isolated_reading_credentials(monkeypatch):
    """Deterministic suites must never inherit real local provider credentials."""
    config = settings()
    monkeypatch.setattr(config, "gemini_api_key", "local-test-adapter")
    monkeypatch.setattr(config, "groq_api_key", "")
    monkeypatch.setattr(config, "cloudflare_api_token", "")
    monkeypatch.setattr(config, "cloudflare_account_id", "")


@pytest.fixture
def ai_caplog(caplog):
    logger = get_ai_logger()
    logger.addHandler(caplog.handler)
    try:
        yield caplog
    finally:
        logger.removeHandler(caplog.handler)


@pytest.fixture
def event_caplog(caplog):
    """Capture the count-only product events (`games.lounge.*`, `games.room.*`)."""
    logger = event_logger()
    logger.addHandler(caplog.handler)
    try:
        yield caplog
    finally:
        logger.removeHandler(caplog.handler)
