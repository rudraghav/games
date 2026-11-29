"""A removed player's seat handed to a bot mid-match: every game still plays to the end.

`removal.hand_seat` swaps one player id for another throughout the saved state.
For each game whose rule is "bot", a match is started, played part way, handed
over and then finished from legal moves, and no trace of the old id remains.
"""

import json
import random

import pytest
from test_playthroughs import choose

from app.bots import supports_bots
from app.games.registry import ENGINES
from app.rooms.removal import ENDS_ON_REMOVAL, hand_seat, seat_rule

OLD = "7d4c3a35-0a51-4b1e-9f53-0cc1d1f2a001"
NEW = "bot:" + "a" * 32
HANDED = [
    game_id for game_id, engine in ENGINES.items()
    if engine.manifest.play_mode != "solo" and seat_rule(game_id) == "bot"
]


def test_rules_cover_every_multiplayer_game():
    multiplayer = {g for g, e in ENGINES.items() if e.manifest.play_mode != "solo"}
    assert set(ENDS_ON_REMOVAL) <= multiplayer
    assert set(HANDED) == {g for g in multiplayer if supports_bots(g)} - set(ENDS_ON_REMOVAL)
    assert seat_rule("two-truths") == "end"
    assert seat_rule("uno") == "bot"


def test_hand_seat_replaces_whole_values_and_keys_only():
    state = {
        "players": [OLD, "other"], OLD: {"hand": [OLD + "x"]}, "turn": OLD,
        "pairs": [(OLD, 1)], "note": f"{OLD} wrote", "count": 3,
    }
    handed = hand_seat(state, OLD, NEW)
    assert handed == {
        "players": [NEW, "other"], NEW: {"hand": [OLD + "x"]}, "turn": NEW,
        "pairs": [(NEW, 1)], "note": f"{OLD} wrote", "count": 3,
    }
    assert state["turn"] == OLD  # The input is left as it was.


def _step(engine, state, players, randomizer):
    turn = engine.project_view(state, players[0]).current_player
    if turn is None or not engine.legal_actions(state, turn):
        turn = next(p for p in players if engine.legal_actions(state, p))
    view = engine.project_view(state, turn)
    return engine.apply_action(state, turn, choose(view, randomizer))


@pytest.mark.parametrize("game_id", HANDED)
def test_handed_seat_plays_to_the_end(game_id):
    engine = ENGINES[game_id]
    count = max(engine.manifest.min_players, 3 if engine.manifest.max_players >= 3 else 2)
    players = [f"9f0e2b6a-55c1-4d7e-8a1b-{i:012d}" for i in range(count)]
    players[1] = OLD
    state = engine.setup(players, {s.key: s.default for s in engine.manifest.settings}, seed=17)
    randomizer = random.Random(29)
    # A few moves in, never past the last one: the hand-over happens mid-match.
    for _ in range(6):
        following = _step(engine, state, players, randomizer)
        if following["phase"] == "finished":
            break
        state = following
    before = engine.project_view(state, OLD)
    state = json.loads(json.dumps(hand_seat(state, OLD, NEW)))
    players = [NEW if p == OLD else p for p in players]
    assert OLD not in json.dumps(state)
    after = engine.project_view(state, NEW)
    # The bot sits exactly where the person sat: same phase, hand and score.
    assert (after.phase, len(after.hand)) == (before.phase, len(before.hand))
    assert [p.id for p in after.players] == [NEW if p.id == OLD else p.id for p in before.players]
    assert {p.score for p in after.players if p.id == NEW} == {
        p.score for p in before.players if p.id == OLD
    }
    for _ in range(5000):
        if state["phase"] == "finished":
            break
        state = _step(engine, state, players, randomizer)
    assert state["phase"] == "finished", f"{game_id} did not finish after the hand-over"
    assert OLD not in json.dumps(state)
