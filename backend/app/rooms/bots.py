"""Bot scheduling uses authorized projections, never privileged strategy input."""

from collections.abc import Iterable
from hashlib import sha256

from app.core.contracts import Engine, GameView, State
from app.models import Match, Member, Profile

BOT_DELAY_SECONDS = 0.8
# A bot never closes a review or reveal before people can read it. These pauses
# apply only when the bot due next can do nothing but advance past that screen;
# ordinary bot moves keep the short delay above.
BOT_REVIEW_DELAY_SECONDS = {
    "continue": 5.0,  # Trio: the revealed cards, before they return or a trio is taken
    "next_selection": 4.0,  # 6 nimmt!: where each revealed number went
    "next_prompt": 6.0,  # Party games: the prompt's reveal and points
    "next_round": 8.0,  # Round summaries: Skyjo, Flip 7, Azul, Sea Salt & Paper, 6 nimmt!
    "next_heist": 8.0,  # The Gang: revealed hands and the heist result
    "next": 6.0,  # Truth or Dare: the three burning-building fates; Quiz night: a reveal
    # Housie: a bot caller leaves each number up long enough to find, mark and claim.
    "call_number": 3.0,
}
# A person who has just reached one card gets a fair chance to call UNO before
# any bot may catch them. Catching stays an ordinary, legal engine action.
BOT_CATCH_GRACE_SECONDS = 3.0
# Quiz night: each bot "thinks" for its own few seconds per question, measured from
# when the question appeared; a bot that has answered reveals for the table only
# after people have had a fair while to answer.
QUIZ_ANSWER_SECONDS = (3.0, 9.0)
QUIZ_REVEAL_SECONDS = 25.0
# Trick games, as multiples of the base delay: (any bid or card, the lead after a
# trick is taken). A bot plays at a table's pace and leaves each finished trick
# up long enough for people to see who took it. A base of 0 stays 0.
TRICK_PACE = {"twenty-nine": (1.75, 3.0)}
# Two truths and a lie: each bot starts writing a few seconds after the match
# starts (its three statements, mark and lock then land together), and votes a
# few seconds after a round starts; both times are fixed per bot. A bot that has
# voted, or is in the spotlight, reveals for the table only after the quiz wait.
TWO_TRUTHS_WRITE_SECONDS = (4.0, 10.0)
TWO_TRUTHS_VOTE_SECONDS = (2.0, 7.0)
# One name for each bot a full room can seat (19); the web mirrors this order.
BOT_NAMES = (
    "Ada", "Bo", "Cleo", "Dax", "Eli", "Fern", "Gus", "Hana", "Ivo", "Juno",
    "Kit", "Lou", "Mika", "Nell", "Otto", "Pia", "Quin", "Rex", "Suki",
)


# Simultaneous choices, by game, that several bots may lock in during one drive.
# Each is still that bot's own policy call on its own projection; batching only
# spares a round trip per bot, so a 16- or 20-seat table never waits on its bots
# one by one. Turn-based moves, reveals and reviews are never batched.
SIMULTANEOUS = {
    "most-likely": frozenset({"vote"}),
    "hot-seat": frozenset({"choose", "predict"}),
    "quiz-night": frozenset({"answer"}),
    "would-you-rather": frozenset({"pick"}),
    "two-truths": frozenset({"write", "mark_lie", "lock", "vote"}),
}


def seated_bots(members: Iterable[tuple[Member, Profile]], match: Match) -> list[Member]:
    """The bots playing this match, in the members' order."""
    return [
        member for member, _ in members
        if member.is_bot and member.seated and member.user_id in match.participants
    ]


def joins_batch(
    engine: Engine, state: State, bots: Iterable[Member], base: float = BOT_DELAY_SECONDS
) -> bool:
    """Whether the bot due next may act in the same drive as the bot before it.

    Only a simultaneous choice that is due at once qualifies: a Quiz night bot
    still "thinking" past the base delay waits for its own drive.
    """
    bots = list(bots)
    selected = next_bot_view(engine, state, bots)
    if selected is None:
        return False
    _, view = selected
    kinds = SIMULTANEOUS.get(view.game_id, frozenset())
    if not any(_can(view, kind) for kind in kinds):
        return False
    return bot_delay(engine, state, bots, base) <= base


def next_bot_view(
    engine: Engine, state: State, bots: Iterable[Member]
) -> tuple[str, GameView] | None:
    # Sequential turns first; then simultaneous choices and legitimate reactions.
    # The strategy layer receives only the returned personalized projection.
    eligible = []
    for member in bots:
        view = engine.project_view(state, member.user_id)
        # Holding a Gang chip still permits optional stealing/returning. Once
        # ranked, a bot waits for people instead of churning chips forever.
        if view.game_id == "the-gang" and view.phase == "chips":
            pending = view.detail.get("pending_players")
            if not isinstance(pending, list) or member.user_id not in pending:
                continue
        if view.actions:
            eligible.append((member.user_id, view))
    # An out-of-turn UNO announcement must have its chance before another bot's
    # ordinary turn/catch. The one-card count and action are already authorized.
    for bot_id, view in eligible:
        if any(option.action.type == "uno" for option in view.actions):
            return bot_id, view
    # Housie: tickets are marked and prizes claimed before a bot calls again, so a
    # bot's claim lands on the call that earned it. All are that bot's own legal moves.
    for bot_id, view in eligible:
        if view.game_id == "housie" and any(
            option.action.type != "call_number" for option in view.actions
        ):
            return bot_id, view
    # Quiz night: the bots still to answer go in the order of their thinking times.
    answering = [(bot_id, view) for bot_id, view in eligible
                 if view.game_id == "quiz-night" and _can(view, "answer")]
    if answering:
        return min(answering, key=lambda item: quiz_answer_after(item[0], item[1]))
    # Two truths and a lie: a bot that has started writing finishes first; then
    # writers and voters go in the order of their own times, before any reveal.
    working = [(bot_id, view) for bot_id, view in eligible
               if view.game_id == "two-truths"
               and any(_can(view, kind) for kind in ("write", "lock", "vote"))]
    if working:
        return min(working, key=lambda item: (not _started(item[1]),
                                               two_truths_after(item[0], item[1])))
    for bot_id, view in eligible:
        if view.current_player == bot_id:
            return bot_id, view
    return eligible[0] if eligible else None


def _can(view: GameView, kind: str) -> bool:
    return any(option.action.type == kind for option in view.actions)


def quiz_answer_after(bot_id: str, view: GameView) -> float:
    """Seconds after a Quiz night question appears that this bot answers it.

    Varied per bot and question, and fixed for both, from public identifiers only.
    """
    question = view.detail.get("question")
    key = question.get("id") if isinstance(question, dict) else None
    digest = sha256(f"{bot_id}:{key}".encode()).digest()
    low, high = QUIZ_ANSWER_SECONDS
    return low + (high - low) * int.from_bytes(digest[:4], "big") / 2**32


def _started(view: GameView) -> bool:
    own = view.detail.get("own")
    typed = own.get("statements") if isinstance(own, dict) else None
    return isinstance(typed, list) and any(typed)


def two_truths_after(bot_id: str, view: GameView) -> float:
    """Seconds after writing (or a round) starts that this bot writes (or votes).

    Varied per bot and round, fixed for both, from public identifiers only.
    """
    voting = view.phase == "voting"
    round_ = view.detail.get("round")
    key = round_.get("number") if voting and isinstance(round_, dict) else "writing"
    digest = sha256(f"{bot_id}:two-truths:{key}".encode()).digest()
    low, high = TWO_TRUTHS_VOTE_SECONDS if voting else TWO_TRUTHS_WRITE_SECONDS
    return low + (high - low) * int.from_bytes(digest[:4], "big") / 2**32


def _two_truths_delay(bot_id: str, view: GameView, bot_ids: set[str], base: float) -> float:
    if _can(view, "next"):
        return max(base, BOT_REVIEW_DELAY_SECONDS.get("next", base))
    if _can(view, "write") and _started(view) or _can(view, "lock"):
        return base
    if _can(view, "write") or _can(view, "vote"):
        # As for quiz answers: wait only for the gap since the last bot that finished.
        done_key = "ready" if view.phase == "writing" else "voted"
        done = view.detail.get(done_key)
        times = [two_truths_after(other, view) for other in done or []
                 if other in bot_ids] if isinstance(done, list) else []
        return max(base, two_truths_after(bot_id, view) - max(times, default=0.0))
    return max(base, QUIZ_REVEAL_SECONDS)


def _quiz_delay(bot_id: str, view: GameView, bot_ids: set[str], base: float) -> float:
    if _can(view, "answer"):
        # Bots answer one drive at a time, so wait only for the gap since the last
        # bot answer on this question; together they answer within a few seconds.
        answered = view.detail.get("answered")
        done = [quiz_answer_after(other, view) for other in answered or []
                if other in bot_ids] if isinstance(answered, list) else []
        return max(base, quiz_answer_after(bot_id, view) - max(done, default=0.0))
    if _can(view, "reveal"):
        return max(base, QUIZ_REVEAL_SECONDS)
    return max(base, BOT_REVIEW_DELAY_SECONDS.get("next", base))


def bot_delay(
    engine: Engine, state: State, bots: Iterable[Member], base: float = BOT_DELAY_SECONDS
) -> float:
    """Seconds before the next bot may act, from that bot's own legal actions.

    Pacing only: the scheduled bot and its policy are unchanged. A pause applies
    when that bot could only advance past a review, or could catch a person who
    has not yet had a fair chance to call UNO.
    """
    bots = list(bots)
    selected = next_bot_view(engine, state, bots)
    if selected is None:
        return base
    bot_id, view = selected
    if view.game_id == "quiz-night":
        return _quiz_delay(bot_id, view, {member.user_id for member in bots}, base)
    if view.game_id == "two-truths":
        return _two_truths_delay(bot_id, view, {member.user_id for member in bots}, base)
    delay = base
    kinds = {option.action.type for option in view.actions}
    if kinds and kinds <= BOT_REVIEW_DELAY_SECONDS.keys():
        delay = max(delay, *(BOT_REVIEW_DELAY_SECONDS[kind] for kind in kinds))
    bot_ids = {member.user_id for member in bots}
    if any(
        option.action.type == "catch_uno" and option.action.target not in bot_ids
        for option in view.actions
    ):
        delay = max(delay, BOT_CATCH_GRACE_SECONDS)
    if view.game_id in TRICK_PACE and view.phase in ("bidding", "trump", "playing"):
        each, after_trick = TRICK_PACE[view.game_id]
        fresh = view.phase == "playing" and not view.detail.get("trick") and view.detail.get("tricks")
        delay = max(delay, base * (after_trick if fresh else each))
    return delay
