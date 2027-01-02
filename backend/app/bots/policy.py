"""Registry of ordinary algorithms: no model, network, secret state or shared hands."""

import json
from typing import Any, Literal

from app.bots.boards import BOARD_POLICIES
from app.bots.cards import CARD_POLICIES
from app.bots.casino import CASINO_POLICIES
from app.bots.context import SLIP_CHANCE, BotDecision, BotPolicy, Context
from app.bots.modern import MODERN_POLICIES
from app.bots.palace import PALACE_POLICIES
from app.bots.parlour import PARLOUR_POLICIES
from app.bots.tricks import TRICK_POLICIES
from app.bots.words import WORD_POLICIES
from app.core.contracts import Action, GameView, LegalAction, RuleError

Level = Literal["easy", "medium", "hard"]

# A slip never replaces these. They advance a review or round, are a courtesy or
# reaction with no real choice, or are built by the policy from several cards.
STEADY_ACTIONS = frozenset(
    {
        # Advancing a review, reveal or round for the whole table.
        "continue",
        "next_round",
        "next_prompt",
        "next_selection",
        "next_heist",
        "next",
        "reveal_hand",
        "reveal_mermaids",
        # Calling or catching UNO.
        "uno",
        "catch_uno",
        # The only move a player without a real one is offered.
        "pass",
        # A bot never claims it answered aloud; Spill or Chill stays Chill.
        "respond",
        # Composed by the policy: a rummy declaration, a clue, a Palace setup, a Deal payment.
        "declare",
        "clue",
        "arrange",
        "pay",
    }
)
# A slip never lands on these either. They leave the hand or deal, stake a whole
# stack, or are free moves that would only stall or undo the table's progress.
SLIP_AVOIDS = STEADY_ACTIONS | {"fold", "all_in", "rearrange", "return_chip"}

# Each module lists its own games, so a new bot is one entry beside its policy.
POLICIES: dict[str, BotPolicy] = {
    **BOARD_POLICIES,
    **CARD_POLICIES,
    **CASINO_POLICIES,
    **MODERN_POLICIES,
    **PALACE_POLICIES,
    **PARLOUR_POLICIES,
    **WORD_POLICIES,
    **TRICK_POLICIES,
}
BOT_GAMES = frozenset(POLICIES)


def supports_bots(game_id: str) -> bool:
    return game_id in BOT_GAMES


def observes(game_id: str) -> bool:
    """Whether this game's bots must be shown every move, not only their own turns."""
    policy = POLICIES.get(game_id)
    return policy is not None and policy.observe is not None


def observe_view(
    view: GameView, player_id: str, memory: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Observe only a bot's permitted view, even while another player acts."""
    ctx = Context(view, player_id, memory)
    # Observation is not a decision and must not advance the policy RNG cursor.
    ctx.memory["step"] = int((memory or {}).get("step", 0))
    policy = POLICIES.get(view.game_id)
    if policy and policy.observe:
        policy.observe(ctx)
    return ctx.memory


def slip_options(ctx: Context) -> list[LegalAction]:
    """Ordinary complete moves a slip may land on, from the bot's own legal actions."""
    options = [
        o
        for o in ctx.options
        if o.action.type not in SLIP_AVOIDS
        and o.action.choice != "pass"  # sitting a party prompt out is not a move
        and o.input in (None, "amount")  # cards and text need the policy to compose them
    ]
    slip_filter = POLICIES[ctx.view.game_id].slip_filter
    return slip_filter(ctx, options) if slip_filter else options


def _slip(ctx: Context, chosen: Action, level: Level) -> Action:
    chance = SLIP_CHANCE.get(level, 0.0)
    if not chance or chosen.type in STEADY_ACTIONS:
        return chosen
    if any(o.input in ("cards", "text") for o in ctx.of(chosen.type)):
        return chosen
    options = slip_options(ctx)
    if not options or all(ctx.action(o) == chosen for o in options):
        return chosen
    # Drawn after the policy has decided, from the same seeded cursor: a replay of
    # this memory and view slips at the same moments and onto the same moves.
    if ctx.random.random() >= chance:
        return chosen
    action = ctx.action(ctx.pick(options))
    after_slip = POLICIES[ctx.view.game_id].after_slip
    if action != chosen and after_slip:
        after_slip(ctx, action)
    return action


def choose_action(
    view: GameView,
    player_id: str,
    memory: dict[str, Any] | None = None,
    level: Level = "hard",
) -> BotDecision:
    if not supports_bots(view.game_id):
        raise RuleError("This experience does not use bot players.")
    if not view.actions:
        raise RuleError("This bot has no legal decision.")
    policy = POLICIES[view.game_id]
    ctx = Context(view, player_id, memory, level)
    if policy.observe:
        policy.observe(ctx)
    action = policy.act(ctx)
    if action is None:
        raise RuleError("This bot's game policy is unavailable.")
    if level != "hard" and not policy.own_level:
        action = _slip(ctx, action, level)
    if len(json.dumps(ctx.memory)) > 16384:
        raise RuleError("Bot observation memory exceeded its bound.")
    return BotDecision(action, ctx.memory)
