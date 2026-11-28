"""29: the pack, the auction, the hidden trump, tricks, the pair, scoring and secrecy."""

import json
import random
from collections import Counter

import pytest

from app.bots import choose_action
from app.bots.tricks import best_suit, max_bid
from app.core.contracts import Action, RuleError
from app.games.registry import ENGINES
from app.games.twenty_nine.engine import (
    POWER_ORDER,
    TwentyNineEngine,
    deck,
    hand_order,
    points,
    power,
    suit,
    trick_winner,
)
from app.models import Member
from app.rooms.bots import BOT_DELAY_SECONDS, BOT_REVIEW_DELAY_SECONDS, TRICK_PACE, bot_delay
from app.rooms.public_history import public_move
from app.rooms.views import SCREEN_VIEWER, screen_table

ENGINE = TwentyNineEngine()
P = ["a", "b", "c", "d"]  # a and c against b and d; d deals first, a bids and leads first
DETAIL_KEYS = {
    "deal", "dealer", "teams", "game_points", "match_target", "settings", "bids", "high_bid",
    "passed", "bidder", "bid", "target", "trump_set_aside", "trump_revealed", "trump_suit",
    "trump_card", "concealed_trump", "revealed_by", "revealed_in_trick", "must_trump", "leader",
    "trick", "tricks", "last_trick", "points", "pair", "last_deal",
}


def start(seed=3, settings=None):
    return ENGINE.setup(list(P), settings or {}, seed=seed)


def act(state, player, kind, **fields):
    return ENGINE.apply_action(state, player, Action(type=kind, **fields))


def kinds(state, player):
    return [option.action.type for option in ENGINE.legal_actions(state, player)]


def plays(state, player):
    return sorted(o.action.card for o in ENGINE.legal_actions(state, player) if o.action.type == "play")


def every_card(state):
    cards = sum(state["hands"].values(), []) + state["deck"]
    cards += [e["card"] for e in state["trick"]]
    cards += [e["card"] for t in state["tricks"] for e in t["cards"]]
    if state["concealed"]:
        cards.append(state["concealed"])
    return Counter(cards)


def rigged(hands, trump_card, bidder="a", bid=16, revealed=False, leader="a", tricks=()):
    """A deal in play with chosen hands: `trump_card` is set aside unless revealed."""
    state = start()
    state.update(
        phase="playing", hands={p: sorted(hands[p], key=hand_order) for p in P}, deck=[],
        bids=[{"player": bidder, "amount": bid}], high={"player": bidder, "amount": bid},
        passed=[p for p in P if p != bidder], bidder=bidder, bid=bid, target=bid,
        trump=suit(trump_card), trump_card=trump_card,
        concealed=None if revealed else trump_card, revealed=revealed,
        revealed_by=bidder if revealed else None, revealed_in=1 if revealed else None,
        turn=P.index(leader), leader=P.index(leader), tricks=list(tricks),
    )
    return state


def trick(number, winner, cards=None, points_won=0):
    return {"number": number, "leader": winner, "cards": cards or [], "winner": winner,
            "points": points_won}


def step(state, actor, action, version=2):
    before = {p: ENGINE.project_view(state, p) for p in P}
    state = ENGINE.apply_action(state, actor, action)
    after = {p: ENGINE.project_view(state, p) for p in P}
    return state, public_move(before, after, actor, action, version)


# ----- the pack and the deal --------------------------------------------------


def test_manifest_is_the_documented_contract():
    m = ENGINE.manifest
    assert (m.id, m.name, m.family, m.min_players, m.max_players) == ("twenty-nine", "29", "trick", 4, 4)
    assert (m.minutes, m.icon, m.color, m.rules_version) == ("30–60", "spade", "plum", "house-1")
    assert (m.score_label, m.score_order, m.play_mode) == ("Game points", "high", "competitive")
    assert [(s.key, s.default) for s in m.settings] == [("short_match", False)]
    assert len(m.rules) == 8
    assert ENGINES["twenty-nine"].manifest.bots_supported


def test_the_pack_has_32_cards_ranked_j_9_a_10_k_q_8_7_worth_28_points():
    cards = deck()
    assert len(cards) == len(set(cards)) == 32
    assert Counter(suit(c) for c in cards) == {"S": 8, "H": 8, "D": 8, "C": 8}
    assert {c[0] for c in cards} == set("789TJQKA")
    assert sum(points(c) for c in cards) == 28
    assert {c[0]: points(c) for c in cards} == {"J": 3, "9": 2, "A": 1, "T": 1, "K": 0, "Q": 0, "8": 0, "7": 0}
    hearts = sorted((c for c in cards if suit(c) == "H"), key=power, reverse=True)
    assert [c[0] for c in hearts] == list(POWER_ORDER) == list("J9ATKQ87")


def test_seat_limits():
    for count in (3, 5):
        with pytest.raises(RuleError):
            ENGINE.setup([f"p{i}" for i in range(count)], {}, seed=1)


def test_the_first_deal_gives_four_cards_each_and_seat_one_bids_first():
    state = start()
    assert state["phase"] == "bidding" and state["deal"] == 1
    assert state["order"][state["dealer"]] == "d"
    assert ENGINE.project_view(state, "a").current_player == "a"
    assert all(len(state["hands"][p]) == 4 for p in P) and len(state["deck"]) == 16
    assert every_card(state) == Counter(deck())


def test_the_same_seed_deals_the_same_match():
    one, two, other = start(seed=11), start(seed=11), start(seed=12)
    assert one == two and one["hands"] != other["hands"]

    def all_pass(state):
        for player in P:
            state = act(state, player, "skip")  # all pass: the redeal is reproducible too
        return state

    assert all_pass(one) == all_pass(two) and all_pass(one)["deal"] == 2
    assert all_pass(one)["hands"] != one["hands"]


# ----- the auction -------------------------------------------------------------


def test_bids_run_from_16_to_28_and_each_must_be_higher():
    state = start()
    [bid] = [o for o in ENGINE.legal_actions(state, "a") if o.action.type == "bid"]
    assert (bid.input, bid.minimum, bid.maximum, bid.step) == ("amount", 16, 28, 1)
    for amount in (15, 29):
        with pytest.raises(RuleError):
            act(state, "a", "bid", amount=amount)
    state = act(state, "a", "bid", amount=18)
    [bid] = [o for o in ENGINE.legal_actions(state, "b") if o.action.type == "bid"]
    assert bid.minimum == 19
    with pytest.raises(RuleError):
        act(state, "b", "bid", amount=18)
    with pytest.raises(RuleError):
        act(state, "c", "bid", amount=20)  # not c's turn
    detail = ENGINE.project_view(state, "c").detail
    assert detail["high_bid"] == {"player": "a", "amount": 18} and detail["bids"] == [{"player": "a", "amount": 18}]


def test_a_pass_is_final_and_three_passes_after_a_bid_end_the_auction():
    state = act(start(), "a", "bid", amount=16)
    state = act(state, "b", "skip")
    state = act(state, "c", "bid", amount=17)  # partners may outbid each other
    state = act(state, "d", "skip")
    # b passed, so the turn goes from d straight to a.
    assert ENGINE.project_view(state, "a").current_player == "a"
    state = act(state, "a", "bid", amount=18)
    assert ENGINE.project_view(state, "a").current_player == "c"
    assert ENGINE.legal_actions(state, "b") == []
    state = act(state, "c", "skip")
    assert state["phase"] == "trump" and state["bidder"] == "a" and state["bid"] == state["target"] == 18
    assert kinds(state, "a") == ["choose_trump"] * 4


def test_a_bid_of_28_ends_the_auction_at_once():
    state = act(start(), "a", "bid", amount=20)
    state = act(state, "b", "bid", amount=28)
    assert state["phase"] == "trump" and state["bidder"] == "b" and state["bid"] == 28


def test_a_bid_of_28_leaves_no_bid_option():
    state = start()
    state["high"] = {"player": "d", "amount": 28}
    assert kinds(state, "a") == ["skip"]


def test_when_all_four_pass_the_next_dealer_deals_again():
    state = start(seed=5)
    first_hands = json.dumps(state["hands"])
    for player in P:
        state = act(state, player, "skip")
    assert state["phase"] == "bidding" and state["deal"] == 2
    assert state["order"][state["dealer"]] == "a"
    assert ENGINE.project_view(state, "a").current_player == "b"
    assert json.dumps(state["hands"]) != first_hands
    assert state["bids"] == [] and state["passed"] == [] and state["game_points"] == [0, 0]
    assert state["last_deal"]["result"] == "all_passed"
    assert every_card(state) == Counter(deck())


# ----- the trump ---------------------------------------------------------------


def auction_won(seed=3):
    state = act(start(seed), "a", "bid", amount=16)
    for player in ("b", "c", "d"):
        state = act(state, player, "skip")
    return state


def test_the_bidder_sets_one_card_aside_that_only_they_see():
    state = auction_won()
    card = state["hands"]["a"][1]
    labels = [o.label for o in ENGINE.legal_actions(state, "a")]
    assert all(label.startswith("Make ") and " trump with " in label for label in labels)
    state = act(state, "a", "choose_trump", card=card)
    assert state["phase"] == "playing" and state["concealed"] == card and state["trump"] == suit(card)
    assert card not in state["hands"]["a"]
    assert [len(state["hands"][p]) for p in P] == [7, 8, 8, 8] and state["deck"] == []
    assert every_card(state) == Counter(deck())
    own = ENGINE.project_view(state, "a")
    assert own.detail["concealed_trump"]["id"] == card and own.detail["trump_suit"] is None
    assert own.detail["trump_set_aside"] is True and own.current_player == "a"
    for viewer in ("b", "c", "d", SCREEN_VIEWER, "nobody"):
        wire = ENGINE.project_view(state, viewer).model_dump_json()
        assert card not in wire, viewer
        assert ENGINE.project_view(state, viewer).detail["concealed_trump"] is None
    assert card not in screen_table("twenty-nine", state).model_dump_json()


def test_only_the_bidder_can_choose_and_only_a_card_in_hand():
    state = auction_won()
    with pytest.raises(RuleError):
        act(state, "b", "choose_trump", card=state["hands"]["b"][0])
    with pytest.raises(RuleError):
        act(state, "a", "choose_trump", card=state["hands"]["b"][0])


# ----- playing -------------------------------------------------------------------


HANDS = {
    "a": ["JH:0", "7D:0", "8C:0"],          # bidder; 9H set aside as trump
    "b": ["AD:0", "JS:0", "7H:0"],
    "c": ["8D:0", "9S:0", "AC:0"],
    "d": ["JC:0", "TC:0", "KS:0"],           # no diamonds
}


def test_players_must_follow_suit_and_may_lead_anything():
    state = rigged(HANDS, "9H:0")
    assert plays(state, "a") == sorted(HANDS["a"])
    assert "ask_trump" not in kinds(state, "a")
    state = act(state, "a", "play", card="7D:0")
    assert plays(state, "b") == ["AD:0"] and "ask_trump" not in kinds(state, "b")
    with pytest.raises(RuleError):
        act(state, "b", "play", card="JS:0")
    state = act(state, "b", "play", card="AD:0")
    state = act(state, "c", "play", card="8D:0")
    # d holds no diamonds: any card, or ask for the trump.
    assert plays(state, "d") == sorted(HANDS["d"]) and "ask_trump" in kinds(state, "d")


def test_before_the_reveal_a_trump_suit_card_does_not_win():
    state = rigged({**HANDS, "d": ["7H:0", "TC:0", "KS:0"], "b": ["AD:0", "JS:0", "JC:0"]}, "9H:0")
    for player, card in [("a", "7D:0"), ("b", "AD:0"), ("c", "8D:0"), ("d", "7H:0")]:
        state = act(state, player, "play", card=card)
    assert state["tricks"][0]["winner"] == "b" and state["revealed"] is False
    assert state["points"] == [0, 1]
    assert ENGINE.project_view(state, "b").current_player == "b"


def test_asking_reveals_the_trump_returns_the_card_and_the_asker_must_trump():
    hands = {**HANDS, "d": ["7H:0", "TC:0", "KS:0"]}
    state = rigged(hands, "9H:0")
    for player, card in [("a", "7D:0"), ("b", "AD:0"), ("c", "8D:0")]:
        state = act(state, player, "play", card=card)
    assert [o.label for o in ENGINE.legal_actions(state, "d") if o.action.type == "ask_trump"] == ["Ask for the trump"]
    state = act(state, "d", "ask_trump")
    assert state["revealed"] and state["concealed"] is None and "9H:0" in state["hands"]["a"]
    assert plays(state, "d") == ["7H:0"]  # must play a trump when holding one
    assert "ask_trump" not in kinds(state, "d")
    for viewer in P + [SCREEN_VIEWER]:
        detail = ENGINE.project_view(state, viewer).detail
        assert detail["trump_revealed"] and detail["trump_suit"] == "♥"
        assert detail["trump_card"]["id"] == "9H:0" and detail["concealed_trump"] is None
        assert detail["revealed_by"] == "d" and detail["must_trump"] == "d"
        assert detail["revealed_in_trick"] == 1 and detail["trump_set_aside"] is False
    assert ENGINE.project_view(state, "a").players[0].count == 3
    state = act(state, "d", "play", card="7H:0")
    # The 7 of trumps takes the trick from the Ace of the suit led.
    assert state["tricks"][0]["winner"] == "d" and state["must_trump"] is None


def test_an_asker_without_trumps_may_play_anything():
    state = rigged(HANDS, "9H:0")
    for player, card in [("a", "7D:0"), ("b", "AD:0"), ("c", "8D:0")]:
        state = act(state, player, "play", card=card)
    state = act(state, "d", "ask_trump")
    assert plays(state, "d") == sorted(HANDS["d"])


def test_the_bidder_reveals_and_follows_with_the_returned_card_of_the_suit_led():
    hands = {"a": ["JS:0", "7D:0"], "b": ["AH:0", "8S:0"], "c": ["7S:0", "KD:0"], "d": ["QS:0", "8D:0"]}
    state = rigged(hands, "9H:0", leader="b")
    state = act(state, "b", "play", card="AH:0")
    for player in ("c", "d"):
        assert "ask_trump" in kinds(state, player)
        state = act(state, player, "play", card=state["hands"][player][0])
    reveal = [o for o in ENGINE.legal_actions(state, "a") if o.action.type == "ask_trump"]
    assert [o.label for o in reveal] == ["Reveal the trump"]
    state = act(state, "a", "ask_trump")
    assert plays(state, "a") == ["9H:0"]
    state = act(state, "a", "play", card="9H:0")
    assert state["tricks"][0]["winner"] == "a"  # 9 of trumps over the Ace


def test_trump_counts_in_the_whole_reveal_trick_and_after():
    # b discards a trump without asking; c asks later in the same trick: b's trump counts.
    hands = {"a": ["7D:0", "JS:0"], "b": ["8H:0", "8S:0"], "c": ["7C:0", "9S:0"], "d": ["AD:0", "TS:0"]}
    state = rigged(hands, "9H:0", bidder="d", leader="a")
    state = act(state, "a", "play", card="7D:0")
    state = act(state, "b", "play", card="8H:0")
    state = act(state, "c", "ask_trump")
    assert plays(state, "c") == ["7C:0", "9S:0"]  # no trumps
    state = act(state, "c", "play", card="7C:0")
    state = act(state, "d", "play", card="AD:0")
    assert state["tricks"][0]["winner"] == "b"
    # After the reveal: the highest trump, else the highest card of the suit led.
    assert trick_winner([{"player": "a", "card": "7S:0"}, {"player": "b", "card": "JS:0"},
                         {"player": "c", "card": "7H:0"}, {"player": "d", "card": "8H:0"}], "H") == "d"
    assert trick_winner([{"player": "a", "card": "7S:0"}, {"player": "b", "card": "JS:0"},
                         {"player": "c", "card": "AD:0"}, {"player": "d", "card": "9S:0"}], "H") == "b"
    assert trick_winner([{"player": "a", "card": "7S:0"}, {"player": "b", "card": "JH:0"}], None) == "a"


def test_ask_is_not_offered_after_the_reveal():
    state = rigged({**HANDS, "a": ["JH:0", "9H:0", "7D:0", "8C:0"]}, "9H:0", revealed=True)
    for player, card in [("a", "7D:0"), ("b", "AD:0"), ("c", "8D:0")]:
        state = act(state, player, "play", card=card)
    assert "ask_trump" not in kinds(state, "d") and plays(state, "d") == sorted(HANDS["d"])


# ----- the pair ----------------------------------------------------------------


def pair_state(holder, bid, won_by, revealed_in=1):
    hands = {p: ["7S:0", "8S:0"] for p in P}
    hands[holder] = ["KH:0", "QH:0"]
    hands["a"] = hands["a"] + (["9H:0"] if holder != "a" else [])
    state = rigged(hands, "9H:0", bid=bid, revealed=True, leader=holder,
                   tricks=[trick(1, won_by), trick(2, won_by)])
    state["revealed_in"] = revealed_in
    return state


@pytest.mark.parametrize(("bid", "target"), [(16, 16), (18, 16), (20, 16), (22, 18), (28, 24)])
def test_the_bidders_pair_lowers_the_target_by_four_but_not_below_16(bid, target):
    state = pair_state("c", bid, won_by="a")
    assert "declare_pair" in kinds(state, "c")
    state = act(state, "c", "declare_pair")
    assert state["target"] == target
    assert state["pair"] == {"player": "c", "team": 0, "change": target - bid}
    assert "declare_pair" not in kinds(state, "c")  # once per deal; c still plays
    assert ENGINE.project_view(state, "a").current_player == "c" and plays(state, "c")


@pytest.mark.parametrize(("bid", "target"), [(16, 20), (20, 24), (25, 28), (28, 28)])
def test_the_opponents_pair_raises_the_target_by_four_but_not_above_28(bid, target):
    state = pair_state("d", bid, won_by="b")
    state = act(state, "d", "declare_pair")
    assert state["target"] == target and state["pair"]["team"] == 1


def test_the_pair_waits_for_the_reveal_and_a_trick_won_since():
    assert "declare_pair" not in kinds(pair_state("c", 20, won_by="b"), "c")  # other side won
    assert "declare_pair" not in kinds(pair_state("c", 20, won_by="a", revealed_in=3), "c")
    hidden = pair_state("c", 20, won_by="a")
    hidden.update(revealed=False, concealed="9H:0", revealed_in=None)
    hidden["hands"]["a"].remove("9H:0")
    assert "declare_pair" not in kinds(hidden, "c")
    missing = pair_state("c", 20, won_by="a")
    missing["hands"]["c"] = ["KH:0", "7D:0"]
    assert "declare_pair" not in kinds(missing, "c")
    with pytest.raises(RuleError):
        act(missing, "c", "declare_pair")


# ----- scoring and the match ---------------------------------------------------


def last_trick_state(team_points, target=18, game_points=(0, 0), settings=None):
    """Seven tricks taken; a leads the Jack of trumps (3 points) to the last one."""
    hands = {"a": ["JH:0"], "b": ["7S:0"], "c": ["8S:0"], "d": ["QS:0"]}
    state = rigged(hands, "9H:0", bid=target, revealed=True,
                   tricks=[trick(n, "b") for n in range(1, 8)])
    state.update(points=list(team_points), game_points=list(game_points))
    if settings:
        state.update(settings=settings, match_target=3)
    return state


def finish(state):
    for player, card in [("a", "JH:0"), ("b", "7S:0"), ("c", "8S:0"), ("d", "QS:0")]:
        state = act(state, player, "play", card=card)
    return state


def test_reaching_the_target_gains_a_game_point_for_the_bidders_only():
    state = finish(last_trick_state((15, 10)))
    assert state["points"] == [18, 10] and state["game_points"] == [1, 0]
    assert state["phase"] == "scored" and state["last_deal"]["result"] == "made"
    assert state["last_deal"] == {"deal": 1, "result": "made", "bidder": "a", "bid": 18, "target": 18,
                                  "points": [18, 10], "team": 0, "change": 1}
    # The next dealer deals the next hand.
    assert kinds(state, "a") == ["next_round"] and kinds(state, "b") == []
    state = act(state, "a", "next_round")
    assert state["phase"] == "bidding" and state["deal"] == 2 and state["order"][state["dealer"]] == "a"
    assert every_card(state) == Counter(deck()) and state["game_points"] == [1, 0]
    assert ENGINE.project_view(state, "a").detail["last_deal"]["result"] == "made"


def test_falling_short_loses_a_game_point():
    state = finish(last_trick_state((14, 11)))
    assert state["game_points"] == [-1, 0] and state["last_deal"]["result"] == "failed"


@pytest.mark.parametrize(("game_points", "team_points", "winners"), [
    ((5, 3), (15, 10), ["a", "c"]),      # bidders reach +6
    ((-5, 3), (10, 15), ["b", "d"]),     # bidders fall to -6
])
def test_the_match_ends_at_plus_or_minus_six(game_points, team_points, winners):
    state = finish(last_trick_state(team_points, game_points=game_points))
    assert state["phase"] == "finished" and state["winners"] == winners
    assert all(ENGINE.legal_actions(state, p) == [] for p in P)
    view = ENGINE.project_view(state, "b")
    assert view.current_player is None and [p.score for p in view.players] == [
        state["game_points"][0], state["game_points"][1]] * 2


def test_a_short_match_ends_at_three():
    state = start(settings={"short_match": True})
    assert state["match_target"] == 3 and ENGINE.project_view(state, "a").detail["match_target"] == 3
    state = finish(last_trick_state((15, 10), game_points=(2, 0), settings={"short_match": True}))
    assert state["phase"] == "finished" and state["winners"] == ["a", "c"]


def test_a_deal_with_no_reveal_in_seven_tricks_does_not_count():
    hands = {"a": ["7D:0", "7C:0"], "b": ["8D:0", "8C:0"], "c": ["9D:0", "9C:0"], "d": ["TD:0", "TC:0"]}
    state = rigged(hands, "JH:0", tricks=[trick(n, "a") for n in range(1, 7)], leader="a")
    state["game_points"] = [2, -1]
    for player, card in [("a", "7D:0"), ("b", "8D:0"), ("c", "9D:0"), ("d", "TD:0")]:
        state = act(state, player, "play", card=card)
    assert state["phase"] == "scored" and state["last_deal"]["result"] == "annulled"
    assert state["game_points"] == [2, -1] and state["last_deal"]["change"] == 0
    for viewer in P:
        detail = ENGINE.project_view(state, viewer).detail
        assert detail["trump_card"]["id"] == "JH:0" and detail["trump_suit"] == "♥"
        # The cards still in other hands stay private.
        wire = ENGINE.project_view(state, viewer).model_dump_json()
        assert not [c for p in P if p != viewer for c in state["hands"][p] if c in wire]


# ----- the projection ----------------------------------------------------------


def test_every_phase_projects_exactly_the_documented_keys():
    state = start()
    seen = set()
    rand = random.Random(4)
    for _ in range(400):
        seen.add(state["phase"])
        for viewer in P + [SCREEN_VIEWER]:
            view = ENGINE.project_view(state, viewer)
            assert set(view.detail) == DETAIL_KEYS
            assert [c.id for c in view.hand] == state["hands"].get(viewer, [])
            assert [c.id for c in view.community] == [e["card"] for e in state["trick"]]
        if state["phase"] == "finished":
            break
        actor = ENGINE.project_view(state, "a").current_player
        option = rand.choice(ENGINE.legal_actions(state, actor))
        action = option.action
        if option.input == "amount":
            action = action.model_copy(update={"amount": option.minimum})
        state = ENGINE.apply_action(state, actor, action)
    assert {"bidding", "trump", "playing", "scored"} <= seen


def test_rejected_actions_leave_the_state_untouched():
    state = rigged(HANDS, "9H:0")
    before = json.dumps(state, sort_keys=True)
    for player, action in [
        ("b", Action(type="play", card="AD:0")),          # not b's turn
        ("a", Action(type="play", card="AD:0")),          # not a's card
        ("a", Action(type="ask_trump")),                  # leading
        ("a", Action(type="declare_pair")),
        ("a", Action(type="bid", amount=17)),
        ("a", Action(type="next_round")),
        ("nobody", Action(type="play", card="JH:0")),
        ("a", Action(type="invented")),
    ]:
        with pytest.raises(RuleError):
            ENGINE.apply_action(state, player, action)
    assert json.dumps(state, sort_keys=True) == before


def hidden_ids(state, viewer):
    """Card ids this viewer must not find anywhere in their view."""
    trump_public = state["revealed"] or state["phase"] in ("scored", "finished")
    hidden = {c for p in P if p != viewer for c in state["hands"][p]} | set(state["deck"])
    if trump_public:
        hidden.discard(state["trump_card"])
    elif state["concealed"] and viewer != state["bidder"]:
        hidden.add(state["concealed"])
    return hidden


def check_secrecy(state, event=None):
    for viewer in P + [SCREEN_VIEWER, "nobody"]:
        wire = ENGINE.project_view(state, viewer).model_dump_json()
        assert '"deck"' not in wire and '"seed"' not in wire and "_shuffle" not in wire
        leaked = [c for c in hidden_ids(state, viewer) if json.dumps(c) in wire]
        assert not leaked, (viewer, state["phase"], leaked)
    screen = screen_table("twenty-nine", state).model_dump_json()
    assert not [c for c in hidden_ids(state, SCREEN_VIEWER) if json.dumps(c) in screen]
    if event is not None:
        text = event.model_dump_json()
        for player in P:
            for card in state["hands"][player]:
                if card != state["trump_card"] or not state["revealed"]:
                    assert json.dumps(card) not in text, (event.label, card)
        if state["concealed"] and not state["revealed"] and state["phase"] == "playing":
            assert json.dumps(state["concealed"]) not in text


@pytest.mark.parametrize("seed", [1, 2, 3])
def test_no_view_history_or_screen_ever_leaks_a_hand_or_the_hidden_trump(seed):
    state = start(seed=seed)
    rand = random.Random(seed)
    memory = {p: {"seed": f"leak:{seed}:{p}"} for p in P}
    for version in range(2, 6000):
        if state["phase"] == "finished":
            break
        actor = ENGINE.project_view(state, "a").current_player
        view = ENGINE.project_view(state, actor)
        if seed == 3:  # one match of bots, the rest random legal moves
            decision = choose_action(view, actor, memory[actor])
            memory[actor], action = decision.memory, decision.action
        else:
            option = rand.choice(view.actions)
            action = option.action
            if option.input == "amount":
                action = action.model_copy(update={"amount": rand.randint(option.minimum, option.maximum)
                                                   if rand.random() < 0.3 else option.minimum})
        state, event = step(state, actor, action, version)
        check_secrecy(state, event)
        assert every_card(state) == Counter(deck())
        if action.type == "choose_trump":
            assert event.label == "Chose a trump" and event.cards == []
    assert state["phase"] == "finished"


def test_a_view_does_not_depend_on_cards_the_viewer_cannot_see():
    state = act(auction_won(seed=8), "a", "choose_trump", card=auction_won(seed=8)["hands"]["a"][0])
    state = act(state, "a", "play", card=state["hands"]["a"][0])
    for viewer in ("b", "c", "d"):
        wire = ENGINE.project_view(state, viewer).model_dump_json()
        # Canary: deal every card the viewer cannot see (other hands and the
        # hidden trump) out again in another order. Same bytes.
        other = json.loads(json.dumps(state))
        others = [p for p in P if p != viewer]
        unseen = sorted(sum((other["hands"][p] for p in others), []) + [other["concealed"]], reverse=True)
        rand = random.Random(viewer)
        rand.shuffle(unseen)
        for p in others:
            other["hands"][p] = sorted([unseen.pop() for _ in state["hands"][p]], key=hand_order)
        other["concealed"] = other["trump_card"] = unseen.pop()
        other["trump"] = suit(other["concealed"])
        assert other["hands"] != state["hands"]
        assert ENGINE.project_view(other, viewer).model_dump_json() == wire
        seat = ENGINE.project_view(other, viewer)
        if seat.actions:
            assert choose_action(seat, viewer, {"seed": 1}) == choose_action(
                ENGINE.project_view(state, viewer), viewer, {"seed": 1})


# ----- history -------------------------------------------------------------------


def test_history_names_bids_the_reveal_and_trick_winners_but_never_the_hidden_card():
    state = start(seed=3)
    state, event = step(state, "a", Action(type="bid", amount=17))
    assert (event.type, event.label) == ("bid", "Bid 17")
    state, event = step(state, "b", Action(type="skip"))
    assert event.label == "Passed"
    for player in ("c", "d"):
        state = act(state, player, "skip")
    hidden = state["hands"]["a"][0]
    state, event = step(state, "a", Action(type="choose_trump", card=hidden))
    assert event.label == "Chose a trump" and hidden not in event.model_dump_json()

    state = rigged({**HANDS, "d": ["7H:0", "TC:0", "KS:0"]}, "9H:0")
    state, event = step(state, "a", Action(type="play", card="7D:0"))
    assert event.label == "Played" and [c.id for c in event.cards] == ["7D:0"]
    state = act(act(state, "b", "play", card="AD:0"), "c", "play", card="8D:0")
    state, event = step(state, "d", Action(type="ask_trump"))
    assert event.label == "Asked for the trump: Hearts" and [c.id for c in event.cards] == ["9H:0"]
    state, event = step(state, "d", Action(type="play", card="7H:0"))
    assert event.label == "Played and won the trick" and [c.id for c in event.cards] == ["7H:0"]

    state = rigged({**HANDS, "b": ["AD:0", "JS:0", "JC:0"]}, "9H:0")
    for player, card in [("a", "7D:0"), ("b", "AD:0"), ("c", "8D:0")]:
        state = act(state, player, "play", card=card)
    state, event = step(state, "d", Action(type="play", card="TC:0"))
    assert (event.label, event.targets) == ("Played; the trick went to", ["b"])


def test_history_for_the_bidders_reveal_the_pair_the_next_hand_and_an_all_pass():
    hands = {"a": ["JS:0", "7D:0"], "b": ["AH:0", "8S:0"], "c": ["7S:0", "KD:0"], "d": ["QS:0", "8D:0"]}
    state = rigged(hands, "9H:0", leader="b")
    for player, card in [("b", "AH:0"), ("c", "7S:0"), ("d", "QS:0")]:
        state = act(state, player, "play", card=card)
    state, event = step(state, "a", Action(type="ask_trump"))
    assert event.label == "Revealed the trump: Hearts"
    state, event = step(pair_state("c", 20, won_by="a"), "c", Action(type="declare_pair"))
    assert event.label == "Declared the pair" and event.cards == []
    state, event = step(finish(last_trick_state((15, 10))), "a", Action(type="next_round"))
    assert event.label == "Dealt the next hand" and event.cards == []
    state = start()
    for player in ("a", "b", "c"):
        state = act(state, player, "skip")
    state, event = step(state, "d", Action(type="skip"))
    assert event.label == "Passed, and the cards were dealt again" and event.cards == []


# ----- bots ----------------------------------------------------------------------


def bidding_view(hand, high=None, viewer="a"):
    state = start()
    state["hands"][viewer] = hand
    state["turn"] = P.index(viewer)
    if high:
        state["high"] = {"player": high[0], "amount": high[1]}
        state["bids"] = [{"player": high[0], "amount": high[1]}]
    return ENGINE.project_view(state, viewer)


def test_bots_bid_by_hand_strength_and_respect_a_partners_bid():
    strong = ["JH:0", "9H:0", "AH:0", "TH:0"]
    assert best_suit(strong) == "H" and max_bid(strong) >= 20
    decision = choose_action(bidding_view(strong), "a", {"seed": 1})
    assert decision.action == Action(type="bid", amount=16)
    weak = ["7S:0", "8D:0", "QC:0", "KH:0"]
    assert choose_action(bidding_view(weak), "a", {"seed": 1}).action.type == "skip"
    fair = ["JS:0", "9S:0", "7D:0", "8C:0"]
    assert choose_action(bidding_view(fair, high=("d", 16), viewer="a"), "a", {"seed": 1}).action == Action(
        type="bid", amount=17)
    # The same hand does not outbid its own partner (c) at 16.
    assert choose_action(bidding_view(fair, high=("c", 16), viewer="a"), "a", {"seed": 1}).action.type == "skip"


def test_a_bot_bidder_hides_the_lowest_card_of_its_longest_suit():
    state = auction_won()
    state["hands"]["a"] = ["JS:0", "9S:0", "7S:0", "AD:0"]
    deck_cards = [c for c in deck() if c not in sum(state["hands"].values(), [])]
    state["deck"] = deck_cards[:16]
    decision = choose_action(ENGINE.project_view(state, "a"), "a", {"seed": 1})
    assert decision.action == Action(type="choose_trump", card="7S:0")


def bot_play(hands, plays_so_far, trump="9H:0", bidder="a", leader="a", revealed=False):
    state = rigged(hands, trump, bidder=bidder, leader=leader, revealed=revealed)
    for player, card in plays_so_far:
        state = act(state, player, "play", card=card)
    actor = ENGINE.project_view(state, "a").current_player
    return choose_action(ENGINE.project_view(state, actor), actor, {"seed": 1}).action


def test_a_bot_feeds_points_to_a_partner_who_wins_when_it_plays_last():
    hands = {"a": ["7D:0", "8C:0"], "b": ["JD:0", "8S:0"], "c": ["8D:0", "7C:0"], "d": ["9D:0", "AD:0", "QS:0"]}
    action = bot_play(hands, [("a", "7D:0"), ("b", "JD:0"), ("c", "8D:0")])
    assert action == Action(type="play", card="9D:0")


def test_a_bot_does_not_overtake_a_partner_whose_card_is_not_safe():
    hands = {"a": ["7D:0", "8C:0"], "b": ["9D:0", "8S:0"], "c": ["7S:0", "7C:0"], "d": ["JD:0", "8D:0", "QS:0"]}
    action = bot_play(hands, [("b", "9D:0"), ("c", "7S:0")], leader="b")
    assert action == Action(type="play", card="8D:0")


def test_a_bot_wins_cheaply_when_it_plays_last():
    hands = {"a": ["TD:0", "8C:0"], "b": ["7D:0", "8S:0"], "c": ["8D:0", "7C:0"], "d": ["JD:0", "9D:0", "AD:0"]}
    action = bot_play(hands, [("a", "TD:0"), ("b", "7D:0"), ("c", "8D:0")])
    assert action == Action(type="play", card="AD:0")


def test_a_bot_asks_for_the_trump_when_the_other_side_is_taking_points():
    hands = {"a": ["JD:0", "8C:0"], "b": ["7D:0", "8S:0"], "c": ["8D:0", "7C:0"], "d": ["JS:0", "9S:0", "AS:0"]}
    action = bot_play(hands, [("a", "JD:0"), ("b", "7D:0"), ("c", "8D:0")])
    assert action == Action(type="ask_trump")
    # With its partner winning, it does not ask.
    hands = {"a": ["7D:0", "8C:0"], "b": ["JD:0", "8S:0"], "c": ["8D:0", "7C:0"], "d": ["JS:0", "9S:0", "AS:0"]}
    action = bot_play(hands, [("a", "7D:0"), ("b", "JD:0"), ("c", "8D:0")])
    assert action.type == "play"


def test_a_bot_always_declares_the_pair():
    state = pair_state("c", 20, won_by="a")
    assert choose_action(ENGINE.project_view(state, "c"), "c", {"seed": 1}).action.type == "declare_pair"


def test_hard_bots_beat_random_players_over_whole_matches():
    wins = 0
    for seed in range(6):
        state = start(seed=seed)
        rand = random.Random(seed)
        memory = {p: {"seed": f"duel:{seed}:{p}"} for p in P}
        for _ in range(4000):
            if state["phase"] == "finished":
                break
            actor = ENGINE.project_view(state, "a").current_player
            view = ENGINE.project_view(state, actor)
            if actor in ("a", "c"):
                decision = choose_action(view, actor, memory[actor])
                memory[actor], action = decision.memory, decision.action
            else:
                option = rand.choice(view.actions)
                action = option.action.model_copy(update={"amount": option.minimum or 0})
            state = ENGINE.apply_action(state, actor, action)
        assert state["phase"] == "finished"
        wins += state["winners"] == ["a", "c"]
    assert wins >= 5


def test_bot_pacing_feels_like_a_card_table():
    bots = [Member(room_id="room", user_id=p, is_bot=True, seated=True) for p in ("b", "c", "d")]
    each, after_trick = TRICK_PACE["twenty-nine"]
    state = rigged(HANDS, "9H:0")
    state = act(state, "a", "play", card="7D:0")
    assert bot_delay(ENGINE, state, bots) == BOT_DELAY_SECONDS * each
    for player, card in [("b", "AD:0"), ("c", "8D:0"), ("d", "KS:0")]:
        state = act(state, player, "play", card=card)
    assert ENGINE.project_view(state, "a").current_player == "b"  # b took the trick and leads
    assert bot_delay(ENGINE, state, bots) == BOT_DELAY_SECONDS * after_trick
    summary = finish(last_trick_state((15, 10)))
    summary["turn"] = 1  # the next dealer, b, is a bot
    assert bot_delay(ENGINE, summary, bots) == BOT_REVIEW_DELAY_SECONDS["next_round"]
    assert bot_delay(ENGINE, state, bots, base=0.0) == 0.0
