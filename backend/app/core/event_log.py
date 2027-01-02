"""Count-only product events (`games.lounge.*`, `games.room.*`) that reach hosted logs.

Vercel's Python runtime does not run uvicorn's logging setup, so INFO lines on
`uvicorn.error` never reach the deployment's logs. `severity_logger` gives a logger
its own handler: INFO to stdout, WARNING and above to stderr. `app.ai_logging` uses it too.

Callers log counts and reasons only: never names, ids or message text.
"""

import logging
import sys
from threading import RLock

LOGGER_NAME = "games.events"
_HANDLER_NAME = "games.events.stream"
_CONFIG_LOCK = RLock()


class _SeverityStreamHandler(logging.StreamHandler):
    def emit(self, record: logging.LogRecord) -> None:
        # Vercel classifies stdout as INFO and stderr as ERROR. Keep routine lines
        # off stderr and retain the original WARNING/ERROR in the prefix.
        self.stream = sys.stderr if record.levelno >= logging.WARNING else sys.stdout
        super().emit(record)


def severity_logger(name: str, handler_name: str) -> logging.Logger:
    """One INFO logger with a single owned, severity-routed handler."""
    with _CONFIG_LOCK:
        logger = logging.getLogger(name)
        logger.disabled = False
        logger.setLevel(logging.INFO)
        logger.propagate = False
        handler = next((item for item in logger.handlers if item.name == handler_name), None)
        if handler is None:
            handler = _SeverityStreamHandler()
            handler.set_name(handler_name)
            logger.addHandler(handler)
        handler.setLevel(logging.INFO)
        handler.setFormatter(logging.Formatter("%(levelname)s %(message)s"))
        return logger


def event_logger() -> logging.Logger:
    return severity_logger(LOGGER_NAME, _HANDLER_NAME)
