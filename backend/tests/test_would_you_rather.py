"""Would you rather: the fourth party mode. Pick a side and guess the room's majority."""

import json
import random
from collections import Counter
from pathlib import Path

import pytest

from app.bots import choose_action
from app.core.contracts import Action, RuleError
from app.games.party.engine import PartyEngine
from app.games.party.prompts import WOULD_RATHER, render_would_rather
from app.games.registry import ENGINES
from app.rooms.public_history import LABELS, family, public_move
from app.rooms.views import SCREEN_VIEWER, screen_table

ID = "would-you-rather"
ENGINE = PartyEngine(ID)
CHOICES = ["a:a", "a:b", "b:a", "b:b", "pass"]


def pick(state, player, choice):
    return ENGINE.apply_action(state, player, Action(type="pick", choice=choice))


def test_pack_has_sixty_original_two_option_prompts_and_a_listing():
    assert len(WOULD_RATHER) == len(set(WOULD_RATHER)) == 60
    options = [option for pair in WOULD_RATHER for option in pair]
    assert all(len(pair) == 2 and pair[0] != pair[1] for pair in WOULD_RATHER)
    assert len({option.casefold() for option in options}) == 120
    assert all(10 <= len(option) < 60 and option[0].isupper() and not option.endswith((".", "?"))
               for option in options)
    listing = Path(__file__).parents[1] / "app/games/party/WOULD_YOU_RATHER.md"
    assert listing.read_text() == render_would_rather()


def test_manifest_matches_the_other_party_modes():
    manifest = ENGINES[ID].manifest
    others = [ENGINES[m].manifest for m in ("most-likely", "hot-seat", "spill-or-chill")]
    assert (manifest.name, manifest.family) == ("Would you rather", "party")
    assert all((manifest.min_players, manifest.max_players) == (o.min_players, o.max_players) == (3, 16)
               for o in others)
    assert manifest.rules_version == others[0].rules_version
    assert [s.key for s in manifest.settings] == ["sip_prompts"]
    assert "60 original prompts" in manifest.rules[0] and manifest.bots_supported
    assert family(ID) == "party" and LABELS["party"]["pick"] == "Locked a choice"
    for players in [["a", "b"], ["a"] * 3, [str(i) for i in range(17)]]:
        with pytest.raises(RuleError):
            ENGINE.setup(players, {})


def test_everyone_picks_at_once_and_one_decision_locks_both_parts():
    state = ENGINE.setup(["a", "b", "c"], {}, seed=2)
    view = ENGINE.project_view(state, "c")
    assert view.phase == "pick" and view.detail["prompt"] == "Would you rather…"
    assert view.detail["options"] == list(WOULD_RATHER[state["deck"][0]])
    assert [o.action.choice for o in view.actions] == CHOICES
    assert [o.label for o in view.actions][:2] == ["A · I think most pick A", "A · I think most pick B"]
    state = pick(state, "c", "b:a")
    assert ENGINE.legal_actions(state, "c") == []
    assert ENGINE.project_view(state, "c").detail["own_choice"] == "b:a"
    for actor, choice in [("c", "a:a"), ("outsider", "a:a"), ("a", "a:c"), ("a", "a"), ("a", "b:pass"),
                          ("a", "")]:
        with pytest.raises(RuleError):
            pick(state, actor, choice)
    with pytest.raises(RuleError):
        ENGINE.apply_action(state, "a", Action(type="next_prompt"))
    with pytest.raises(RuleError):
        ENGINE.apply_action(state, "a", Action(type="vote", choice="a:a"))


def test_picks_and_guesses_stay_hidden_until_everyone_submits():
    players = ["a", "b", "c", "d"]
    state = ENGINE.setup(players, {}, seed=3)
    one, other = pick(state, "b", "a:a"), pick(state, "b", "b:b")
    for viewer in ["a", "c", "d", SCREEN_VIEWER]:
        assert ENGINE.project_view(one, viewer) == ENGINE.project_view(other, viewer)
    assert screen_table(ID, one) == screen_table(ID, other)
    hidden = ENGINE.project_view(one, "a").detail
    assert hidden["submitted"] == ["b"] and hidden["own_choice"] is None and hidden["result"] is None
    for player, choice in [("a", "a:b"), ("c", "b:a")]:
        one = pick(one, player, choice)
    assert one["phase"] == "pick"
    one = pick(one, "d", "pass")
    revealed = ENGINE.project_view(one, "c").detail["result"]
    assert one["phase"] == "reveal" and revealed == screen_table(ID, one).detail["result"]
    assert revealed["choices"] == {"a": "a", "b": "a", "c": "b", "d": "pass"}
    assert revealed["predictions"] == {"a": "b", "b": "a", "c": "a", "d": None}


@pytest.mark.parametrize("decisions, majority, points", [
    # Two A, one B: everyone who guessed A scores, whatever they picked.
    ({"a": "a:a", "b": "a:b", "c": "b:a"}, "a", {"a": 1, "b": 0, "c": 1}),
    ({"a": "b:b", "b": "b:a", "c": "a:b"}, "b", {"a": 1, "b": 0, "c": 1}),
    # An even split has no majority: nobody scores.
    ({"a": "a:a", "b": "b:b", "c": "pass"}, None, {"a": 0, "b": 0, "c": 0}),
    ({"a": "pass", "b": "pass", "c": "pass"}, None, {"a": 0, "b": 0, "c": 0}),
    # A passer neither counts nor scores.
    ({"a": "a:b", "b": "pass", "c": "pass"}, "a", {"a": 0, "b": 0, "c": 0}),
    ({"a": "a:a", "b": "pass", "c": "pass"}, "a", {"a": 1, "b": 0, "c": 0}),
])
def test_a_correct_guess_of_the_majority_scores_one(decisions, majority, points):
    state = ENGINE.setup(["a", "b", "c"], {}, seed=4)
    for player, choice in decisions.items():
        state = pick(state, player, choice)
    result = state["result"]
    assert result["answer"] == majority and result["points"] == points and state["scores"] == points
    assert sum(result["tallies"].values()) == 3


def test_full_matches_rotate_the_spotlight_twice_each_without_repeating_a_prompt():
    for count in (3, 16):
        players = [f"p{i}" for i in range(count)]
        state = ENGINE.setup(players, {}, seed=8)
        assert state == ENGINE.setup(players, {}, seed=8)
        randomizer = random.Random(count)
        prompts, spotlights = [], []
        while state["phase"] != "finished":
            view = ENGINE.project_view(state, players[0])
            if view.phase == "pick" and not state["decisions"]:
                prompts.append(tuple(view.detail["options"]))
                spotlights.append(view.detail["spotlight"])
            actor = view.current_player
            option = randomizer.choice(ENGINE.legal_actions(state, actor))
            before = json.dumps(state, sort_keys=True)
            after = ENGINE.apply_action(state, actor, option.action)
            assert json.dumps(state, sort_keys=True) == before
            event = public_move({p: ENGINE.project_view(state, p) for p in players},
                                {p: ENGINE.project_view(after, p) for p in players}, actor, option.action, 2)
            assert event.label in {"Locked a choice", "Started the next prompt"}
            assert option.action.choice not in event.model_dump_json() or option.action.choice == ""
            state = after
        assert len(prompts) == len(set(prompts)) == 2 * count
        assert Counter(spotlights) == dict.fromkeys(players, 2)
        assert state["winners"] == [p for p in players if state["scores"][p] == max(state["scores"].values())]
        assert sum(sum(h["points"].values()) for h in state["history"]) == sum(state["scores"].values())


def test_bots_pick_a_side_and_usually_guess_the_room_agrees():
    players = ["a", "b", "c"]
    state = ENGINE.setup(players, {}, seed=5)
    view = ENGINE.project_view(state, "b")
    decisions = Counter(choose_action(view, "b", {"seed": seed}).action.choice for seed in range(400))
    assert "pass" not in decisions and set(decisions) == {"a:a", "a:b", "b:a", "b:b"}
    agree = decisions["a:a"] + decisions["b:b"]
    assert 0.6 < agree / 400 < 0.8
    sides = decisions["a:a"] + decisions["a:b"]
    assert 0.4 < sides / 400 < 0.6
    # Another player's hidden pick changes neither the bot's view nor its decision.
    one, other = pick(state, "a", "a:a"), pick(state, "a", "b:b")
    assert ENGINE.project_view(one, "b") == ENGINE.project_view(other, "b")
    assert choose_action(ENGINE.project_view(one, "b"), "b", {"seed": 9}) == choose_action(
        ENGINE.project_view(other, "b"), "b", {"seed": 9})
