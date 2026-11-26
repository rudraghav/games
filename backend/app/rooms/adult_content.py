"""Hold a room's adult (18+) edition back from members who have not confirmed.

Engines stay pure and project one shared table; the room layer decides who may
read it. Each game with an adult edition registers two things here: whether a
room's settings turn that edition on, and how to strip every adult text from a
projection. A human member sees the full projection only after their own
confirmation is stored on their membership (`room_members.adult_confirmed_at`).
Bots never receive room views, so they are unaffected.
"""

from collections.abc import Callable
from dataclasses import dataclass

from app.core.contracts import GameView

# Shown in place of the engine's message, which can name the adult fates.
HELD_BACK = "This room uses the 18+ edition. Confirm you are 18 or older to see the table."
REFUSED = "Confirm you are 18 or older before playing this room's 18+ edition."


def _truth_or_dare(view: GameView) -> GameView:
    """Keep the table's shape and every number; drop prompt text, candidates and fates."""
    detail = dict(view.detail)
    detail["fates"] = None
    for key in ("prompt", "last_result"):
        value = detail.get(key)
        if isinstance(value, dict):
            detail[key] = {**value, "text": None, "candidates": None}
    # Action labels spell out the fates and candidates; an unconfirmed member
    # cannot act on the prompt anyway (the service refuses it).
    return view.model_copy(update={"detail": detail, "actions": [], "message": HELD_BACK})


@dataclass(frozen=True)
class AdultEdition:
    enabled: Callable[[dict[str, bool]], bool]
    redact: Callable[[GameView], GameView]


ADULT_EDITIONS: dict[str, AdultEdition] = {
    "truth-or-dare": AdultEdition(
        enabled=lambda settings: bool(settings.get("adults_only", False)),
        redact=_truth_or_dare,
    ),
}


def adult_room(game_id: str, settings: dict[str, bool]) -> bool:
    """Whether a room's game and settings use an adult edition."""
    edition = ADULT_EDITIONS.get(game_id)
    return bool(edition and edition.enabled(settings))


def held_back(game_id: str, settings: dict[str, bool], confirmed_at: float | None, is_bot: bool) -> bool:
    """Whether this member must confirm before seeing or acting on the room's adult text."""
    return not is_bot and confirmed_at is None and adult_room(game_id, settings)


def redact(view: GameView) -> GameView:
    edition = ADULT_EDITIONS.get(view.game_id)
    return edition.redact(view) if edition else view
