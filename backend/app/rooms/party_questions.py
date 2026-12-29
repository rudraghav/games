"""Walk your answer: two answers, one floor, and everybody walks to their side.

Reading never writes. The room row holds which question is running and when it was asked, so
the server's clock alone decides what everyone sees. Each guest's answers live on their own
membership row: thirty people answering never wait for one another.
"""

import copy
import hashlib
import random
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from itertools import combinations
from typing import Literal, NamedTuple
from uuid import uuid4

from fastapi import HTTPException

from app.rooms.party_types import ROUND_QUESTIONS, PartyQuestionSaved, PartyRoundSaved
from app.rooms.schemas import PartyAgreement, PartyQuestionView

# Long enough to read it and cross the room, then long enough to look around.
ASK_SECONDS = 12.0
RESULT_SECONDS = 6.0
STEP = ASK_SECONDS + RESULT_SECONDS
# How long the round's last word stays up.
END_SECONDS = 30.0
MOVED_ON = "That question is over."


class Question(NamedTuple):
    text: str
    left: str
    right: str


QUESTIONS: dict[str, Question] = {
    "holiday": Question("A week off. Where to?", "Mountains", "Beach"),
    "cup": Question("First cup of the day?", "Chai", "Coffee"),
    "clock": Question("When are you at your best?", "Early morning", "Late night"),
    "snack": Question("Reach for a snack", "Salty", "Sweet"),
    "rain": Question("It starts to rain", "Go out in it", "Watch from the window"),
    "seat": Question("On a long journey", "Window seat", "Aisle seat"),
    "plans": Question("Friday evening", "Planned all week", "See what happens"),
    "message": Question("Good news to share", "Call them", "Text them"),
    "dinner": Question("Dinner tonight", "Cook together", "Order in"),
    "mango": Question("The right way to eat a mango", "Sliced, with a fork", "Hands and a mess"),
    "wedding": Question("At a wedding, find me", "On the dance floor", "By the food"),
    "film": Question("Film night", "Seen it ten times", "Never heard of it"),
    "book": Question("The story", "Read the book", "Watch the film"),
    "city": Question("A place to live", "Big city", "Small town"),
    "pets": Question("Coming home to", "A dog", "A cat"),
    "heat": Question("Pick your weather", "Too hot", "Too cold"),
    "spice": Question("How spicy?", "Bring the chillies", "Go gently"),
    "photos": Question("On a trip", "Take the photos", "Be in the photos"),
    "party": Question("At a party", "First to arrive", "Last to leave"),
    "map": Question("Lost in a new city", "Ask someone", "Trust the map"),
    "music": Question("Music on the road", "Sing along", "Just listen"),
    "power": Question("One small superpower", "Fly", "Be invisible"),
    "time": Question("A ticket through time", "To the past", "To the future"),
    "breakfast": Question("Weekend breakfast", "Dosa", "Pancakes"),
    "street": Question("Street food stop", "Pani puri", "Tacos"),
    "bag": Question("Packing a bag", "A week before", "An hour before"),
    "sport": Question("Big match tonight", "In the stadium", "On the sofa"),
    "game": Question("Pick a table", "Cards", "Board games"),
    "sea": Question("At the water", "Straight in", "Toes only"),
    "stairs": Question("Two floors up", "Stairs", "Lift"),
    "gift": Question("A better gift", "A surprise", "Exactly what I asked for"),
    "alarm": Question("The alarm rings", "Up at once", "Five more minutes"),
    "desk": Question("Your desk", "Everything in its place", "I know where it is"),
    "dessert": Question("After dinner", "Gulab jamun", "Ice cream"),
    "sky": Question("Best sky", "Sunrise", "Sunset"),
    "talk": Question("Good company", "One long talk", "A room full of people"),
    "learn": Question("Learn this by summer", "An instrument", "A language"),
    "train": Question("Getting there", "Slow train", "Fast flight"),
    "last": Question("The last slice", "Take it", "Offer it round"),
    "queue": Question("The queue is long", "Wait, it is worth it", "Try next door"),
    "karaoke": Question("Someone starts karaoke", "Hand me the mic", "I will clap"),
    "garden": Question("A free afternoon", "Outside", "Indoors"),
    "phone": Question("Phone battery at ten percent", "Find a charger", "Live dangerously"),
    "menu": Question("At your usual place", "The usual", "Something new"),
    "festival": Question("Best part of a festival", "The lights", "The sweets"),
    "joke": Question("Someone tells a bad joke", "Laugh anyway", "Tell a worse one"),
    "puzzle": Question("A hard puzzle", "Finish it tonight", "Come back tomorrow"),
    "letter": Question("Keep in touch by", "Postcard", "Voice note"),
}

Phase = Literal["ask", "result", "end"]


@dataclass(frozen=True)
class Moment:
    phase: Phase
    index: int
    remaining: float


class AnswerFloor:
    """The room's icebreaker as it stands now."""

    def __init__(self, saved: PartyQuestionSaved, now: float) -> None:
        self.saved = copy.deepcopy(saved)
        self.now = now

    @property
    def guests(self) -> bool:
        return self.saved.get("guests", False)

    def moment(self) -> Moment | None:
        """Where the round has got to, from the server's clock and nothing else."""
        running = self.saved.get("round")
        if not running:
            return None
        elapsed = max(0.0, self.now - running["since"])
        index = running["index"] + int(elapsed // STEP)
        if index < len(running["questions"]):
            into = elapsed % STEP
            if into < ASK_SECONDS:
                return Moment("ask", index, ASK_SECONDS - into)
            return Moment("result", index, STEP - into)
        over = elapsed - (len(running["questions"]) - running["index"]) * STEP
        if over < END_SECONDS:
            return Moment("end", len(running["questions"]) - 1, END_SECONDS - over)
        return None

    @property
    def round(self) -> PartyRoundSaved | None:
        return self.saved.get("round") if self.moment() else None

    def may_start(self, user_id: str, host_id: str) -> bool:
        return user_id == host_id or self.guests

    def may_run(self, user_id: str, host_id: str) -> bool:
        running = self.round
        return running is not None and user_id in (host_id, running["by"])

    def question_for(self, round_id: str, index: int) -> str | None:
        """The question an answer is for, only while that exact question is being asked."""
        moment, running = self.moment(), self.round
        if (
            not moment or not running or moment.phase != "ask"
            or running["id"] != round_id or moment.index != index
        ):
            return None
        return running["questions"][index]

    def start(self, user_id: str, host_id: str, pick: random.Random) -> bool:
        """Begin a round. True when every question has been used and old answers must go."""
        if not self.may_start(user_id, host_id):
            raise HTTPException(403, "Only the host can start this.")
        moment = self.moment()
        if moment and moment.phase != "end":
            raise HTTPException(409, "A round is already on.")
        asked = [key for key in self.saved.get("asked", []) if key in QUESTIONS]
        fresh = [key for key in QUESTIONS if key not in asked]
        again = len(fresh) < ROUND_QUESTIONS
        if again:
            # Everything has been asked. Start again, but not with the last round's.
            asked = asked[-ROUND_QUESTIONS:]
            fresh = [key for key in QUESTIONS if key not in asked]
        questions = pick.sample(fresh, ROUND_QUESTIONS)
        self.saved["asked"] = [*asked, *questions]
        self.saved["round"] = {
            "id": str(uuid4()), "by": user_id, "questions": questions, "index": 0,
            "since": self.now,
        }
        return again

    def _running(self, user_id: str, host_id: str, round_id: str) -> PartyRoundSaved:
        running = self.round
        if not running or running["id"] != round_id:
            raise HTTPException(409, MOVED_ON)
        if not self.may_run(user_id, host_id):
            raise HTTPException(403, "Only the host can change this round.")
        return running

    def skip(self, user_id: str, host_id: str, round_id: str, index: int) -> None:
        running, moment = self._running(user_id, host_id, round_id), self.moment()
        if not moment or moment.phase == "end" or moment.index != index:
            raise HTTPException(409, MOVED_ON)
        self.saved["round"] = {**running, "index": index + 1, "since": self.now}

    def stop(self, user_id: str, host_id: str, round_id: str) -> None:
        running, moment = self._running(user_id, host_id, round_id), self.moment()
        # What was answered still counts: two people who agreed hear so, as after a full round.
        done = running["questions"][:moment.index + (moment.phase != "ask")] if moment else []
        self.saved["round"] = (
            {**running, "questions": done, "index": len(done), "since": self.now}
            if len(done) > 1 and moment and moment.phase != "end" else None
        )

    def allow(self, user_id: str, host_id: str, allowed: bool) -> None:
        if user_id != host_id:
            raise HTTPException(403, "Only the host can change who may start this.")
        self.saved["guests"] = allowed

    def view(
        self, user_id: str, host_id: str, answers: Mapping[str, Mapping[str, int]],
        here: Iterable[str], blocked: set[tuple[str, str]],
    ) -> PartyQuestionView:
        """What this guest may know now. `here` is the people they can see beside them."""
        view = PartyQuestionView(guests_may_start=self.guests)
        moment, running = self.moment(), self.round
        if not moment or not running:
            return view
        key = running["questions"][moment.index]
        question = QUESTIONS.get(key)
        if question is None:
            return view
        view.round_id, view.phase, view.index = running["id"], moment.phase, moment.index
        view.ends_in_ms = int(moment.remaining * 1000)
        view.can_run = self.may_run(user_id, host_id)
        if moment.phase == "end":
            view.match = agreement(user_id, answers, blocked, running["questions"], running["id"])
            return view
        view.text, view.options = question.text, [question.left, question.right]
        side = answers.get(user_id, {}).get(key)
        view.side = 0 if side == 0 else 1 if side == 1 else None
        if moment.phase == "result":
            view.sides = [
                [uid for uid in here if answers.get(uid, {}).get(key) == half] for half in (0, 1)
            ]
        return view


def agreement(
    user_id: str, answers: Mapping[str, Mapping[str, int]], blocked: set[tuple[str, str]],
    questions: Iterable[str], salt: str = "",
) -> PartyAgreement | None:
    """The one person to go and talk to, for the two of you alone.

    People are paired off best match first, so both of a pair hear about each other and nobody
    hears how anyone else did. Whoever is left over is told about their own closest match.
    """
    asked = list(dict.fromkeys(questions))
    pairs = []
    for a, b in combinations(sorted(answers), 2):
        if (a, b) in blocked or (b, a) in blocked:
            continue
        both = [key for key in asked if key in answers[a] and key in answers[b]]
        same = sum(answers[a][key] == answers[b][key] for key in both)
        if len(both) > 1 and same:
            # Everyone breaks a tie the same way, or two people would be told different things.
            tie = hashlib.sha256(f"{salt}:{a}:{b}".encode()).hexdigest()
            pairs.append((-same, len(both), tie, a, b))
    pairs.sort()
    paired: set[str] = set()
    for same, both_count, _, a, b in pairs:
        if a in paired or b in paired:
            continue
        paired.update((a, b))
        if user_id in (a, b):
            return PartyAgreement(user_id=b if a == user_id else a, agreed=-same, of=both_count)
    for same, both_count, _, a, b in pairs:
        if user_id in (a, b):
            return PartyAgreement(user_id=b if a == user_id else a, agreed=-same, of=both_count)
    return None
