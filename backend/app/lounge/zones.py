"""The one registry of lounge zones and which games' tables each one shows.

A zone is a shared space people walk around in. Each zone runs as instances of
at most `ZONE_CAPACITY` people; the server assigns the instance. A game belongs
to at most one zone; a listed room appears in the directory of its game's zone.
"""

from dataclasses import dataclass

ZONE_CAPACITY = 50


@dataclass(frozen=True)
class Zone:
    id: str
    name: str
    games: frozenset[str]


ZONES: dict[str, Zone] = {
    zone.id: zone
    for zone in (
        Zone(
            "salon",
            "Salon",
            # Card games. Other zones (tarot tent, quiz hall, party pit, stage) come later.
            frozenset({
                "uno", "uno-no-mercy", "deal", "deal-no-mercy", "holdem", "rummy",
                "teen-patti", "blackjack", "skyjo", "flip-7", "trio", "the-gang",
                "six-nimmt", "sea-salt-paper", "shithead", "bluff", "twenty-nine",
            }),
        ),
    )
}


def zone_of(game_id: str) -> Zone | None:
    """The zone whose directory shows this game's listed tables, if any."""
    return next((zone for zone in ZONES.values() if game_id in zone.games), None)


def topic(zone: str, instance: int) -> str:
    """The private Realtime channel of one zone instance."""
    return f"lounge:{zone}:{instance}"
