"""Which room is drawn at which lounge table (pure)."""

from dataclasses import dataclass

from app.lounge.tables import assign_tables, holder
from app.lounge.zones import ZONES

SALON = ZONES["salon"]


@dataclass
class R:
    name: str
    lounge_spot: str | None = None


def spots(rooms):
    return [(room.name, spot) for room, spot in assign_tables(SALON, rooms)]


def test_started_rooms_keep_their_table_and_others_fill_in_order():
    rooms = [(R("new"), True), (R("started", "t3"), True), (R("older"), True)]
    assert spots(rooms) == [("new", "t6"), ("started", "t3"), ("older", "t2")]


def test_quiet_rooms_hold_nothing_and_a_duplicate_claim_falls_back():
    rooms = [(R("quiet", "t3"), False), (R("a", "t2"), True), (R("b", "t2"), True)]
    assert spots(rooms) == [("quiet", None), ("a", "t2"), ("b", "t3")]


def test_more_rooms_than_tables():
    rooms = [(R(str(i)), True) for i in range(8)]
    placed = spots(rooms)
    assert [spot for _, spot in placed[:6]] == ["t3", "t6", "t2", "t5", "t1", "t4"]
    assert placed[6:] == [("6", None), ("7", None)]


def test_holder_and_unknown_claims():
    rooms = [(R("x", "t9"), True), (R("y", "t5"), True)]
    assert holder(SALON, rooms, "t3").name == "x"
    assert holder(SALON, rooms, "t5").name == "y"
    assert holder(SALON, rooms, "t1") is None
