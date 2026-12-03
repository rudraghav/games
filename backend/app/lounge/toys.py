"""Drop-in toys in the lounge (house-party plan B4): roll a die, flip a coin, draw a card.

A toy travels as a chat bubble like an emote, but the server writes the result. A client
sends only the command (`/roll`); anything after it is ignored, so nobody picks their own
number. The result is drawn when the message is sent and exists nowhere before that, so
nobody can see it early. A high-card duel is two people drawing: both cards are public,
and each client compares them.
"""

from __future__ import annotations

import secrets

RANKS = ("2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A")
SUITS = ("S", "H", "D", "C")
TOYS = frozenset({"/roll", "/flip", "/draw"})


def toy_result(body: str) -> str | None:
    """The message a toy command becomes, or None when the body is not a toy."""
    words = body.split()
    command = words[0].lower() if words else ""
    if command == "/roll":
        return f"/roll {secrets.randbelow(6) + 1}"
    if command == "/flip":
        return f"/flip {secrets.choice(('heads', 'tails'))}"
    if command == "/draw":
        return f"/draw {secrets.choice(RANKS)}{secrets.choice(SUITS)}"
    return None
