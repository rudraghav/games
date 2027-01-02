"""What becomes of a seat when the host removes its player during a match.

Today a player who leaves mid-match keeps their seat and the table pauses until
they return or the host ends the match (see `RoomService.manage("leave")`). A
removed player never returns, so the room service decides instead, per game:

- "bot": a new bot takes the seat and plays it to the end from that seat's own
  authorized projection, as lobby bots do. The engine state is untouched except
  that the removed player's id is replaced by the bot's (`hand_seat`), so the
  hand, score and turn order carry over and nobody learns anything new.
- "end": the match ends as abandoned, exactly as the host's "abandon" (and the
  last person's leave) records it (`abandoned_result`), the room back in the
  lobby. Used where a bot cannot stand in fairly.

Games register an exception here, as `adult_content.py` registers 18+ editions.
"""

from typing import Any, Literal

SeatRule = Literal["bot", "end"]

# Games whose match ends when a player is removed, with the reason.
ENDS_ON_REMOVAL: dict[str, str] = {
    # Each spotlight round is the removed person's own typed statements; a bot
    # cannot stand behind them, and they may be why the person was removed.
    "two-truths": "the removed person's own statements are the round",
}


def seat_rule(game_id: str) -> SeatRule:
    from app.bots import supports_bots

    return "end" if game_id in ENDS_ON_REMOVAL or not supports_bots(game_id) else "bot"


def abandoned_result() -> dict[str, Any]:
    """The saved result of a match nobody finished. A new one each time, as the column keeps it."""
    return {"abandoned": True, "winners": [], "scores": {}}


def hand_seat(value: Any, old: str, new: str) -> Any:
    """`value` with every reference to player `old` replaced by `new`.

    A reference is a whole string or a dict key equal to `old`; player ids are
    UUIDs, so nothing else can match. Returns a new structure; `value` is unchanged.
    """
    if isinstance(value, str):
        return new if value == old else value
    if isinstance(value, dict):
        return {(new if key == old else key): hand_seat(item, old, new) for key, item in value.items()}
    if isinstance(value, list | tuple):
        return type(value)(hand_seat(item, old, new) for item in value)
    return value
