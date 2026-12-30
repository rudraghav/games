"""The one registry of lounge zones and which games' tables each one shows.

A zone is a shared space people walk around in. Each zone runs as instances of
at most `ZONE_CAPACITY` people; the server assigns the instance. A game belongs
to at most one zone; a listed room appears in the directory of its game's zone.
"""

from dataclasses import dataclass

ZONE_CAPACITY = 50
# New arrivals fill the fullest copy below this, so a zone feels lively; a new copy
# opens only when every copy has reached it. The rest, up to the hard cap, is room
# for people who already hold a ticket there.
SOFT_CAPACITY = 40


@dataclass(frozen=True)
class Table:
    id: str
    cushions: int


# Every destination starts with the same six tables, in directory order.
# The layout test checks the positions' seat counts against the web map.
TABLES = (
    Table("t3", 6), Table("t6", 4), Table("t2", 6),
    Table("t5", 5), Table("t1", 6), Table("t4", 4),
)


@dataclass(frozen=True)
class Zone:
    id: str
    name: str
    games: frozenset[str]
    # A stable storage prefix, never sent to clients. Old salon listings use t3 or NULL.
    # In other zones both a reserved table and automatic placement carry the zone mark.
    prefix: str
    emote: str | None = None
    tables: tuple[Table, ...] = TABLES

    def spot_key(self, table_id: str = "") -> str | None:
        """The stored lounge_spot for a table, or for any free table if omitted."""
        return self.prefix + table_id or None

    @property
    def placements(self) -> dict[str | None, str | None]:
        """Only these stored spots authorize a listing in this zone."""
        return {self.spot_key(): None, **{self.spot_key(t.id): t.id for t in self.tables}}

    def table(self, table_id: str) -> Table | None:
        return next((table for table in self.tables if table.id == table_id), None)


ZONES: dict[str, Zone] = {
    zone.id: zone
    for zone in (
        Zone(
            "salon",
            "Salon",
            frozenset({
                "uno", "uno-no-mercy", "deal", "deal-no-mercy", "holdem", "rummy",
                "teen-patti", "blackjack", "skyjo", "flip-7", "trio", "the-gang",
                "six-nimmt", "sea-salt-paper", "shithead", "bluff", "twenty-nine",
            }),
            prefix="",
        ),
        Zone(
            "terrace",
            "Monsoon terrace",
            frozenset({
                "spill-or-chill", "most-likely", "hot-seat", "would-you-rather",
                "two-truths", "truth-or-dare",
            }),
            prefix="terr:",
            emote="/lanterns",
        ),
        Zone(
            "garden",
            "Moonlit garden",
            frozenset({"four-in-a-row", "boop", "mancala", "checkers", "reversi"}),
            prefix="gard:",
            emote="/koi",
        ),
        Zone(
            "reef",
            "Coral club",
            frozenset({"azul", "gem-market", "liars-dice"}),
            prefix="reef:",
            emote="/bubbles",
        ),
        # Activity venues keep the private party seating contract. No public
        # game is listed twice. Practice scores stay on the playing device.
        Zone("dunes", "Dune Palace", frozenset(), prefix="dune:", emote="/beacons"),
        Zone("frat", "Frat House", frozenset(), prefix="frat:", emote="/rally"),
        # Seen from straight above, on a floor about three times as large.
        Zone("beach", "Beach house", frozenset(), prefix="bech:", emote="/bonfire"),
        Zone("fair", "Night fair", frozenset(), prefix="fair:", emote="/fireworks"),
        Zone("lodge", "Snow lodge", frozenset(), prefix="snow:", emote="/lights"),
        Zone(
            "stars",
            "Starlight observatory",
            frozenset({"word-agents", "housie", "quiz-night"}),
            prefix="star:",
            emote="/planets",
        ),
    )
}


def zone_of(game_id: str) -> Zone | None:
    """The zone whose directory shows this game's listed tables, if any."""
    return next((zone for zone in ZONES.values() if game_id in zone.games), None)


def is_listed(game_id: str, listed_at: float | None, spot: str | None) -> bool:
    """A dormant salon listing on an old, reconfigured room grants no new audience."""
    zone = zone_of(game_id)
    return listed_at is not None and zone is not None and spot in zone.placements


def topic(zone: str, instance: int) -> str:
    """The private Realtime channel of one zone instance."""
    return f"lounge:{zone}:{instance}"


def inbox(zone_topic: str, user_id: str) -> str:
    """One ticket holder's private channel on a zone instance (chat bubbles)."""
    return f"{zone_topic}:to:{user_id}"


def choose_instance(counts: dict[int, int]) -> int:
    """The copy a newcomer joins, from live people per copy (not counting them).

    The fullest copy below the soft cap, lowest number on a tie; when every copy
    is at the soft cap, the lowest number not in use.
    """
    open_ = [(-people, number) for number, people in counts.items() if people < SOFT_CAPACITY]
    if open_:
        return min(open_)[1]
    number = 1
    while number in counts:
        number += 1
    return number
