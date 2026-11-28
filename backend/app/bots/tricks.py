"""29 from the bot's own view only: its hand, the public tricks and, as bidder, its own trump.

Every input is in the bot's projection: its hand, the cards played to every
trick of this deal (`detail.tricks` and `detail.trick`), the bids, the partner
seating and, for the bidder alone, the face-down trump it set aside. No memory
is kept beyond the shared decision cursor.
"""

from typing import Any

from app.bots.context import Context
from app.core.contracts import Action
from app.games.twenty_nine.engine import MIN_BID, SUITS, deck, points, power, suit, trick_winner

SYMBOL_SUIT = {"♠": "S", "♥": "H", "♦": "D", "♣": "C"}
# Bidding: the most a bot will bid is this base plus its hand's value (see `max_bid`).
BID_BASE = 6
# A bot raises its own partner only with a clearly stronger hand than this margin.
PARTNER_MARGIN = 3
# How often a lower level plays a uniformly random legal card instead of its choice.
PLAY_SLIP = {"medium": 0.18, "easy": 0.5}


def best_suit(cards: list[str]) -> str:
    """The longest suit, strongest first on a tie: the bot's choice of trump."""
    return max(SUITS, key=lambda s: (sum(suit(c) == s for c in cards),
                                     sum(power(c) + 1 for c in cards if suit(c) == s)))


def max_bid(cards: list[str]) -> int:
    """The highest bid a four-card hand supports: its points, trump length and top trumps."""
    trump = best_suit(cards)
    length = sum(suit(c) == trump for c in cards)
    top = sum({"J": 2.0, "9": 1.0}.get(c[0], 0.0) for c in cards if suit(c) == trump)
    return int(BID_BASE + sum(points(c) for c in cards) + 1.5 * length + top)


def _bid(ctx: Context, hand: list[str], partner: str) -> Action:
    bids, skip = ctx.of("bid"), ctx.of("skip")
    high = ctx.detail.get("high_bid")
    limit = max_bid(hand)
    if isinstance(high, dict) and high.get("player") == partner:
        limit -= PARTNER_MARGIN  # do not outbid a partner without a much better hand
    if bids and (bids[0].minimum or MIN_BID) <= limit:
        return ctx.action(bids[0])
    return ctx.action(skip[0])


def _choose_trump(ctx: Context, hand: list[str]) -> Action:
    trump = best_suit(hand)
    # Hide the trump's lowest card: it cannot be played until the reveal.
    lowest = min((c for c in hand if suit(c) == trump), key=power)
    return ctx.action(next(o for o in ctx.of("choose_trump") if o.action.card == lowest))


class Table:
    """What this bot can see of the deal, computed from its view."""

    def __init__(self, ctx: Context) -> None:
        detail = ctx.detail
        self.me = ctx.player
        self.hand = [card.id for card in ctx.view.hand]
        teams: list[list[str]] = detail["teams"]
        self.team = next(i for i, team in enumerate(teams) if self.me in team)
        self.partner = next(p for p in teams[self.team] if p != self.me)
        self.bidder = detail.get("bidder")
        self.bidders = self.bidder in teams[self.team]
        self.revealed = bool(detail.get("trump_revealed"))
        symbol = detail.get("trump_suit")
        concealed = detail.get("concealed_trump")
        self.concealed = concealed["id"] if isinstance(concealed, dict) else None
        self.trump = SYMBOL_SUIT.get(symbol) if isinstance(symbol, str) else None
        # The bidder knows its own trump before the reveal.
        self.known_trump = self.trump or (suit(self.concealed) if self.concealed else None)
        self.trick: list[dict[str, Any]] = [
            {"player": e["player"], "card": e["card"]["id"]} for e in detail.get("trick", [])
        ]
        played = [e["card"]["id"] for t in detail.get("tricks", []) for e in t["cards"]]
        self.tricks_done = len(detail.get("tricks", []))
        seen = set(played) | {e["card"] for e in self.trick} | set(self.hand)
        if self.concealed:
            seen.add(self.concealed)
        self.unseen = [c for c in deck() if c not in seen]

    def counting_trump(self) -> str | None:
        return self.trump if self.revealed else None

    def boss(self, card: str) -> bool:
        """No card still out of sight in this suit can beat it."""
        return all(power(other) < power(card) for other in self.unseen if suit(other) == suit(card))

    def wins(self, card: str) -> bool:
        trick = [*self.trick, {"player": self.me, "card": card}]
        return trick_winner(trick, self.counting_trump()) == self.me

    def low(self, cards: list[str]) -> str:
        """The cheapest card to give away: few points, low rank, a trump last."""
        return min(cards, key=lambda c: (suit(c) == self.known_trump, points(c), power(c)))

    def feed(self, cards: list[str]) -> str:
        """The most points to hand a partner who will win, keeping trumps if possible."""
        return max(cards, key=lambda c: (suit(c) != self.known_trump, points(c), -power(c)))


def _lead(t: Table, plays: list[str]) -> str:
    trump = t.known_trump
    if t.revealed and t.bidders and trump:
        # Draw the opponents' trumps with the top trump while any are out.
        top = [c for c in plays if suit(c) == trump and t.boss(c)]
        if top and any(suit(c) == trump for c in t.unseen):
            return max(top, key=power)
    side = [c for c in plays if suit(c) != trump] or plays
    bosses = [c for c in side if t.boss(c)]
    if bosses:
        return max(bosses, key=lambda c: (points(c), power(c)))
    return t.low(side)


def _ask(t: Table) -> bool:
    """Whether asking for (or revealing) the trump now is worth it."""
    winner = trick_winner(t.trick, None)
    if winner == t.partner:
        return False
    worth = sum(points(e["card"]) for e in t.trick)
    if t.me == t.bidder:
        return worth >= 1 or t.tricks_done >= 3
    return worth >= (1 if t.bidders else 2) or t.tricks_done >= 4


def _follow(t: Table, plays: list[str]) -> str:
    winner = trick_winner(t.trick, t.counting_trump())
    last = len(t.trick) == 3
    worth = sum(points(e["card"]) for e in t.trick)
    if winner == t.partner:
        partner_card = next(e["card"] for e in t.trick if e["player"] == t.partner)
        # Before the reveal a later void opponent may still ask and trump, so only a
        # partner's top card after the trumps are out (or playing last) is sure.
        trumps_out = any(suit(c) == t.trump for c in t.unseen) if t.revealed else True
        safe = last or (t.boss(partner_card) and t.revealed
                        and (suit(partner_card) == t.trump or not trumps_out))
        return t.feed(plays) if safe else t.low(plays)
    winning = [c for c in plays if t.wins(c)]
    if not winning:
        return t.low(plays)
    cheapest = min(winning, key=lambda c: (suit(c) == t.known_trump, power(c)))
    if last:
        return cheapest
    bosses = [c for c in winning if t.boss(c) and suit(c) != t.known_trump]
    if bosses:
        return max(bosses, key=lambda c: (points(c), power(c)))
    if worth >= 2 or suit(cheapest) == t.known_trump and worth >= 1:
        return cheapest
    return t.low(plays)


def trick_action(ctx: Context) -> Action | None:
    if ctx.view.game_id != "twenty-nine":
        return None
    if moves := ctx.of("next_round"):
        return ctx.action(moves[0])
    if pairs := ctx.of("declare_pair"):
        return ctx.action(pairs[0])
    t = Table(ctx)
    if ctx.of("bid", "skip"):
        return _bid(ctx, t.hand, t.partner)
    if ctx.of("choose_trump"):
        return _choose_trump(ctx, t.hand)
    if (asks := ctx.of("ask_trump")) and _ask(t):
        return ctx.action(asks[0])
    plays = [o.action.card for o in ctx.of("play")]
    card = _lead(t, plays) if not t.trick else _follow(t, plays)
    # The level is applied here (OWN_LEVEL_GAMES): a lower level sometimes plays
    # another legal card, drawn after the decision from the same seeded cursor.
    # Bids, the trump choice, asking and the pair are never slipped: a weak
    # player's card play, not a reckless contract, keeps matches a normal length.
    if ctx.random.random() < PLAY_SLIP.get(ctx.level, 0.0):
        card = ctx.random.choice(plays)
    return ctx.action(next(o for o in ctx.of("play") if o.action.card == card))
