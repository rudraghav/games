"""Two truths and a lie: writing, validation, seeded display order, votes, reveals,
scoring and privacy of every statement, lie and vote at every step."""

import json
import random
from collections import Counter
from pathlib import Path

import pytest

from app.bots import choose_action
from app.bots.context import Context
from app.bots.parlour import TALL_TALE, bot_set
from app.core.contracts import Action, RuleError
from app.games.registry import ENGINES
from app.games.two_truths.bot_sets import BOT_SETS, render_pack
from app.games.two_truths.engine import MAX_LENGTH, MIN_LENGTH, TwoTruthsEngine, clean
from app.rooms.public_history import LABELS, public_move
from app.rooms.views import SCREEN_VIEWER, screen_table

ENGINE = TwoTruthsEngine()
ID = "two-truths"


def statements(player):
    return [f"{player} canary statement {word}" for word in ("alpha", "beta", "gamma")]


def write_all(state, player, lie=0, engine=ENGINE, lock=True):
    for slot, text in enumerate(statements(player)):
        state = engine.apply_action(state, player, Action(type="write", slot=slot, choice=text))
    state = engine.apply_action(state, player, Action(type="mark_lie", slot=lie))
    if lock:
        state = engine.apply_action(state, player, Action(type="lock"))
    return state


def voting(players, seed=7, lies=None):
    state = ENGINE.setup(players, {}, seed=seed)
    for i, player in enumerate(players):
        state = write_all(state, player, (lies or {}).get(player, i % 3))
    assert state["phase"] == "voting"
    return state


def lie_position(state, player):
    return state["shuffles"][player].index(state["drafts"][player]["lie"])


# Manifest, registry and the bot pack


def test_manifest_is_the_documented_contract():
    manifest = ENGINES[ID].manifest
    assert (manifest.id, manifest.name, manifest.family) == (ID, "Two truths and a lie", "party")
    assert (manifest.min_players, manifest.max_players) == (3, 12)
    assert manifest.settings == [] and len(manifest.rules) == 7
    assert (manifest.score_order, manifest.play_mode) == ("high", "competitive")
    assert manifest.bots_supported
    assert ID in LABELS and set(LABELS[ID]) == {"write", "mark_lie", "lock", "vote", "reveal", "next"}


def test_bot_sets_are_original_valid_unique_and_listed():
    assert len(BOT_SETS) >= 40 and len(set(BOT_SETS)) == len(BOT_SETS)
    lines = [line for trio in BOT_SETS for line in trio]
    assert all(len(trio) == 3 for trio in BOT_SETS)
    assert len({line.casefold() for line in lines}) == len(lines)
    for line in lines:
        assert clean(line) == line and MIN_LENGTH <= len(line) <= MAX_LENGTH
        assert line[0].isupper() and line.endswith(".") and "http" not in line
    listing = Path(__file__).parents[1] / "app/games/two_truths/PACK.md"
    assert listing.read_text() == render_pack()


# Validation


@pytest.mark.parametrize("text, expected", [
    ("  I have   three cats  ", "I have three cats"),
    ("Ich spreche Deutsch", "Ich spreche Deutsch"),
    ("मैंने हिमालय देखा है", "मैंने हिमालय देखा है"),
    ("ನನಗೆ ಕ್ರಿಕೆಟ್ ಇಷ್ಟ", "ನನಗೆ ಕ್ರಿಕೆಟ್ ಇಷ್ಟ"),
    ("I once cooked for 40 people 👨‍🍳", "I once cooked for 40 people 👨‍🍳"),
    ("I scored 9.5 in my exams", "I scored 9.5 in my exams"),
    ("abc", "abc"),
    ("x" * MAX_LENGTH, "x" * MAX_LENGTH),
])
def test_statements_are_trimmed_and_ordinary_text_is_kept(text, expected):
    assert clean(text) == expected


@pytest.mark.parametrize("text", [
    "ab", "  ab  ", "x" * (MAX_LENGTH + 1), "two\nlines here", "tab\there", "null\x00here",
    "bell\x07ring", "evil ‮txet", "isolated ⁦text⁩", "zero​width space",
    "line separator", "see https://example.org", "visit www.example", "ping me at example.com",
    "my blog is me.in", "ftp://files", "shop.online is mine",
])
def test_short_long_control_characters_and_links_are_rejected(text):
    with pytest.raises(RuleError):
        clean(text)


def test_the_engine_validates_writes_and_rejects_repeats():
    state = ENGINE.setup(["a", "b", "c"], {}, seed=1)
    state = ENGINE.apply_action(state, "a", Action(type="write", slot=0, choice="  I can   juggle "))
    assert state["drafts"]["a"]["statements"][0] == "I can juggle"
    for bad in ["I CAN JUGGLE", "i can  juggle", "no", "line\nbreak", "go to www.site"]:
        with pytest.raises(RuleError):
            ENGINE.apply_action(state, "a", Action(type="write", slot=1, choice=bad))
    # The same slot may be rewritten with the same or new text until the lock.
    again = ENGINE.apply_action(state, "a", Action(type="write", slot=0, choice="I can Juggle"))
    assert again["drafts"]["a"]["statements"][0] == "I can Juggle"
    # A rejected write never mutates the saved state.
    assert state["drafts"]["a"]["statements"] == ["I can juggle", "", ""]
    # The text limits travel with the action.
    option = next(o for o in ENGINE.legal_actions(state, "a") if o.action.type == "write")
    assert (option.input, option.minimum, option.maximum) == ("text", MIN_LENGTH, MAX_LENGTH)


# Writing


def test_writing_is_simultaneous_editable_and_locks_once():
    players = ["a", "b", "c"]
    state = ENGINE.setup(players, {}, seed=3)
    kinds = [o.action.type for o in ENGINE.legal_actions(state, "c")]
    assert kinds == ["write"] * 3 + ["mark_lie"] * 3  # no lock until ready
    state = write_all(state, "c", lie=2, lock=False)
    assert "lock" in [o.action.type for o in ENGINE.legal_actions(state, "c")]
    # Change of mind before locking: a new lie and a rewritten statement.
    state = ENGINE.apply_action(state, "c", Action(type="mark_lie", slot=1))
    state = ENGINE.apply_action(state, "c", Action(type="write", slot=1, choice="I was born on a train"))
    state = ENGINE.apply_action(state, "c", Action(type="lock"))
    assert state["drafts"]["c"] == {
        "statements": ["c canary statement alpha", "I was born on a train", "c canary statement gamma"],
        "lie": 1}
    assert ENGINE.legal_actions(state, "c") == []
    for action in [Action(type="lock"), Action(type="write", slot=0, choice="Something new"),
                   Action(type="mark_lie", slot=0)]:
        with pytest.raises(RuleError):
            ENGINE.apply_action(state, "c", action)
    view = ENGINE.project_view(state, "a")
    assert view.detail["ready"] == ["c"] and view.detail["round"] is None
    assert view.current_player == "a" and state["phase"] == "writing"
    state = write_all(state, "a")
    assert state["phase"] == "writing" and ENGINE.project_view(state, "b").current_player == "b"
    state = write_all(state, "b")
    assert state["phase"] == "voting" and state["round"] == 0
    assert ENGINE.project_view(state, "b").detail["ready"] == ["c", "a", "b"]


def test_lock_needs_three_statements_and_a_marked_lie():
    state = ENGINE.setup(["a", "b", "c"], {}, seed=3)
    with pytest.raises(RuleError):
        ENGINE.apply_action(state, "a", Action(type="lock"))
    state = ENGINE.apply_action(state, "a", Action(type="mark_lie", slot=1))
    with pytest.raises(RuleError):
        ENGINE.apply_action(state, "a", Action(type="lock"))
    # The lie already marked is not offered again.
    with pytest.raises(RuleError):
        ENGINE.apply_action(state, "a", Action(type="mark_lie", slot=1))
    state = write_all(state, "a", lie=0, lock=False)
    ENGINE.apply_action(state, "a", Action(type="lock"))


@pytest.mark.parametrize("actor, action", [
    ("outsider", Action(type="write", slot=0, choice="I am not seated")),
    ("a", Action(type="write", slot=3, choice="A fourth statement")),
    ("a", Action(type="write", slot=0, choice="Hello there", target="b")),
    ("a", Action(type="mark_lie", slot=5)),
    ("a", Action(type="mark_lie", slot=0, choice="x")),
    ("a", Action(type="vote", choice="0")),
    ("a", Action(type="reveal")),
    ("a", Action(type="next")),
    ("a", Action(type="lock", amount=1)),
])
def test_forged_and_out_of_phase_writing_actions_are_rejected(actor, action):
    state = ENGINE.setup(["a", "b", "c"], {}, seed=3)
    with pytest.raises(RuleError):
        ENGINE.apply_action(state, actor, action)


# Rounds, votes and reveals


def test_rounds_go_in_seat_order_and_only_voters_vote():
    players = ["a", "b", "c", "d"]
    state = voting(players)
    view = ENGINE.project_view(state, "a")
    assert view.detail["round"]["spotlight"] == "a" and view.detail["round"]["number"] == 1
    assert ENGINE.legal_actions(state, "a") == []  # spotlight, nobody has voted yet
    votes = [o for o in ENGINE.legal_actions(state, "b")]
    assert [o.action.choice for o in votes] == ["0", "1", "2"]
    assert [o.label for o in votes] == view.detail["round"]["statements"]
    state = ENGINE.apply_action(state, "c", Action(type="vote", choice="2"))
    # Once anyone has voted, every seat (spotlight too) may reveal; c cannot vote again.
    assert [o.action.type for o in ENGINE.legal_actions(state, "a")] == ["reveal"]
    assert [o.action.type for o in ENGINE.legal_actions(state, "c")] == ["reveal"]
    assert [o.action.type for o in ENGINE.legal_actions(state, "b")] == ["vote"] * 3 + ["reveal"]
    for actor, action in [("c", Action(type="vote", choice="1")), ("a", Action(type="vote", choice="0")),
                          ("b", Action(type="vote", choice="3")), ("b", Action(type="vote", choice="-1")),
                          ("outsider", Action(type="vote", choice="0")), ("b", Action(type="next"))]:
        with pytest.raises(RuleError):
            ENGINE.apply_action(state, actor, action)
    spotlights = []
    while state["phase"] != "finished":
        spotlights.append(ENGINE.project_view(state, "a").detail["round"]["spotlight"])
        for voter in [p for p in players if p != spotlights[-1] and p not in state["votes"]]:
            state = ENGINE.apply_action(state, voter, Action(type="vote", choice="0"))
        if state["phase"] == "reveal":
            assert [o.action.type for o in ENGINE.legal_actions(state, "d")] == ["next"]
            state = ENGINE.apply_action(state, "d", Action(type="next"))
    assert spotlights == players and len(state["reveals"]) == 4
    assert all(not ENGINE.legal_actions(state, p) for p in players)
    for action in [Action(type="next"), Action(type="vote", choice="0"), Action(type="reveal")]:
        with pytest.raises(RuleError):
            ENGINE.apply_action(state, "b", action)


def test_reveal_when_everyone_has_voted_shows_the_lie_and_every_vote():
    players = ["a", "b", "c", "d"]
    state = voting(players)
    lie = lie_position(state, "a")
    wrong = (lie + 1) % 3
    state = ENGINE.apply_action(state, "b", Action(type="vote", choice=str(lie)))
    state = ENGINE.apply_action(state, "c", Action(type="vote", choice=str(wrong)))
    assert state["phase"] == "voting"
    state = ENGINE.apply_action(state, "d", Action(type="vote", choice=str(wrong)))
    assert state["phase"] == "reveal"
    reveal = ENGINE.project_view(state, "c").detail["reveal"]
    assert reveal == {
        "number": 1, "spotlight": "a",
        "statements": [statements("a")[i] for i in state["shuffles"]["a"]],
        "lie": lie, "votes": {"b": lie, "c": wrong, "d": wrong}, "voted": ["b", "c", "d"],
        "correct": ["b"], "fooled": ["c", "d"], "points": {"a": 2, "b": 1, "c": 0, "d": 0},
    }
    assert reveal["statements"][lie] == statements("a")[state["drafts"]["a"]["lie"]]
    assert state["scores"] == {"a": 2, "b": 1, "c": 0, "d": 0}
    assert ENGINE.project_view(state, "b").players[1].count == 1  # correct guesses


def test_an_early_reveal_counts_no_vote_as_neither_right_nor_fooled():
    players = ["a", "b", "c", "d"]
    state = voting(players)
    lie = lie_position(state, "a")
    state = ENGINE.apply_action(state, "b", Action(type="vote", choice=str((lie + 1) % 3)))
    state = ENGINE.apply_action(state, "d", Action(type="reveal"))
    reveal = state["reveals"][-1]
    assert reveal["votes"] == {"b": (lie + 1) % 3, "c": None, "d": None}
    assert reveal["fooled"] == ["b"] and reveal["correct"] == []
    assert state["scores"] == {"a": 1, "b": 0, "c": 0, "d": 0}
    # The spotlight player may reveal too.
    state = ENGINE.apply_action(state, "c", Action(type="next"))
    state = ENGINE.apply_action(state, "a", Action(type="vote", choice="1"))
    state = ENGINE.apply_action(state, "b", Action(type="reveal"))
    assert state["phase"] == "reveal" and state["reveals"][-1]["spotlight"] == "b"


def test_scoring_totals_and_shared_wins():
    players = ["a", "b", "c"]
    state = voting(players)
    # Round a: b right, c fooled. Round b: a fooled, c fooled. Round c: a right, b right.
    plan = {"a": {"b": True, "c": False}, "b": {"a": False, "c": False}, "c": {"a": True, "b": True}}
    for spotlight in players:
        lie = lie_position(state, spotlight)
        for voter, right in plan[spotlight].items():
            state = ENGINE.apply_action(state, voter, Action(type="vote", choice=str(lie if right else (lie + 1) % 3)))
        if state["phase"] == "reveal":
            state = ENGINE.apply_action(state, "a", Action(type="next"))
    assert state["phase"] == "finished"
    # a: 1 (fooled c) + 1 (right on c) = 2; b: 1 + 2 (fooled a, c) + 1 = 4; c: 0.
    assert state["scores"] == {"a": 2, "b": 4, "c": 0} and state["winners"] == ["b"]
    assert state["correct"] == {"a": 1, "b": 2, "c": 0}
    # A tie for the top shares the win.
    tied = voting(players)
    for spotlight in players:
        lie = lie_position(tied, spotlight)
        for voter in [p for p in players if p != spotlight]:
            tied = ENGINE.apply_action(tied, voter, Action(type="vote", choice=str(lie)))
        if tied["phase"] == "reveal":
            tied = ENGINE.apply_action(tied, "c", Action(type="next"))
    assert tied["scores"] == {"a": 2, "b": 2, "c": 2} and tied["winners"] == players
    final = ENGINE.project_view(tied, "a")
    assert final.phase == "finished" and final.detail["reveal"] == tied["reveals"][-1]
    assert len(final.detail["reveals"]) == 3 and final.current_player is None


def test_applying_a_move_never_mutates_its_input():
    state = ENGINE.setup(["a", "b", "c"], {}, seed=2)
    before = json.dumps(state, sort_keys=True)
    ENGINE.apply_action(state, "a", Action(type="write", slot=0, choice="I like chai"))
    assert json.dumps(state, sort_keys=True) == before


# Seeded display order


def test_the_seed_decides_the_display_order_and_repeats():
    players = [f"p{i}" for i in range(12)]
    assert ENGINE.setup(players, {}, seed=11) == ENGINE.setup(players, {}, seed=11)
    assert ENGINE.setup(players, {}, seed=11)["shuffles"] != ENGINE.setup(players, {}, seed=12)["shuffles"]
    assert all(sorted(order) == [0, 1, 2] for order in ENGINE.setup(players, {}, seed=11)["shuffles"].values())


def test_the_shown_order_is_a_uniform_shuffle_so_position_never_gives_the_lie_away():
    """Everyone types the lie last; where it is shown must not depend on that."""
    shown = Counter()
    orders = Counter()
    for seed in range(600):
        state = voting(["a", "b", "c"], seed=seed, lies={"a": 2, "b": 2, "c": 2})
        detail = ENGINE.project_view(state, "b").detail
        position = detail["round"]["statements"].index(statements("a")[2])
        assert position == lie_position(state, "a")
        shown[position] += 1
        orders[tuple(state["shuffles"]["a"])] += 1
    assert len(orders) == 6
    assert all(150 <= shown[position] <= 250 for position in range(3)), shown


# Privacy at every step


def perturbed(state, viewer):
    """The same table with everything the viewer may not know changed."""
    other = json.loads(json.dumps(state))
    spotlight_index = state["round"] if state["phase"] != "writing" else -1
    for i, player in enumerate(state["order"]):
        if player == viewer:
            continue
        if i > spotlight_index or (i == spotlight_index and state["phase"] == "writing"):
            # Not yet in the spotlight: statements, lie and display order are private.
            other["drafts"][player] = {"statements": ["Changed one", "Changed two", "Changed three"],
                                       "lie": (state["drafts"][player]["lie"] or 0) + 1 if state["drafts"][player]["lie"] != 2 else 0}
            other["shuffles"][player] = list(reversed(state["shuffles"][player]))
        elif i == spotlight_index and state["phase"] == "voting":
            # In the spotlight: statements are shown, the lie is not.
            typed = state["drafts"][player]["lie"]
            other["drafts"][player]["lie"] = (typed + 1) % 3
    if state["phase"] == "voting":
        # Who voted, and in which order, is public; what they voted is not.
        other["votes"] = {p: v if p == viewer else (v + 1) % 3 for p, v in state["votes"].items()}
    return other


def check_privacy(state, players):
    views = {}
    for viewer in [*players, SCREEN_VIEWER]:
        view = ENGINE.project_view(state, viewer)
        views[viewer] = view
        assert ENGINE.project_view(perturbed(state, viewer), viewer) == view, (viewer, state["phase"])
        text = view.model_dump_json()
        for i, player in enumerate(players):
            own_round = state["phase"] != "writing" and i <= state["round"]
            if player != viewer and not own_round:
                assert f"{player} canary" not in text, (viewer, player)
        if state["phase"] == "voting":
            assert view.detail["reveal"] is None or view.detail["reveal"]["number"] <= state["round"]
            assert view.detail["my_lie"] is None or viewer == view.detail["round"]["spotlight"]
            assert view.detail["my_vote"] == state["votes"].get(viewer)
    screen = screen_table(ID, state)
    assert screen.actions == [] and screen.detail["own"] is None and screen.detail["my_vote"] is None
    if state["phase"] == "writing":
        assert "canary" not in screen.model_dump_json()
    return views


@pytest.mark.parametrize("count", [3, 7, 12])
@pytest.mark.parametrize("seed", [1, 2])
def test_random_legal_matches_leak_nothing_to_any_viewer_or_history(count, seed):
    players = [f"p{i}" for i in range(count)]
    state = ENGINE.setup(players, {}, seed=seed)
    randomizer = random.Random(seed)
    for _ in range(2000):
        before = check_privacy(state, players)
        if state["phase"] == "finished":
            break
        actor = randomizer.choice([p for p in players if ENGINE.legal_actions(state, p)])
        options = ENGINE.legal_actions(state, actor)
        own = state["drafts"][actor]
        blank = [o for o in options if o.action.type == "write" and not own["statements"][o.action.slot]]
        if blank and randomizer.random() < 0.8:
            option = blank[0]
        else:
            locks = [o for o in options if o.action.type == "lock"]
            option = locks[0] if locks and randomizer.random() < 0.7 else randomizer.choice(options)
        action = option.action
        if option.input == "text":
            words = ("alpha", "beta", "gamma")
            text = f"{actor} canary statement {words[action.slot]}"
            if randomizer.random() < 0.2:
                text = f"{actor} canary edit {randomizer.randrange(1000)}"
            action = action.model_copy(update={"choice": text})
            if any(other and other.casefold() == text.casefold() for i, other in
                   enumerate(own["statements"]) if i != action.slot):
                continue
        state = ENGINE.apply_action(state, actor, action)
        after = {p: ENGINE.project_view(state, p) for p in players}
        event = public_move({p: v for p, v in before.items() if p in players}, after, actor, action, 2)
        assert event.label == LABELS[ID][action.type]
        encoded = event.model_dump_json()
        assert "canary" not in encoded and event.targets == [] and event.cards == []
        assert event.destination is None and event.count is None and event.amount is None
    assert state["phase"] == "finished"
    assert sum(points for reveal in state["reveals"] for points in reveal["points"].values()) == sum(
        state["scores"].values())


def test_a_viewer_sees_only_their_own_draft_and_their_lie_in_their_own_round():
    players = ["a", "b", "c"]
    state = ENGINE.setup(players, {}, seed=4)
    state = write_all(state, "b", lie=2, lock=False)
    own = ENGINE.project_view(state, "b").detail["own"]
    assert own == {"statements": statements("b"), "lie": 2, "locked": False}
    assert ENGINE.project_view(state, "a").detail["own"]["statements"] == ["", "", ""]
    state = write_all(write_all(ENGINE.apply_action(state, "b", Action(type="lock")), "a"), "c")
    assert ENGINE.project_view(state, "a").detail["my_lie"] == lie_position(state, "a")
    assert ENGINE.project_view(state, "b").detail["my_lie"] is None
    assert "lie" not in ENGINE.project_view(state, "b").detail["round"]


# Bots


def test_bots_at_one_table_use_different_sets_and_keep_their_lie_private():
    players = [f"bot{i}" for i in range(12)]
    state = ENGINE.setup(players, {}, seed=5)
    chosen = set()
    for player in players:
        ctx = Context(ENGINE.project_view(state, player), player, {"seed": f"private-{player}"})
        trio, lie = bot_set(ctx)
        assert tuple(trio) in BOT_SETS and 0 <= lie <= 2
        chosen.add(tuple(trio))
    assert len(chosen) == 12
    # The lie follows the private seed, not the set: over many seeds every line is a lie.
    view = ENGINE.project_view(state, "bot0")
    lies = {bot_set(Context(view, "bot0", {"seed": seed}))[1] for seed in range(40)}
    assert lies == {0, 1, 2}


def test_a_bot_writes_marks_locks_and_votes_from_its_own_view():
    players = ["a", "b", "c"]
    state = ENGINE.setup(players, {}, seed=6)
    memory = {"seed": "bot-b"}
    kinds = []
    while "b" not in state["locked"]:
        decision = choose_action(ENGINE.project_view(state, "b"), "b", memory)
        memory = decision.memory
        kinds.append(decision.action.type)
        state = ENGINE.apply_action(state, "b", decision.action)
    assert kinds == ["write", "write", "write", "mark_lie", "lock"] or kinds == [
        "write", "write", "write", "lock"]
    trio, lie = bot_set(Context(ENGINE.project_view(state, "b"), "b", memory))
    assert state["drafts"]["b"] == {"statements": trio, "lie": lie}
    state = write_all(write_all(state, "a"), "c")
    view = ENGINE.project_view(state, "b")
    decision = choose_action(view, "b", memory)
    assert decision.action.type == "vote"
    # The vote depends on the view only: a different hidden lie changes nothing.
    other = json.loads(json.dumps(state))
    other["drafts"]["a"]["lie"] = (state["drafts"]["a"]["lie"] + 1) % 3
    assert choose_action(ENGINE.project_view(other, "b"), "b", memory) == decision
    # The spotlight bot reveals only once someone has voted.
    assert not ENGINE.legal_actions(state, "a")
    state = ENGINE.apply_action(state, "c", Action(type="vote", choice="0"))
    assert choose_action(ENGINE.project_view(state, "a"), "a", {"seed": 1}).action.type == "reveal"


def test_the_hard_bot_hunch_picks_the_tallest_tale():
    assert len(TALL_TALE.findall("I have never once lost a game of chess")) == 2
    players = ["a", "b", "c"]
    state = ENGINE.setup(players, {}, seed=6)
    texts = ["I like tea", "I have never once been to the world record office", "I can swim"]
    for slot, text in enumerate(texts):
        state = ENGINE.apply_action(state, "a", Action(type="write", slot=slot, choice=text))
    state = ENGINE.apply_action(state, "a", Action(type="mark_lie", slot=1))
    state = write_all(ENGINE.apply_action(state, "a", Action(type="lock")), "b")
    state = write_all(state, "c")
    view = ENGINE.project_view(state, "b")
    tall = view.detail["round"]["statements"].index(texts[1])
    picks = Counter(choose_action(view, "b", {"seed": seed}).action.choice for seed in range(200))
    assert picks[str(tall)] > 150
