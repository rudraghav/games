"""Product events reach the deployment's logs: INFO on stdout, warnings on stderr."""

import logging

from app.core.event_log import _HANDLER_NAME, LOGGER_NAME, event_logger


def test_event_logger_prints_info_to_stdout_and_warnings_to_stderr(capsys):
    # Hosted, nothing configures uvicorn's loggers; the root logger stays at WARNING.
    logging.getLogger().setLevel(logging.WARNING)
    logger = event_logger()
    logger.info("games.lounge.enter zone=salon")
    logger.warning("games.lounge.example reason=test")
    out, err = capsys.readouterr()
    assert out == "INFO games.lounge.enter zone=salon\n"
    assert err == "WARNING games.lounge.example reason=test\n"


def test_event_logger_owns_one_handler_and_does_not_propagate():
    first, second = event_logger(), event_logger()
    assert first is second and first.name == LOGGER_NAME
    # (pytest may attach its own capture handlers; ours is there exactly once.)
    assert first.propagate is False
    assert [handler.name for handler in first.handlers].count(_HANDLER_NAME) == 1
