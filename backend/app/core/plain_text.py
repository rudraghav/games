"""Rules for short plain text people type for others to read.

Shared by Two truths' statements and lounge chat bubbles, so both refuse the
same tricks: control characters, invisible or direction-changing characters
(which can make text read differently from what was typed, or disguise a
repeat) and links.
"""

import re
import unicodedata

# Bidirectional overrides and isolates can make text read differently from what was
# typed, and invisible spaces can disguise a repeated statement. The joiners U+200C
# and U+200D stay allowed: Indic scripts and emoji sequences need them.
INVISIBLE = {chr(code) for code in [*range(0x202A, 0x202F), *range(0x2066, 0x206A),
                                     0x200B, 0x2060, 0xFEFF]}
# A link of any kind: a scheme, "www." or a host name ending in a common domain.
LINK = re.compile(
    r"[a-z][a-z0-9+.-]*://|\bwww\.|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\."
    r"(?:com|in|net|org|io|co|me|ly|app|dev|xyz|info|biz|link|gg|tv|site|online|shop)\b",
    re.IGNORECASE,
)


def has_hidden_characters(text: str) -> bool:
    """Line breaks, control characters, or invisible and direction-changing ones."""
    return any(
        unicodedata.category(ch) in {"Cc", "Zl", "Zp"} or ch in INVISIBLE for ch in text
    )


def collapse(text: str) -> str:
    """Trimmed, with every run of spaces made one space."""
    return " ".join(text.split())


def has_link(text: str) -> bool:
    return LINK.search(text) is not None


def same(one: str, two: str) -> bool:
    """The same words, ignoring spacing and case."""
    return collapse(one).casefold() == collapse(two).casefold()
