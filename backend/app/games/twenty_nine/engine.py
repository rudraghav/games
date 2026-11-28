"""29: bid for card points, hide a trump, and take tricks with your partner.

Four seats in two fixed partnerships (seats 1 and 3 against seats 2 and 4).
The house rules are documented in this folder's README; nothing here reads or
writes anything outside the saved state.
"""

from copy import deepcopy
from typing import Any

from pydantic import JsonValue

from app.core.cards import SUIT_SYMBOL, card_view, rng, shuffle_saved
from app.core.contracts import (
    Action,
    BaseEngine,
    CardView,
    GameManifest,
    GameView,
    LegalAction,
    PlayerView,
    RuleError,
    Setting,
    State,
    legal,
    validate_action,
)

SUITS = "SHDC"
SUIT_NAME = {"S": "Spades", "H": "Hearts", "D": "Diamonds", "C": "Clubs"}
# Within a suit, high to low. Card ids use the shared deck spelling ("T" is the ten).
POWER_ORDER = "J9ATKQ87"
POINTS = {"J": 3, "9": 2, "A": 1, "T": 1, "K": 0, "Q": 0, "8": 0, "7": 0}
MIN_BID, MAX_BID = 16, 28
PAIR_CHANGE = 4
HAND_SIZE, FIRST_DEAL = 8, 4
TRICKS = 8
SEATS = 4


def deck() -> list[str]:
    """The 32 cards: 7 to Ace in four suits, one copy each."""
    return [f"{rank}{suit}:0" for suit in SUITS for rank in POWER_ORDER]


def suit(card: str) -> str:
    return card[1]


def rank(card: str) -> str:
    return card[0]


def power(card: str) -> int:
    """Higher wins within a suit: J 7, 9 6, A 5, 10 4, K 3, Q 2, 8 1, 7 0."""
    return len(POWER_ORDER) - 1 - POWER_ORDER.index(card[0])


def points(card: str) -> int:
    return POINTS[card[0]]


def hand_order(card: str) -> tuple[int, int]:
    return SUITS.index(suit(card)), -power(card)


def team_of(order: list[str], player: str) -> int:
    """Team 0 is seats 1 and 3, team 1 is seats 2 and 4."""
    return order.index(player) % 2


def trick_winner(cards: list[dict[str, Any]], trump: str | None) -> str:
    """Highest trump if trump counts in this trick, else highest card of the led suit."""
    led = suit(cards[0]["card"])
    trumps = [entry for entry in cards if trump and suit(entry["card"]) == trump]
    contenders = trumps or [entry for entry in cards if suit(entry["card"]) == led]
    return str(max(contenders, key=lambda entry: power(entry["card"]))["player"])


class TwentyNineEngine(BaseEngine):
    def __init__(self) -> None:
        super().__init__(
            GameManifest(
                id="twenty-nine",
                name="29",
                subtitle="Bid for the points, hide a trump, win tricks with your partner",
                family="trick",
                min_players=SEATS,
                max_players=SEATS,
                minutes="30–60",
                icon="spade",
                color="plum",
                score_label="Game points",
                score_order="high",
                rules_version="house-1",
                settings=[Setting(key="short_match", label="Short match: first to 3", default=False)],
                rules=[
                    "Four players in two partnerships: seats 1 and 3 against seats 2 and 4. "
                    "32 cards, 7 to Ace. In each suit J is highest, then 9, A, 10, K, Q, 8, 7.",
                    "Cards score J 3, 9 2, A 1 and 10 1, so there are 28 points in each deal.",
                    "Everyone gets four cards. Starting left of the dealer, each player bids 16 to 28 "
                    "or passes; every bid is higher than the last, and a pass is final. If all four pass, "
                    "the next dealer deals again.",
                    "The highest bidder chooses trumps by setting one card face down, unseen. "
                    "Then everyone gets four more cards.",
                    "Left of the dealer leads. Follow suit if you can. Until the trump is revealed, "
                    "tricks go to the highest card of the suit led.",
                    "If you cannot follow suit you may ask for the trump. The face-down card is shown "
                    "and goes back to the bidder's hand, and you must play a trump if you have one. "
                    "From that trick on, the highest trump wins.",
                    "The King and Queen of trumps in one hand are the pair. Declared after the trump is "
                    "shown and your side has won a trick, it lowers the bidders' target by 4 if they hold it "
                    "and raises it by 4 if the other side does, within 16 to 28.",
                    "The bidders gain a game point if their tricks reach the target and lose one if not. "
                    "The first side to +6 wins the match; a side that falls to −6 loses it.",
                ],
            )
        )

    # ----- setup and dealing -------------------------------------------------

    def setup(
        self, players: list[str], settings: dict[str, bool], seed: int | None = None
    ) -> State:
        self.require_players(players)
        short = bool(settings.get("short_match", False))
        cards = deck()
        rng(seed).shuffle(cards)
        state: State = {
            "order": list(players),
            "turn": 0,
            "phase": "bidding",
            "settings": {"short_match": short},
            "match_target": 3 if short else 6,
            "deal": 0,
            # Seat 4 deals first, so seat 1 bids and leads first.
            "dealer": SEATS - 1,
            "game_points": [0, 0],
            "last_deal": None,
            "winners": [],
            "message": "",
        }
        self._start_deal(state, cards)
        return state

    def _start_deal(self, s: State, cards: list[str]) -> None:
        order = s["order"]
        first = (s["dealer"] + 1) % SEATS
        s["hands"] = {
            order[(first + i) % SEATS]: sorted(cards[i * FIRST_DEAL:(i + 1) * FIRST_DEAL], key=hand_order)
            for i in range(SEATS)
        }
        s["deck"] = cards[SEATS * FIRST_DEAL:]
        s.update(
            phase="bidding",
            turn=first,
            deal=s["deal"] + 1,
            bids=[],
            passed=[],
            high=None,
            bidder=None,
            bid=None,
            target=None,
            trump=None,
            trump_card=None,
            concealed=None,
            revealed=False,
            revealed_by=None,
            revealed_in=None,
            must_trump=None,
            trick=[],
            leader=first,
            tricks=[],
            points=[0, 0],
            pair=None,
            message=f"Deal {s['deal'] + 1}: bid 16 to 28 for your side, or pass.",
        )

    def _next_deal(self, s: State) -> None:
        s["dealer"] = (s["dealer"] + 1) % SEATS
        cards = deck()
        # Reproducible from the already private saved state, never from the clock.
        shuffle_saved(s, cards)
        self._start_deal(s, cards)

    # ----- legal actions -----------------------------------------------------

    def _current(self, s: State) -> str:
        return str(s["order"][s["turn"]])

    def _can_pair(self, s: State, player: str) -> bool:
        if not s["revealed"] or s["pair"] is not None or s["phase"] != "playing":
            return False
        hand = s["hands"][player]
        if not {f"K{s['trump']}:0", f"Q{s['trump']}:0"} <= set(hand):
            return False
        team = team_of(s["order"], player)
        return any(
            trick["number"] >= s["revealed_in"] and team_of(s["order"], trick["winner"]) == team
            for trick in s["tricks"]
        )

    def _plays(self, s: State, player: str) -> list[str]:
        hand = s["hands"][player]
        if not s["trick"]:
            return list(hand)
        led = suit(s["trick"][0]["card"])
        follow = [card for card in hand if suit(card) == led]
        if s["must_trump"] == player:
            # Asked for the trump: follow suit (only the bidder's returned card can
            # make that possible), else trump if able, else anything.
            return follow or [card for card in hand if suit(card) == s["trump"]] or list(hand)
        return follow or list(hand)

    def legal_actions(self, s: State, player: str) -> list[LegalAction]:
        if s["phase"] == "finished" or player not in s["order"] or player != self._current(s):
            return []
        phase = s["phase"]
        if phase == "bidding":
            high = s["high"]
            lowest = high["amount"] + 1 if high else MIN_BID
            options = []
            if lowest <= MAX_BID:
                options.append(legal("Bid", "bid", input="amount", minimum=lowest, maximum=MAX_BID))
            options.append(legal("Pass", "skip"))
            return options
        if phase == "trump":
            return [
                legal(f"Make {SUIT_NAME[suit(card)]} trump with {card_view(card).label}",
                      "choose_trump", card=card)
                for card in s["hands"][player]
            ]
        if phase == "scored":
            return [legal("Deal the next hand", "next_round")]
        options = [legal(f"Play {card_view(card).label}", "play", card=card)
                   for card in self._plays(s, player)]
        if s["trick"] and not s["revealed"] and s["must_trump"] is None:
            led = suit(s["trick"][0]["card"])
            if not any(suit(card) == led for card in s["hands"][player]):
                label = "Reveal the trump" if player == s["bidder"] else "Ask for the trump"
                options.append(legal(label, "ask_trump"))
        if self._can_pair(s, player):
            options.append(legal("Declare the pair", "declare_pair"))
        return options

    # ----- moves ------------------------------------------------------------

    def apply_action(self, state: State, player: str, action: Action) -> State:
        if state["phase"] == "finished":
            raise RuleError("This match has finished.")
        if player not in state["order"] or player != self._current(state):
            raise RuleError("It is another player's turn.")
        validate_action(self.legal_actions(state, player), action)
        s = self.copy(state)
        handler = {
            "bid": self._bid,
            "skip": self._pass,
            "choose_trump": self._choose_trump,
            "play": self._play,
            "ask_trump": self._ask_trump,
            "declare_pair": self._declare_pair,
            "next_round": self._deal_on,
        }[action.type]
        handler(s, player, action)
        return s

    def _deal_on(self, s: State, _player: str, _action: Action) -> None:
        self._next_deal(s)

    def _advance_bidding(self, s: State) -> None:
        turn = s["turn"]
        for _ in range(SEATS):
            turn = (turn + 1) % SEATS
            if s["order"][turn] not in s["passed"]:
                break
        s["turn"] = turn
        high = s["high"]
        s["message"] = (f"The bid is {high['amount']}. Bid higher or pass."
                        if high else "Nobody has bid yet. Bid 16 to 28, or pass.")

    def _bid(self, s: State, player: str, action: Action) -> None:
        s["bids"].append({"player": player, "amount": action.amount})
        s["high"] = {"player": player, "amount": action.amount}
        if action.amount == MAX_BID:
            self._end_auction(s)
        else:
            self._advance_bidding(s)

    def _pass(self, s: State, player: str, _action: Action) -> None:
        s["bids"].append({"player": player, "amount": None})
        s["passed"].append(player)
        if len(s["passed"]) == SEATS:
            s["last_deal"] = {"deal": s["deal"], "result": "all_passed", "bidder": None, "bid": None,
                              "target": None, "points": [0, 0], "team": None, "change": 0}
            self._next_deal(s)
            s["message"] = "Everyone passed, so the next dealer has dealt again."
        elif s["high"] and len(s["passed"]) == SEATS - 1:
            self._end_auction(s)
        else:
            self._advance_bidding(s)

    def _end_auction(self, s: State) -> None:
        high = s["high"]
        s.update(phase="trump", bidder=high["player"], bid=high["amount"], target=high["amount"],
                 turn=s["order"].index(high["player"]),
                 message=f"The bid is {high['amount']}. The bidder sets one card face down as trump.")

    def _choose_trump(self, s: State, player: str, action: Action) -> None:
        card = action.card
        s["hands"][player].remove(card)
        s.update(concealed=card, trump_card=card, trump=suit(card))
        order = s["order"]
        first = (s["dealer"] + 1) % SEATS
        for i in range(SEATS):
            seat = order[(first + i) % SEATS]
            s["hands"][seat].extend(s["deck"][i * FIRST_DEAL:(i + 1) * FIRST_DEAL])
            s["hands"][seat].sort(key=hand_order)
        s["deck"] = []
        s.update(phase="playing", turn=first, leader=first,
                 message="Trump is set face down. Left of the dealer leads the first trick.")

    def _ask_trump(self, s: State, player: str, _action: Action) -> None:
        bidder = s["bidder"]
        s["hands"][bidder].append(s["concealed"])
        s["hands"][bidder].sort(key=hand_order)
        s.update(concealed=None, revealed=True, revealed_by=player,
                 revealed_in=len(s["tricks"]) + 1, must_trump=player,
                 message=f"Trump is {SUIT_NAME[s['trump']]}. Play a trump if you have one.")

    def _declare_pair(self, s: State, player: str, _action: Action) -> None:
        team = team_of(s["order"], player)
        before = s["target"]
        if team == team_of(s["order"], s["bidder"]):
            s["target"] = max(MIN_BID, before - PAIR_CHANGE)
        else:
            s["target"] = min(MAX_BID, before + PAIR_CHANGE)
        s["pair"] = {"player": player, "team": team, "change": s["target"] - before}
        s["message"] = f"The pair was declared. The bidders now need {s['target']}."

    def _play(self, s: State, player: str, action: Action) -> None:
        s["hands"][player].remove(action.card)
        s["trick"].append({"player": player, "card": action.card})
        s["must_trump"] = None
        if len(s["trick"]) < SEATS:
            s["turn"] = (s["turn"] + 1) % SEATS
            led = SUIT_NAME[suit(s["trick"][0]["card"])]
            s["message"] = f"{led} were led. Follow suit if you can."
            return
        winner = trick_winner(s["trick"], s["trump"] if s["revealed"] else None)
        won = sum(points(entry["card"]) for entry in s["trick"])
        s["tricks"].append({"number": len(s["tricks"]) + 1, "leader": s["order"][s["leader"]],
                            "cards": s["trick"], "winner": winner, "points": won})
        s["points"][team_of(s["order"], winner)] += won
        s["trick"] = []
        s["leader"] = s["turn"] = s["order"].index(winner)
        if len(s["tricks"]) == TRICKS:
            self._score(s)
        elif len(s["tricks"]) == TRICKS - 1 and not s["revealed"]:
            self._annul(s)
        else:
            s["message"] = "The trick's winner leads the next one."

    def _score(self, s: State) -> None:
        team = team_of(s["order"], s["bidder"])
        made = s["points"][team] >= s["target"]
        change = 1 if made else -1
        s["game_points"][team] += change
        s["last_deal"] = {"deal": s["deal"], "result": "made" if made else "failed",
                          "bidder": s["bidder"], "bid": s["bid"], "target": s["target"],
                          "points": list(s["points"]), "team": team, "change": change}
        target = s["match_target"]
        score = s["game_points"][team]
        if abs(score) >= target:
            winning = team if score > 0 else 1 - team
            s.update(phase="finished",
                     winners=[p for p in s["order"] if team_of(s["order"], p) == winning],
                     message=f"The match is over: a side reached {'+' if score > 0 else '−'}{target}.")
            return
        s.update(phase="scored", turn=(s["dealer"] + 1) % SEATS,
                 message=("The bidders made their target and gain a game point."
                          if made else "The bidders fell short and lose a game point."))

    def _annul(self, s: State) -> None:
        # Nobody asked for the trump in seven tricks: the deal does not count.
        s["last_deal"] = {"deal": s["deal"], "result": "annulled", "bidder": s["bidder"],
                          "bid": s["bid"], "target": s["target"], "points": list(s["points"]),
                          "team": team_of(s["order"], s["bidder"]), "change": 0}
        s.update(phase="scored", turn=(s["dealer"] + 1) % SEATS,
                 message="Nobody asked for the trump in seven tricks, so this deal does not count.")

    # ----- projection --------------------------------------------------------

    def project_view(self, s: State, player: str) -> GameView:
        order = s["order"]
        deal_over = s["phase"] in ("scored", "finished")
        shown = bool(s["trump"]) and (s["revealed"] or deal_over)

        def view(card: str) -> CardView:
            return card_view(card)

        def entries(cards: list[dict[str, Any]]) -> list[JsonValue]:
            return [{"player": e["player"], "card": view(e["card"]).model_dump()} for e in cards]

        tricks: list[JsonValue] = [
            {"number": t["number"], "leader": t["leader"], "cards": entries(t["cards"]),
             "winner": t["winner"], "points": t["points"]}
            for t in s["tricks"]
        ]
        concealed = (
            view(s["concealed"]).model_dump()
            if s["concealed"] and player == s["bidder"] and not shown
            else None
        )
        return GameView(
            game_id=self.manifest.id,
            phase=s["phase"],
            current_player=None if s["phase"] == "finished" else order[s["turn"]],
            players=[
                PlayerView(id=p, count=len(s["hands"][p]), score=s["game_points"][team_of(order, p)])
                for p in order
            ],
            hand=[view(card) for card in s["hands"].get(player, [])],
            community=[view(entry["card"]) for entry in s["trick"]],
            actions=self.legal_actions(s, player),
            winners=list(s["winners"]),
            message=s["message"],
            detail={
                "deal": s["deal"],
                "dealer": order[s["dealer"]],
                "teams": [[order[0], order[2]], [order[1], order[3]]],
                "game_points": list(s["game_points"]),
                "match_target": s["match_target"],
                "settings": dict(s["settings"]),
                "bids": [dict(b) for b in s["bids"]],
                "high_bid": deepcopy(s["high"]),
                "passed": list(s["passed"]),
                "bidder": s["bidder"],
                "bid": s["bid"],
                "target": s["target"],
                "trump_set_aside": s["concealed"] is not None,
                "trump_revealed": s["revealed"],
                "trump_suit": SUIT_SYMBOL[s["trump"]] if shown else None,
                "trump_card": view(s["trump_card"]).model_dump() if shown else None,
                "concealed_trump": concealed,
                "revealed_by": s["revealed_by"],
                "revealed_in_trick": s["revealed_in"],
                "must_trump": s["must_trump"],
                "leader": order[s["leader"]] if s["phase"] == "playing" else None,
                "trick": entries(s["trick"]),
                "tricks": tricks,
                "last_trick": tricks[-1] if tricks else None,
                "points": list(s["points"]),
                "pair": deepcopy(s["pair"]),
                "last_deal": deepcopy(s["last_deal"]),
            },
        )
