"""Quiz night: the question pack, simultaneous answers, reveals, scoring and secrecy."""

import json
from collections import Counter
from copy import deepcopy
from pathlib import Path

import pytest

from app.bots import choose_action
from app.bots.parlour import QUIZ_ACCURACY
from app.core.contracts import Action, RuleError
from app.games.quiz_night.engine import QuizNightEngine, chosen_categories, question_count
from app.games.quiz_night.questions import (
    BY_CATEGORY,
    BY_ID,
    CATEGORIES,
    QUESTIONS,
    render_pack,
)
from app.games.registry import ENGINES
from app.models import Member
from app.rooms.bots import (
    BOT_DELAY_SECONDS,
    BOT_REVIEW_DELAY_SECONDS,
    QUIZ_ANSWER_SECONDS,
    QUIZ_REVEAL_SECONDS,
    bot_delay,
    next_bot_view,
    quiz_answer_after,
)
from app.rooms.public_history import LABELS, public_move

ENGINE = QuizNightEngine()
DETAIL_KEYS = {"question", "answered", "my_answer", "reveal", "scores", "correct_counts",
               "categories", "scoring"}
QUESTION_KEYS = {"number", "total", "id", "category", "category_label", "text", "options",
                 "double"}
REVEAL_KEYS = {"number", "id", "correct", "picks", "answered", "first_correct", "points",
               "double"}
CATEGORY_KEYS = [key for key, _, _ in CATEGORIES]


def start(seats=3, seed=4, **settings):
    return ENGINE.setup([f"p{i}" for i in range(seats)], settings, seed=seed)


def correct(state):
    return state["questions"][state["index"]]["answer"]


def wrong(state, offset=1):
    return (correct(state) + offset) % 4


def answer(state, player, choice):
    return ENGINE.apply_action(state, player, Action(type="answer", choice=str(choice)))


def kinds(state, player):
    return [option.action.type for option in ENGINE.legal_actions(state, player)]


def to_final(state):
    """Skip ahead to the last question with nobody's answer in yet."""
    return {**deepcopy(state), "index": len(state["questions"]) - 1, "picks": {}}


# The pack


def test_the_pack_has_eight_categories_of_forty_well_formed_questions():
    assert [label for _, label, _ in CATEGORIES] == [
        "General knowledge", "India", "Movies & TV", "Music", "Sports", "Science & nature",
        "Geography", "Food & drink"]
    assert {key: len(BY_CATEGORY[key]) for key in CATEGORY_KEYS} == dict.fromkeys(CATEGORY_KEYS, 40)
    assert len(QUESTIONS) == len(BY_ID) == 320
    prefixes = {key: prefix for key, _, prefix in CATEGORIES}
    assert len(set(prefixes.values())) == 8
    for q in QUESTIONS:
        options = [q.answer, *q.wrong]
        assert q.id.startswith(prefixes[q.category] + "-") and len(q.id) == 5, q.id
        assert len({option.casefold() for option in options}) == 4, q.id
        assert all(option == option.strip() and 0 < len(option) < 40 for option in options), q.id
        assert q.text == q.text.strip() and 10 <= len(q.text) < 120, q.id
        assert q.text.endswith("?"), q.id
    texts = [q.text.casefold() for q in QUESTIONS]
    assert len(set(texts)) == len(texts)


def test_pack_listing_matches_the_pack():
    listing = Path(__file__).parents[1] / "app/games/quiz_night/PACK.md"
    assert listing.read_text() == render_pack()
    assert render_pack().count("\n- `") == 320


# Manifest and settings


def test_manifest_is_the_documented_contract():
    manifest = ENGINE.manifest
    assert (manifest.id, manifest.name, manifest.family) == ("quiz-night", "Quiz night", "quiz")
    assert (manifest.min_players, manifest.max_players) == (2, 20)
    assert (manifest.score_label, manifest.score_order, manifest.play_mode) == (
        "Points", "high", "competitive")
    assert [(s.key, s.default) for s in manifest.settings] == [
        ("questions_15", False), ("questions_20", False),
        *((key, True) for key in CATEGORY_KEYS)]
    assert [s.label for s in manifest.settings][2:] == [label for _, label, _ in CATEGORIES]
    assert ENGINES["quiz-night"].manifest.bots_supported  # set by the registry


def test_length_settings_give_ten_fifteen_or_twenty_questions():
    assert question_count({}) == 10
    assert question_count({"questions_15": True}) == 15
    assert question_count({"questions_20": True}) == 20
    assert question_count({"questions_15": True, "questions_20": True}) == 20
    for settings, count in [({}, 10), ({"questions_15": True}, 15), ({"questions_20": True}, 20)]:
        state = start(**settings)
        assert len(state["questions"]) == count
        assert ENGINE.project_view(state, "p0").detail["question"]["total"] == count


def test_categories_filter_the_questions_and_none_means_all():
    only = {key: key in {"india", "food_drink"} for key in CATEGORY_KEYS}
    state = start(seed=9, questions_20=True, **only)
    assert {q["category"] for q in state["questions"]} == {"india", "food_drink"}
    assert Counter(q["category"] for q in state["questions"]) == {"india": 10, "food_drink": 10}
    single = start(seed=9, questions_20=True, **{key: key == "music" for key in CATEGORY_KEYS})
    assert {q["category"] for q in single["questions"]} == {"music"}
    assert len({q["id"] for q in single["questions"]}) == 20
    nothing = dict.fromkeys(CATEGORY_KEYS, False)
    assert chosen_categories(nothing) == CATEGORY_KEYS
    assert len({q["category"] for q in start(**nothing)["questions"]}) == 8


def test_a_default_match_mixes_every_category_without_repeats():
    for seed in range(20):
        questions = start(seed=seed)["questions"]
        assert len({q["category"] for q in questions}) == 8
        assert len({q["id"] for q in questions}) == 10


def test_the_seed_decides_question_order_and_option_order():
    first, again = start(seed=11), start(seed=11)
    assert first["questions"] == again["questions"]
    other = start(seed=12)
    assert [q["id"] for q in other["questions"]] != [q["id"] for q in first["questions"]]
    for q in first["questions"]:
        printed = BY_ID[q["id"]]
        assert sorted(q["options"]) == sorted([printed.answer, *printed.wrong])
        assert q["options"][q["answer"]] == printed.answer
    # Over many matches the right answer lands in every position.
    positions = Counter(q["answer"] for seed in range(40) for q in start(seed=seed)["questions"])
    assert set(positions) == {0, 1, 2, 3} and min(positions.values()) > 50


def test_seat_limits():
    for seats in (2, 20):
        assert len(start(seats=seats)["order"]) == seats
    for seats in (1, 21):
        with pytest.raises(RuleError):
            start(seats=seats)


# Answering and revealing


def test_everyone_answers_the_same_question_at_once():
    state = start()
    for p in state["order"]:
        assert kinds(state, p) == ["answer"] * 4
        assert [o.label for o in ENGINE.legal_actions(state, p)] == state["questions"][0]["options"]
    assert ENGINE.project_view(state, "p0").current_player == "p0"
    # Any seat may answer first; nobody waits for a turn.
    state = answer(state, "p2", 0)
    assert kinds(state, "p2") == ["reveal"]
    assert kinds(state, "p0") == ["answer"] * 4 + ["reveal"]
    assert ENGINE.project_view(state, "p0").current_player == "p0"
    state = answer(state, "p0", 1)
    assert ENGINE.project_view(state, "p1").current_player == "p1"
    assert ENGINE.project_view(state, "p1").detail["answered"] == ["p2", "p0"]
    assert ENGINE.legal_actions(state, "spectator") == []


def test_a_second_answer_is_rejected_and_changes_nothing():
    state = answer(start(), "p0", 2)
    frozen = json.dumps(state, sort_keys=True)
    for choice in range(4):
        with pytest.raises(RuleError):
            answer(state, "p0", choice)
    assert json.dumps(state, sort_keys=True) == frozen


def test_rejected_actions_leave_the_state_untouched():
    state = start()
    frozen = json.dumps(state, sort_keys=True)
    for player, action in [
        ("p0", Action(type="reveal")),          # nobody has answered yet
        ("p0", Action(type="next")),            # no reveal to move on from
        ("p0", Action(type="answer", choice="4")),
        ("p0", Action(type="answer", choice="")),
        ("p0", Action(type="answer", amount=1)),
        ("outsider", Action(type="answer", choice="0")),
    ]:
        with pytest.raises(RuleError):
            ENGINE.apply_action(state, player, action)
    assert json.dumps(state, sort_keys=True) == frozen


def test_the_last_answer_reveals_the_question():
    state = start()
    state = answer(state, "p0", correct(state))
    state = answer(state, "p1", wrong(state))
    assert state["phase"] == "question"
    state = answer(state, "p2", correct(state))
    assert state["phase"] == "reveal"
    reveal = ENGINE.project_view(state, "p1").detail["reveal"]
    assert set(reveal) == REVEAL_KEYS
    assert reveal["correct"] == state["questions"][0]["answer"]
    assert reveal["picks"] == {"p0": correct(state), "p1": wrong(state), "p2": correct(state)}
    assert reveal["first_correct"] == "p0"
    assert reveal["points"] == {"p0": 150, "p1": 0, "p2": 100}
    for p in state["order"]:
        assert kinds(state, p) == ["next"]
    state = ENGINE.apply_action(state, "p1", Action(type="next"))
    assert (state["phase"], state["index"], state["picks"]) == ("question", 1, {})
    assert ENGINE.project_view(state, "p0").detail["reveal"] is None


def test_anyone_can_reveal_once_someone_has_answered():
    state = answer(start(seats=4), "p3", 0)
    # Even a player who has not answered may reveal; their pick is simply missing.
    state = ENGINE.apply_action(state, "p1", Action(type="reveal"))
    assert state["phase"] == "reveal"
    reveal = ENGINE.project_view(state, "p0").detail["reveal"]
    assert reveal["picks"] == {"p0": None, "p1": None, "p2": None, "p3": 0}
    assert reveal["answered"] == ["p3"]
    assert reveal["points"]["p0"] == reveal["points"]["p1"] == 0
    with pytest.raises(RuleError):
        answer(state, "p0", 0)


# Scoring


def test_first_correct_is_the_server_order_of_correct_answers():
    state = start(seats=4)
    state = answer(state, "p3", wrong(state))      # first in, but wrong
    state = answer(state, "p2", correct(state))    # first correct
    state = answer(state, "p0", correct(state))
    state = answer(state, "p1", wrong(state, 2))
    assert state["scores"] == {"p0": 100, "p1": 0, "p2": 150, "p3": 0}
    assert state["reveals"][-1]["first_correct"] == "p2"
    assert ENGINE.project_view(state, "p0").players[2].count == 1


def test_nobody_right_scores_nothing_and_has_no_first():
    state = start()
    for p in state["order"]:
        state = answer(state, p, wrong(state))
    assert state["reveals"][-1]["first_correct"] is None
    assert set(state["scores"].values()) == {0}


def test_the_final_question_counts_double_and_says_so():
    state = to_final(start())
    view = ENGINE.project_view(state, "p0")
    assert view.detail["question"]["double"] is True and view.draw_count == 0
    assert "count double" in view.message
    assert ENGINE.project_view(start(), "p0").detail["question"]["double"] is False
    state = answer(state, "p1", correct(state))
    state = answer(state, "p0", correct(state))
    state = answer(state, "p2", wrong(state))
    assert state["scores"] == {"p0": 200, "p1": 300, "p2": 0}
    assert state["reveals"][-1]["double"] is True
    # The final reveal ends the match; there is no `next` after it.
    assert state["phase"] == "finished" and state["winners"] == ["p1"]
    assert all(ENGINE.legal_actions(state, p) == [] for p in state["order"])
    finished = ENGINE.project_view(state, "p2")
    assert finished.current_player is None and finished.detail["reveal"]["points"]["p1"] == 300


def test_equal_highest_totals_share_the_win():
    state = to_final(start())
    state["scores"] = {"p0": 300, "p1": 450, "p2": 0}
    state = answer(state, "p0", correct(state))   # 300 + 300 = 600
    state = answer(state, "p1", wrong(state))     # 450
    state = answer(state, "p2", wrong(state))
    assert state["winners"] == ["p0"]
    tie = to_final(start())
    tie["scores"] = {"p0": 400, "p1": 350, "p2": 0}
    tie = answer(tie, "p2", wrong(tie))
    tie = answer(tie, "p1", correct(tie))         # 350 + 300 = 650
    tie = answer(tie, "p0", wrong(tie))
    assert tie["scores"]["p1"] == 650 and tie["winners"] == ["p1"]
    tie = to_final(start())
    tie["scores"] = {"p0": 300, "p1": 300, "p2": 100}
    tie = ENGINE.apply_action(answer(tie, "p2", wrong(tie)), "p2", Action(type="reveal"))
    assert tie["winners"] == ["p0", "p1"]


def test_a_whole_match_adds_up():
    state = start(seats=3, seed=21, questions_15=True)
    expected = dict.fromkeys(state["order"], 0)
    for number in range(15):
        multiplier = 2 if number == 14 else 1
        state = answer(state, "p1", correct(state))
        state = answer(state, "p2", correct(state) if number % 2 else wrong(state))
        state = answer(state, "p0", wrong(state))
        expected["p1"] += 150 * multiplier
        expected["p2"] += (100 if number % 2 else 0) * multiplier
        if state["phase"] == "reveal":
            state = ENGINE.apply_action(state, "p0", Action(type="next"))
    assert state["phase"] == "finished" and state["scores"] == expected
    assert state["correct"] == {"p0": 0, "p1": 15, "p2": 7} and state["winners"] == ["p1"]
    assert [r["number"] for r in state["reveals"]] == list(range(1, 16))


# Secrecy


def test_the_view_shape_for_a_player():
    state = answer(start(), "p1", 3)
    view = ENGINE.project_view(state, "p1")
    assert set(view.detail) == DETAIL_KEYS and set(view.detail["question"]) == QUESTION_KEYS
    assert view.detail["my_answer"] == 3 and view.detail["answered"] == ["p1"]
    assert view.detail["reveal"] is None and view.hand == [] and view.community == []
    assert view.detail["scoring"] == {"answer_points": 100, "first_bonus": 50, "final_multiplier": 2}
    assert ENGINE.project_view(state, "p0").detail["my_answer"] is None
    assert ENGINE.project_view(state, "spectator").detail["my_answer"] is None


def test_before_the_reveal_no_view_depends_on_the_answer_or_anothers_pick():
    state = answer(answer(start(seats=4, seed=3), "p0", 1), "p1", 2)
    moved = deepcopy(state)
    moved["questions"][0]["answer"] = (state["questions"][0]["answer"] + 1) % 4
    moved["picks"]["p0"] = 3
    for viewer in ["p1", "p2", "p3", "spectator"]:
        assert ENGINE.project_view(state, viewer) == ENGINE.project_view(moved, viewer)
    # p0 sees only their own pick change.
    mine = ENGINE.project_view(moved, "p0")
    assert mine.detail["my_answer"] == 3
    assert mine.model_copy(update={"detail": {**mine.detail, "my_answer": 1}}) == (
        ENGINE.project_view(state, "p0"))
    wire = ENGINE.project_view(state, "p2").model_dump_json()
    for field in ('"picks"', '"correct"', '"first_correct"', '"points"', '"questions"'):
        assert field not in wire
    # The question of the future is never in a view either.
    assert state["questions"][1]["text"] not in wire


def test_history_uses_fixed_wording_and_never_the_pick():
    assert LABELS["quiz-night"] == {"answer": "Answered", "reveal": "Revealed the answer",
                                    "next": "Moved to the next question"}
    state = start()
    events = []
    for player, action in [
        ("p0", Action(type="answer", choice="2")),
        ("p1", Action(type="reveal")),
        ("p2", Action(type="next")),
        ("p1", Action(type="answer", choice="3")),
        ("p0", Action(type="answer", choice="1")),
        ("p2", Action(type="answer", choice="0")),     # the last answer reveals
    ]:
        before = {p: ENGINE.project_view(state, p) for p in state["order"]}
        state = ENGINE.apply_action(state, player, action)
        after = {p: ENGINE.project_view(state, p) for p in state["order"]}
        events.append(public_move(before, after, player, action, len(events) + 2))
    assert [e.label for e in events] == [
        "Answered", "Revealed the answer", "Moved to the next question",
        "Answered", "Answered", "Answered"]
    for event in events:
        assert event.cards == [] and event.targets == [] and event.destination is None
        assert event.amount is None and event.count is None
        dumped = event.model_dump_json()
        assert '"choice"' not in dumped and "option" not in dumped


# Bots


def bots_play(level, seats=6, seed=1, questions=None):
    players = [f"p{i}" for i in range(seats)]
    state = ENGINE.setup(players, questions or {}, seed=seed)
    memory = {p: {"seed": f"quiz:{seed}:{p}"} for p in players}
    right = asked = 0
    for _ in range(2000):
        if state["phase"] == "finished":
            return state, right / asked
        actor = ENGINE.project_view(state, players[0]).current_player
        actor = actor or next(p for p in players if ENGINE.legal_actions(state, p))
        view = ENGINE.project_view(state, actor)
        decision = choose_action(view, actor, memory[actor], level)
        memory[actor] = decision.memory
        if decision.action.type == "answer":
            asked += 1
            right += int(decision.action.choice) == correct(state)
        # A bot that can still answer never reveals instead.
        assert decision.action.type != "reveal"
        state = ENGINE.apply_action(state, actor, decision.action)
    raise AssertionError("Quiz night did not finish")


@pytest.mark.parametrize("level", ["easy", "medium", "hard"])
def test_bots_know_the_answer_as_often_as_their_level_says(level):
    rates = [bots_play(level, seats=10, seed=seed, questions={"questions_20": True})[1]
             for seed in range(6)]
    assert QUIZ_ACCURACY == {"easy": 0.45, "medium": 0.70, "hard": 0.88}
    # 1,200 answers per level: well inside three standard deviations.
    assert abs(sum(rates) / len(rates) - QUIZ_ACCURACY[level]) < 0.05


def test_a_wrong_bot_picks_one_of_the_three_wrong_options_at_random():
    wrongs = Counter()
    state = start(seats=2, seed=8)
    view = ENGINE.project_view(state, "p0")
    for seed in range(400):
        decision = choose_action(view, "p0", {"seed": seed}, "easy")
        if int(decision.action.choice) != correct(state):
            wrongs[int(decision.action.choice)] += 1
    assert len(wrongs) == 3 and min(wrongs.values()) > 40


def test_a_bot_reads_only_its_view_and_the_printed_pack():
    state = start(seats=3, seed=5)
    moved = deepcopy(state)
    moved["questions"][0]["answer"] = (correct(state) + 2) % 4  # not what the pack says
    for seed in range(30):
        memory = {"seed": seed}
        assert choose_action(ENGINE.project_view(state, "p1"), "p1", memory) == (
            choose_action(ENGINE.project_view(moved, "p1"), "p1", memory))


def test_a_bot_reveals_only_when_that_is_all_it_can_do_and_moves_on_from_a_reveal():
    state = answer(start(), "p0", 0)
    assert choose_action(ENGINE.project_view(state, "p0"), "p0").action.type == "reveal"
    assert choose_action(ENGINE.project_view(state, "p1"), "p1").action.type == "answer"
    state = ENGINE.apply_action(state, "p1", Action(type="reveal"))
    assert choose_action(ENGINE.project_view(state, "p2"), "p2", None, "easy").action.type == "next"


@pytest.mark.parametrize("level", ["easy", "medium", "hard"])
def test_twenty_bots_finish_a_twenty_question_match(level):
    state, _ = bots_play(level, seats=20, seed=7, questions={"questions_20": True})
    assert state["phase"] == "finished" and state["winners"] and len(state["reveals"]) == 20


# Scheduling


def bots_for(players):
    return [Member(room_id="room", user_id=p, is_bot=True, seated=True) for p in players]


def test_bots_answer_in_their_own_varied_thinking_times():
    human = "human-1"
    bots = [f"bot:{i:032x}" for i in range(1, 6)]
    state = ENGINE.setup([human, *bots], {}, seed=2)
    members = bots_for(bots)
    view = ENGINE.project_view(state, bots[0])
    times = {bot: quiz_answer_after(bot, view) for bot in bots}
    low, high = QUIZ_ANSWER_SECONDS
    assert all(low <= t < high for t in times.values()) and len(set(times.values())) == 5
    # The next question gives the same bots different times.
    later = ENGINE.project_view({**state, "index": 1}, bots[0])
    assert {quiz_answer_after(bot, later) for bot in bots} != set(times.values())
    order = sorted(bots, key=times.get)
    elapsed = 0.0
    for expected in order:
        bot_id, chosen = next_bot_view(ENGINE, state, members)
        assert bot_id == expected and "answer" in {o.action.type for o in chosen.actions}
        delay = bot_delay(ENGINE, state, members)
        assert delay == pytest.approx(max(BOT_DELAY_SECONDS, times[expected] - elapsed))
        elapsed = max(elapsed, times[expected])
        state = answer(state, bot_id, 0)
    # Every bot has answered; the person has a fair while before a bot reveals.
    bot_id, chosen = next_bot_view(ENGINE, state, members)
    assert [o.action.type for o in chosen.actions] == ["reveal"]
    assert bot_delay(ENGINE, state, members) == QUIZ_REVEAL_SECONDS == 25.0
    state = ENGINE.apply_action(state, human, Action(type="answer", choice="1"))
    assert state["phase"] == "reveal"
    assert bot_delay(ENGINE, state, members) == BOT_REVIEW_DELAY_SECONDS["next"] == 6.0
