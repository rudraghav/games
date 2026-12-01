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


@dataclass(frozen=True)
class Zone:
    id: str
    name: str
    games: frozenset[str]
    # In the order listed rooms take them (nearest the doorway first). Must match
    # the web layout (`apps/web/src/features/lounge/world/model/layout.ts`); a test checks.
    tables: tuple[Table, ...] = ()

    def table(self, table_id: str) -> Table | None:
        return next((table for table in self.tables if table.id == table_id), None)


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
            tables=(
                Table("t3", 6), Table("t6", 4), Table("t2", 6),
                Table("t5", 5), Table("t1", 6), Table("t4", 4),
            ),
        ),
    )
}


def zone_of(game_id: str) -> Zone | None:
    """The zone whose directory shows this game's listed tables, if any."""
    return next((zone for zone in ZONES.values() if game_id in zone.games), None)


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
