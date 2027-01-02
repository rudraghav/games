"""Private AI diagnostics, independent of the host's web-server log level.

Callers log only reviewed metadata: never questions, credentials, provider prose
or exception tracebacks. This logger does not configure third-party loggers.
"""

import logging

from app.core.event_log import severity_logger

LOGGER_NAME = "games.ai"
_HANDLER_NAME = "games.ai.metadata"


def get_ai_logger() -> logging.Logger:
    return severity_logger(LOGGER_NAME, _HANDLER_NAME)
