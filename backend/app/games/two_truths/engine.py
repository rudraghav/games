"""Two truths and a lie: everyone writes three statements, then each takes the spotlight.

Secrecy rule: a player's typed statements and which one is the lie live only in
`drafts`. Nobody else sees them until that player's own round starts, and then
only in the round's seeded display order (`shuffles`), never the typed order. The
lie's position enters a projection only in that round's reveal. Votes stay in
`votes` until the reveal. Before a player's round their text appears in no other
player's projection or action label, and it never enters a message, history or log.
"""

import re
import unicodedata
from typing import Any

from app.core.cards import rng
from app.core.contracts import (
    Action,
    BaseEngine,
    GameManifest,
    GameView,
    LegalAction,
    PlayerView,
    RuleError,
    State,
    legal,
    validate_action,
)

GAME_ID = "two-truths"
STATEMENTS = 3
MIN_LENGTH = 3
MAX_LENGTH = 100
# Bidirectional overrides and isolates can make text read differently from what was
# typed, and invisible spaces can disguise a repeated statement. The joiners U+200C
# and U+200D stay allowed: Indic scripts and emoji sequences need them.
INVISIBLE = {chr(code) for code in [*range(0x202A, 0x202F), *range(0x2066, 0x206A),
                                     0x200B, 0x2060, 0xFEFF]}
# A link of any kind: a scheme, "www." or a host name ending in a common domain.
LINK = re.compile(
    r"[a-z][a-z0-9+.-]*://|\bwww\.|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\."
    r"(?:com|in|net|org|io|co|me|ly|app|dev|xyz|info|biz|link|gg|tv|site|online|shop)\b",
    re.IGNORECASE,
)

WRITING = "Write two true things about yourself and one lie, mark the lie, then lock in."
LOCKED = "You are ready. Waiting for everyone to lock in."
WATCHING_WRITING = "Everyone is writing two truths and a lie."
VOTE = "Which one is the lie? Vote once."
VOTED = "Vote locked in. Waiting for the others."
SPOTLIGHT = "These are your statements. Everyone is guessing your lie."
WATCHING_VOTE = "Everyone is guessing the lie."
REVEAL = "The lie is revealed. Move on when everyone is ready."
FINISHED = "Everyone has had a turn. Highest total wins."


def clean(text: str) -> str:
    """A statement as it will be shown: trimmed, spaces collapsed, validated."""
    if any(
        unicodedata.category(ch) in {"Cc", "Zl", "Zp"} or ch in INVISIBLE for ch in text
    ):
        raise RuleError("A statement can't contain line breaks or control characters.")
    value = " ".join(text.split())
    if not MIN_LENGTH <= len(value) <= MAX_LENGTH:
        raise RuleError(f"Each statement needs {MIN_LENGTH} to {MAX_LENGTH} characters.")
    if LINK.search(value):
        raise RuleError("A statement can't contain a link.")
    return value


def same(one: str, two: str) -> bool:
    return " ".join(one.split()).casefold() == " ".join(two.split()).casefold()


class TwoTruthsEngine(BaseEngine):
    def __init__(self) -> None:
        super().__init__(
            GameManifest(
                id=GAME_ID,
                name="Two truths and a lie",
                subtitle="Write three things about yourself; the room finds the lie",
                family="party",
                min_players=3,
                max_players=12,
                minutes="10–25",
                icon="sparkles",
                color="pine",
                rules_version="house-1",
                rules=[
                    "Everyone privately writes three short statements about themselves: two true, one a lie. Mark the lie, then lock in.",
                    "Until you lock in you can change anything. Others only see that you are ready.",
                    "Then each player takes one turn in the spotlight, in seat order. Their statements are shown in a shuffled order.",
                    "Everyone else votes once for the statement they think is the lie. Votes stay hidden until the reveal.",
                    "The reveal comes when everyone has voted. Once anyone has voted, any player can reveal early so nobody waits forever.",
                    "A correct guess scores 1. The spotlight player scores 1 for every player their lie fooled.",
                    "Highest total wins. Equal highest totals share the win.",
                ],
            )
        )

    def setup(
        self, players: list[str], settings: dict[str, bool], seed: int | None = None
    ) -> State:
        self.require_players(players)
        random = rng(seed)
        shuffles = {}
        for player in players:
            order = list(range(STATEMENTS))
            random.shuffle(order)
            shuffles[player] = order
        return {
            "order": list(players),
            "phase": "writing",
            # Private: each player's typed statements and the typed index of the lie.
            "drafts": {p: {"statements": [""] * STATEMENTS, "lie": None} for p in players},
            # Public: who has locked in, in the order they did.
            "locked": [],
            # Private until a player's round: display position i shows typed statement
            # shuffles[p][i]. Drawn once at setup from the match seed.
            "shuffles": shuffles,
            "round": 0,
            # Private until the reveal: voter -> display position.
            "votes": {},
            # One entry per finished round; each is public once added.
            "reveals": [],
            "scores": dict.fromkeys(players, 0),
            "correct": dict.fromkeys(players, 0),
            "winners": [],
        }

    # Rounds -----------------------------------------------------------------

    def _spotlight(self, s: State) -> str | None:
        if s["phase"] == "writing":
            return None
        return str(s["order"][min(s["round"], len(s["order"]) - 1)])

    def _shown(self, s: State, player: str) -> list[str]:
        typed = s["drafts"][player]["statements"]
        return [typed[index] for index in s["shuffles"][player]]

    def _lie_position(self, s: State, player: str) -> int:
        return int(s["shuffles"][player].index(s["drafts"][player]["lie"]))

    def _voters(self, s: State) -> list[str]:
        return [p for p in s["order"] if p != self._spotlight(s)]

    # Actions ----------------------------------------------------------------

    def legal_actions(self, s: State, player: str) -> list[LegalAction]:
        if s["phase"] == "finished" or player not in s["order"]:
            return []
        if s["phase"] == "writing":
            if player in s["locked"]:
                return []
            draft = s["drafts"][player]
            options = [
                legal(
                    f"{'Edit' if draft['statements'][i] else 'Write'} statement {i + 1}",
                    "write", slot=i, input="text", minimum=MIN_LENGTH, maximum=MAX_LENGTH,
                )
                for i in range(STATEMENTS)
            ]
            options += [
                legal(f"Statement {i + 1} is the lie", "mark_lie", slot=i)
                for i in range(STATEMENTS) if draft["lie"] != i
            ]
            if all(draft["statements"]) and draft["lie"] is not None:
                options.append(legal("Lock in", "lock"))
            return options
        if s["phase"] == "reveal":
            return [legal("Next player", "next")]
        options = []
        if player != self._spotlight(s) and player not in s["votes"]:
            shown = self._shown(s, str(self._spotlight(s)))
            options = [legal(text, "vote", choice=str(i)) for i, text in enumerate(shown)]
        if s["votes"]:
            options.append(legal("Reveal the lie", "reveal"))
        return options

    def apply_action(self, state: State, player: str, action: Action) -> State:
        validate_action(self.legal_actions(state, player), action)
        s = self.copy(state)
        if action.type == "write":
            draft = s["drafts"][player]
            value = clean(action.choice)
            if any(same(value, other) for i, other in enumerate(draft["statements"])
                   if other and i != action.slot):
                raise RuleError("Each statement needs to be different.")
            draft["statements"][action.slot] = value
        elif action.type == "mark_lie":
            s["drafts"][player]["lie"] = action.slot
        elif action.type == "lock":
            s["locked"].append(player)
            if len(s["locked"]) == len(s["order"]):
                s.update(phase="voting", round=0, votes={})
        elif action.type == "vote":
            s["votes"][player] = int(action.choice)
            if len(s["votes"]) == len(self._voters(s)):
                self._reveal(s)
        elif action.type == "reveal":
            self._reveal(s)
        elif action.type == "next":
            s.update(phase="voting", round=s["round"] + 1, votes={})
        return s

    def _reveal(self, s: State) -> None:
        spotlight = str(self._spotlight(s))
        lie = self._lie_position(s, spotlight)
        votes: dict[str, Any] = {p: s["votes"].get(p) for p in self._voters(s)}
        correct = [p for p, vote in votes.items() if vote == lie]
        fooled = [p for p, vote in votes.items() if vote is not None and vote != lie]
        points = dict.fromkeys(s["order"], 0)
        for p in correct:
            points[p] = 1
            s["correct"][p] += 1
        points[spotlight] = len(fooled)
        for p, gained in points.items():
            s["scores"][p] += gained
        s["reveals"].append({
            "number": s["round"] + 1,
            "spotlight": spotlight,
            "statements": self._shown(s, spotlight),
            "lie": lie,
            "votes": votes,
            "voted": list(s["votes"]),
            "correct": correct,
            "fooled": fooled,
            "points": points,
        })
        if s["round"] == len(s["order"]) - 1:
            best = max(s["scores"].values())
            s.update(phase="finished", winners=[p for p in s["order"] if s["scores"][p] == best])
        else:
            s["phase"] = "reveal"

    # Projection -------------------------------------------------------------

    def _current(self, s: State) -> str | None:
        if s["phase"] == "writing":
            return next((p for p in s["order"] if p not in s["locked"]), None)
        if s["phase"] == "voting":
            return next((p for p in self._voters(s) if p not in s["votes"]), None)
        return None

    def _message(self, s: State, player: str) -> str:
        seated = player in s["order"]
        if s["phase"] == "finished":
            return FINISHED
        if s["phase"] == "reveal":
            return REVEAL
        if s["phase"] == "writing":
            if not seated:
                return WATCHING_WRITING
            return LOCKED if player in s["locked"] else WRITING
        if not seated:
            return WATCHING_VOTE
        if player == self._spotlight(s):
            return SPOTLIGHT
        return VOTED if player in s["votes"] else VOTE

    def project_view(self, s: State, player: str) -> GameView:
        seated = player in s["order"]
        spotlight = self._spotlight(s)
        current_round = None
        if s["phase"] == "voting" and spotlight is not None:
            current_round = {
                "number": s["round"] + 1,
                "total": len(s["order"]),
                "spotlight": spotlight,
                "statements": self._shown(s, spotlight),
            }
        own = None
        if seated:
            draft = s["drafts"][player]
            own = {"statements": list(draft["statements"]), "lie": draft["lie"],
                   "locked": player in s["locked"]}
        revealed = s["phase"] in {"reveal", "finished"} and bool(s["reveals"])
        return GameView(
            game_id=self.manifest.id,
            phase=s["phase"],
            current_player=self._current(s),
            players=[
                PlayerView(id=p, count=s["correct"][p], score=s["scores"][p]) for p in s["order"]
            ],
            hand=[],
            actions=self.legal_actions(s, player),
            winners=s["winners"],
            message=self._message(s, player),
            detail={
                "ready": list(s["locked"]),
                "own": own,
                "round": current_round,
                "voted": list(s["votes"]) if s["phase"] == "voting" else [],
                "my_vote": s["votes"].get(player) if s["phase"] == "voting" else None,
                # Where the viewer's own lie sits in the order shown, in their own round.
                "my_lie": self._lie_position(s, player)
                if s["phase"] == "voting" and player == spotlight else None,
                "reveal": dict(s["reveals"][-1]) if revealed else None,
                "reveals": [dict(item) for item in s["reveals"]],
                "scores": dict(s["scores"]),
                "correct_counts": dict(s["correct"]),
                "limits": {"statements": STATEMENTS, "min_length": MIN_LENGTH,
                           "max_length": MAX_LENGTH},
            },
        )
