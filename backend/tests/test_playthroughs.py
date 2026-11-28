"""Exercise complete matches from legal viewer decisions, at both seat limits."""

import random

import pytest

from app.games.registry import ENGINES


def choose(view, randomizer):
    options = view.actions
    if view.game_id == "shithead":
        from app.bots import choose_action

        memory = getattr(randomizer, "palace_memory", {})
        decision = choose_action(view, view.current_player, memory.get(view.current_player))
        memory[view.current_player] = decision.memory
        randomizer.palace_memory = memory
        return decision.action
    if view.game_id.startswith("uno"):
        calls = [o for o in options if o.action.type == "uno"]
        plays = [o for o in options if o.action.type == "play"]
        option = randomizer.choice(calls or plays or options)
    elif view.game_id.startswith("deal") or view.game_id.startswith("monopoly"):
        properties = [o for o in options if o.action.type == "property"]
        useful = [o for o in options if o.action.type not in {"rearrange", "end_turn"}]
        option = randomizer.choice(properties or useful or options)
    elif view.game_id == "blackjack":
        option = next((o for o in options if o.action.type in {"stand", "decline"}), options[0])
    elif view.game_id in {"holdem", "teen-patti"}:
        option = next(
            (o for o in options if o.action.type in {"call", "check", "show"}), options[-1]
        )
    elif view.game_id == "rummy":
        option = next((o for o in options if o.action.type == "fold"), options[0])
    elif view.game_id == "gem-market":
        buys = [o for o in options if o.action.type == "buy"]
        option = randomizer.choice(buys or options)
    elif view.game_id == "secret-santa":
        # Nothing forces an organiser to draw, so take the draw whenever the list
        # allows one; every other step stays a random legal edit.
        draws = [o for o in options if o.action.type == "draw"]
        option = randomizer.choice(draws or options)
    elif view.game_id == "two-truths" and view.phase == "writing":
        # Three different statements, a random lie, then lock in. Voting stays random.
        own = view.detail["own"]
        blank = [o for o in options if o.action.type == "write" and not own["statements"][o.action.slot]]
        if blank:
            words = ("one", "two", "three")
            return blank[0].action.model_copy(update={"choice": f"Galactic fact {words[blank[0].action.slot]}"})
        locks = [o for o in options if o.action.type == "lock"]
        option = locks[0] if locks else randomizer.choice([o for o in options if o.action.type == "mark_lie"])
    else:
        option = randomizer.choice(options)
    action = option.action
    if option.input == "amount":
        action = action.model_copy(update={"amount": option.minimum})
    elif option.input == "cards":
        cards = option.eligible_cards
        if view.game_id == "bluff":
            # A Bluff play is one to four cards of the hand, never the whole
            # eligible list, so the generic "submit everything" is not legal here.
            cards = randomizer.sample(cards, randomizer.randint(option.minimum, option.maximum))
        action = action.model_copy(update={"cards": cards})
    elif option.input == "text":
        action = action.model_copy(update={"choice": "galactic"})
    return action


@pytest.mark.parametrize("game_id", [g for g in ENGINES if g != "tarot"])
@pytest.mark.parametrize("maximum", [False, True])
def test_complete_match_at_each_player_limit(game_id, maximum):
    engine = ENGINES[game_id]
    count = engine.manifest.max_players if maximum else engine.manifest.min_players
    players = [f"player-{i}" for i in range(count)]
    state = engine.setup(players, {s.key: s.default for s in engine.manifest.settings}, seed=31)
    randomizer = random.Random(73)
    for _ in range(5000):
        if state["phase"] == "finished":
            break
        turn = engine.project_view(state, players[0]).current_player
        if turn is None or not engine.legal_actions(state, turn):
            # Anyone may act (Quiz night's reveal review): the first seat that can.
            turn = next(p for p in players if engine.legal_actions(state, p))
        view = engine.project_view(state, turn)
        assert view.actions, (game_id, view.phase)
        state = engine.apply_action(state, turn, choose(view, randomizer))
    assert state["phase"] == "finished", f"{game_id} did not complete within its bounded scenario"
    if engine.manifest.play_mode == "cooperative":
        # A completed cooperative defeat has no individual winner. Finished
        # phase/outcome is authoritative; it must not be relabeled as a draw.
        assert engine.outcome(state) == state["winners"]
        assert state["winners"] in [[], players]
        if not state["winners"]:
            scores = {player.score for player in engine.project_view(state, players[0]).players}
            assert len(scores) == 1  # The team shares its result on defeat too.
    elif engine.manifest.play_mode == "solo":
        view = engine.project_view(state, players[0])
        assert view.winners == (players if view.players[0].score > 0 else [])
    else:
        assert state["winners"] or state.get("draw")
    assert all(not engine.legal_actions(state, player) for player in players)
