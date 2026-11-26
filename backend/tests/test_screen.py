"""A shared screen shows only what everyone at the table can see.

The screen's table is the engine's projection for a viewer with no seat. For
every registered game, at its smallest and largest room, these tests play a
real match from legal moves and check at every step that the screen carries
nothing a seated player cannot also see: no hand, ticket, dice, pick before a
reveal, deck order or seed, and no controls.
"""

import json
import random

import pytest
from room_helpers import most_seats
from test_playthroughs import choose

from app.games.registry import ENGINES
from app.rooms.views import SCREEN_VIEWER, screen_table

# Steps per match. Long enough to pass reveals, prizes and round ends in every
# game; Trio can wander for thousands of random moves, which adds nothing here.
STEPS = 400

# Values that differ per viewer without being anyone's secret: the screen's own
# empty seat ("you are not blind", "you have 0 points") and fixed rule text the
# engine shows to the seats it concerns. Each is the watcher knowing less.
VIEWER_RELATIVE = {
    "teen-patti": {"detail.blind"},
    "gem-market": {"detail.reservation_limit", "detail.return_count"},
    "sea-salt-paper": {
        "detail.own_bonus", "detail.own_points",
        "detail.ending_consequences.last_chance", "detail.ending_consequences.stop",
    },
    # A watcher is not a spymaster: it sees every card as an operative does.
    "word-agents": {"detail.role"},
}
# Placeholders that mean "not shown".
UNKNOWN = {("word-agents", "community.color", "unknown")}


def leaves(value, path=(), out=None):
    """Every non-empty scalar in a projection, keyed by its path (list positions dropped)."""
    out = set() if out is None else out
    if isinstance(value, dict):
        for key, item in value.items():
            leaves(item, (*path, key), out)
    elif isinstance(value, list):
        for item in value:
            leaves(item, path, out)
    elif value is not None and value != "":
        out.add((".".join(path), json.dumps(value)))
    return out


def secrets(game_id, state, players):
    """Private cards straight from the engine state, per player."""
    found = {}
    for player in players:
        own = []
        hands = state.get("hands")
        if isinstance(hands, dict):
            own += [card for card in hands.get(player, []) if isinstance(card, str)]
        if game_id in {"holdem", "teen-patti"}:
            own += state["players"][player]["cards"]
        found[player] = own
    return found


def check(game_id, state, players):
    screen = screen_table(game_id, state)
    wire = screen.model_dump(mode="json")
    text = json.dumps(wire)
    assert screen.actions == [] and screen.hand == []
    assert '"deck"' not in text and '"seed"' not in text and '"bag"' not in text
    # Common knowledge: whatever the screen shows, every seat also sees.
    seats = [leaves(ENGINES[game_id].project_view(state, p).model_dump(mode="json")) for p in players]
    exempt = VIEWER_RELATIVE.get(game_id, set())
    for path, value in leaves(wire):
        if path == "message" or path in exempt or (game_id, path, json.loads(value)) in UNKNOWN:
            continue
        assert all((path, value) in seat for seat in seats), (game_id, path, value)
    # A card held in hand is private until every seat can see it (a showdown).
    seat_text = [json.dumps(ENGINES[game_id].project_view(state, p).model_dump(mode="json")) for p in players]
    for player, own in secrets(game_id, state, players).items():
        for card in own:
            if all(json.dumps(card) in seen for seen in seat_text):
                continue
            assert json.dumps(card) not in text, (game_id, player, card)
    detail = wire["detail"]
    if game_id == "quiz-night":
        assert detail["my_answer"] is None
        reveal = detail["reveal"]
        # Picks appear only once this question is revealed.
        assert reveal is None or reveal["number"] == detail["question"]["number"]
        if reveal is None:
            assert "picks" not in json.dumps(detail)
    if game_id == "housie":
        # No ticket and no marks: only the called numbers and the prizes.
        assert detail["ticket"] == [] and detail["marked"] == []
        assert detail["called"] == state["called"]
    if game_id == "liars-dice" and state["phase"] != "finished" and not state.get("reveal"):
        assert detail["dice"] == []
    return screen


@pytest.mark.parametrize("game_id", list(ENGINES))
@pytest.mark.parametrize("maximum", [False, True])
def test_the_screen_shows_only_common_knowledge_through_a_real_match(game_id, maximum):
    engine = ENGINES[game_id]
    count = most_seats(engine.manifest.max_players) if maximum else engine.manifest.min_players
    players = [f"player-{i}" for i in range(count)]
    state = engine.setup(players, {s.key: s.default for s in engine.manifest.settings}, seed=29)
    randomizer = random.Random(41)
    for _ in range(STEPS):
        check(game_id, state, players)
        if state["phase"] == "finished":
            break
        turn = engine.project_view(state, players[0]).current_player
        if turn is None or not engine.legal_actions(state, turn):
            turn = next((p for p in players if engine.legal_actions(state, p)), None)
            if turn is None:
                break
        state = engine.apply_action(state, turn, choose(engine.project_view(state, turn), randomizer))
    check(game_id, state, players)


def test_no_player_can_hold_the_screen_viewer_id():
    # Player ids are UUIDs; the screen's viewer id is not one, so no seat matches it.
    from uuid import UUID

    with pytest.raises(ValueError):
        UUID(SCREEN_VIEWER)


def test_a_quiz_screen_counts_answers_without_showing_picks():
    engine = ENGINES["quiz-night"]
    players = ["p0", "p1", "p2"]
    state = engine.setup(players, {}, seed=4)
    from app.core.contracts import Action

    state = engine.apply_action(state, "p0", Action(type="answer", choice="2"))
    screen = screen_table("quiz-night", state).model_dump(mode="json")["detail"]
    assert screen["answered"] == ["p0"] and screen["my_answer"] is None and screen["reveal"] is None
    # The player who answered sees their own pick; the screen never does.
    assert engine.project_view(state, "p0").detail["my_answer"] == 2
    for player in players[1:]:
        state = engine.apply_action(state, player, Action(type="answer", choice="1"))
    revealed = screen_table("quiz-night", state).model_dump(mode="json")["detail"]["reveal"]
    assert revealed and revealed["picks"] == {"p0": 2, "p1": 1, "p2": 1}
