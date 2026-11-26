"""Quiz night: everyone answers the same multiple-choice question at once."""

from typing import Any

from app.core.cards import rng
from app.core.contracts import (
    Action,
    BaseEngine,
    GameManifest,
    GameView,
    LegalAction,
    PlayerView,
    Setting,
    State,
    legal,
    validate_action,
)
from app.games.quiz_night.questions import BY_CATEGORY, CATEGORIES, CATEGORY_LABELS, Question

CORRECT_POINTS = 100
FIRST_BONUS = 50
FINAL_MULTIPLIER = 2
# The two length settings; with both off a match has 10 questions, with both on 20.
LENGTHS = [("questions_15", "15 questions", 15), ("questions_20", "20 questions", 20)]
DEFAULT_LENGTH = 10
OPTIONS = 4


def question_count(settings: dict[str, bool]) -> int:
    chosen = [count for key, _, count in LENGTHS if settings.get(key, False)]
    return max(chosen, default=DEFAULT_LENGTH)


def chosen_categories(settings: dict[str, bool]) -> list[str]:
    """Categories switched on, in catalogue order. None switched on means all of them."""
    chosen = [key for key, _, _ in CATEGORIES if settings.get(key, True)]
    return chosen or [key for key, _, _ in CATEGORIES]


class QuizNightEngine(BaseEngine):
    def __init__(self) -> None:
        super().__init__(
            GameManifest(
                id="quiz-night",
                name="Quiz night",
                subtitle="Everyone answers at once; fastest right answer earns a bonus",
                family="quiz",
                min_players=2,
                max_players=20,
                minutes="10–20",
                icon="sparkles",
                color="sky",
                rules_version="pack-1",
                settings=[
                    *(Setting(key=key, label=label, default=False) for key, label, _ in LENGTHS),
                    *(Setting(key=key, label=label, default=True) for key, label, _ in CATEGORIES),
                ],
                rules=[
                    "Everyone sees the same question with four options and answers at the same time. You get one answer per question.",
                    "Nobody sees what anyone else picked until the reveal, but everyone sees who has answered.",
                    "The answer is revealed when everyone has answered. Once anyone has answered, any player can reveal it early so nobody waits forever.",
                    "A correct answer scores 100. The first correct answer to a question scores 50 more.",
                    "The final question counts double.",
                    "A match has 10, 15 or 20 questions from the categories the host picks. With no category picked, all are used.",
                    "Highest total wins. Equal highest totals share the win.",
                ],
            )
        )

    def setup(
        self, players: list[str], settings: dict[str, bool], seed: int | None = None
    ) -> State:
        self.require_players(players)
        random = rng(seed)
        categories = chosen_categories(settings)
        count = question_count(settings)
        # Each category's questions in a shuffled order, then dealt round-robin in
        # a fresh category order each round, so a match mixes its categories.
        pools = {key: random.sample(BY_CATEGORY[key], len(BY_CATEGORY[key])) for key in categories}
        order = list(categories)
        picked: list[Question] = []
        while len(picked) < count:
            random.shuffle(order)
            for key in order:
                if pools[key] and len(picked) < count:
                    picked.append(pools[key].pop())
        questions = []
        for question in picked:
            options = [question.answer, *question.wrong]
            random.shuffle(options)
            questions.append({
                "id": question.id,
                "category": question.category,
                "text": question.text,
                "options": options,
                # Private until this question is revealed.
                "answer": options.index(question.answer),
            })
        return {
            "order": list(players),
            "phase": "question",
            "categories": categories,
            "questions": questions,
            "index": 0,
            # This question's picks, in the order the server received them. Private.
            "picks": {},
            # One entry per revealed question; each is public once added.
            "reveals": [],
            "scores": dict.fromkeys(players, 0),
            "correct": dict.fromkeys(players, 0),
            "winners": [],
        }

    def _final(self, s: State) -> bool:
        return s["index"] == len(s["questions"]) - 1

    def legal_actions(self, s: State, player: str) -> list[LegalAction]:
        if s["phase"] == "finished" or player not in s["order"]:
            return []
        if s["phase"] == "reveal":
            return [legal("Next question", "next")]
        options: list[LegalAction] = []
        if player not in s["picks"]:
            question = s["questions"][s["index"]]
            options = [
                legal(text, "answer", choice=str(i)) for i, text in enumerate(question["options"])
            ]
        if s["picks"]:
            options.append(legal("Reveal the answer", "reveal"))
        return options

    def _reveal(self, s: State) -> None:
        question = s["questions"][s["index"]]
        double = self._final(s)
        multiplier = FINAL_MULTIPLIER if double else 1
        right = [p for p, pick in s["picks"].items() if pick == question["answer"]]
        first = right[0] if right else None
        points = dict.fromkeys(s["order"], 0)
        for p in right:
            points[p] = (CORRECT_POINTS + (FIRST_BONUS if p == first else 0)) * multiplier
            s["scores"][p] += points[p]
            s["correct"][p] += 1
        s["reveals"].append({
            "number": s["index"] + 1,
            "id": question["id"],
            "correct": question["answer"],
            "picks": {p: s["picks"].get(p) for p in s["order"]},
            "answered": list(s["picks"]),
            "first_correct": first,
            "points": points,
            "double": double,
        })
        if double:
            best = max(s["scores"].values())
            s.update(phase="finished",
                     winners=[p for p in s["order"] if s["scores"][p] == best])
        else:
            s["phase"] = "reveal"

    def apply_action(self, state: State, player: str, action: Action) -> State:
        validate_action(self.legal_actions(state, player), action)
        s = self.copy(state)
        if action.type == "next":
            s.update(phase="question", index=s["index"] + 1, picks={})
            return s
        if action.type == "answer":
            s["picks"][player] = int(action.choice)
            if len(s["picks"]) < len(s["order"]):
                return s
        self._reveal(s)
        return s

    def _current(self, s: State) -> str | None:
        if s["phase"] != "question":
            return None
        return next((p for p in s["order"] if p not in s["picks"]), None)

    def _message(self, s: State, player: str) -> str:
        if s["phase"] == "finished":
            return "That was the final question. Highest total wins."
        if s["phase"] == "reveal":
            answer = s["reveals"][-1]["correct"]
            text = s["questions"][s["index"]]["options"][answer]
            return f"The answer is {text}. Move on when everyone is ready."
        final = " Final question: points count double." if self._final(s) else ""
        if player in s["picks"]:
            return f"Answer locked in. Waiting for the others.{final}"
        if player in s["order"]:
            return f"Choose your answer.{final}"
        return f"Everyone is answering.{final}"

    def project_view(self, s: State, player: str) -> GameView:
        question = s["questions"][s["index"]]
        revealed = s["phase"] != "question"
        reveal: Any = dict(s["reveals"][-1]) if revealed else None
        return GameView(
            game_id=self.manifest.id,
            phase=s["phase"],
            current_player=self._current(s),
            players=[
                PlayerView(id=p, count=s["correct"][p], score=s["scores"][p]) for p in s["order"]
            ],
            hand=[],
            draw_count=len(s["questions"]) - s["index"] - 1,
            actions=self.legal_actions(s, player),
            winners=s["winners"],
            message=self._message(s, player),
            detail={
                # The correct index is not part of a question; it appears only in `reveal`.
                "question": {
                    "number": s["index"] + 1,
                    "total": len(s["questions"]),
                    "id": question["id"],
                    "category": question["category"],
                    "category_label": CATEGORY_LABELS[question["category"]],
                    "text": question["text"],
                    "options": list(question["options"]),
                    "double": self._final(s),
                },
                # Who has answered, in the order they did; never what they picked.
                "answered": list(s["picks"]) if not revealed else list(reveal["answered"]),
                "my_answer": s["picks"].get(player) if player in s["order"] else None,
                "reveal": reveal,
                "scores": dict(s["scores"]),
                "correct_counts": dict(s["correct"]),
                "categories": list(s["categories"]),
                "scoring": {
                    "answer_points": CORRECT_POINTS,
                    "first_bonus": FIRST_BONUS,
                    "final_multiplier": FINAL_MULTIPLIER,
                },
            },
        )
