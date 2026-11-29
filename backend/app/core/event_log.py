"""Count-only product events (`games.lounge.*`, `games.room.*`) that reach hosted logs.

Vercel's Python runtime does not run uvicorn's logging setup, so INFO lines on
`uvicorn.error` never reach the deployment's logs. This logger owns one handler,
like `app.ai_logging`: INFO to stdout, WARNING and above to stderr.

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
        # Vercel classifies stdout as INFO and stderr as ERROR.
        self.stream = sys.stderr if record.levelno >= logging.WARNING else sys.stdout
        super().emit(record)


def event_logger() -> logging.Logger:
    """One INFO logger with a single owned, severity-routed handler."""
    with _CONFIG_LOCK:
        logger = logging.getLogger(LOGGER_NAME)
        logger.disabled = False
        logger.setLevel(logging.INFO)
        logger.propagate = False
        handler = next((item for item in logger.handlers if item.name == _HANDLER_NAME), None)
        if handler is None:
            handler = _SeverityStreamHandler()
            handler.set_name(_HANDLER_NAME)
            logger.addHandler(handler)
        handler.setLevel(logging.INFO)
        handler.setFormatter(logging.Formatter("%(levelname)s %(message)s"))
        return logger
