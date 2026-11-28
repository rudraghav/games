"""Safe public move descriptions from authorized projections, not engine state.

The exact same card face must exist in an allowlisted public zone for every
participant before it can enter durable history. Private hands, arbitrary detail,
engine messages and submitted text are never copied. Hidden choices receive a
fixed description. Current viewers cannot use history to read a private face.
"""

from collections.abc import Mapping
from typing import Any

from pydantic import ValidationError

from app.core.contracts import Action, CardView, GameView
from app.rooms.public_actions import public_action
from app.rooms.schemas import PublicMoveView

HISTORY_LIMIT = 80
CARD_LIMIT = 12

LABELS: dict[str, dict[str, str]] = {
    # Read as "Dev played: Red 7 → you"; outcomes (who drew, swaps) show on the table.
    "uno": {"play": "Played", "draw": "Drew from the pile", "choose": "Chose a colour",
            "uno": "Called UNO!", "catch_uno": "Caught a missed UNO",
            "accept": "Took 4 cards", "challenge": "Challenged the Wild +4",
            "end_turn": "Passed after drawing"},
    "deal": {"bank": "Banked a card", "property": "Placed a property", "play": "Played an action",
             "rearrange": "Moved a property", "pay": "Paid a bill", "no": "Played Just Say No",
             "accept": "Let the last play stand", "choose": "Chose a card to take",
             "keep": "Kept a public card", "give": "Gave a public card",
             "discard": "Discarded a card", "settle_debt": "Gave a hand card to settle a debt",
             "end_turn": "Ended the turn"},
    # Casino amounts are the chips put in by that move, so a raise reads "raised with".
    "holdem": {"fold": "Folded", "check": "Checked", "call": "Called", "raise": "Raised with",
               "all_in": "Went all in with"},
    "teen-patti": {"fold": "Packed", "peek": "Looked at their cards", "bet": "Bet",
                   "show": "Asked for a show", "sideshow": "Asked for a sideshow",
                   "accept": "Accepted the sideshow", "decline": "Declined the sideshow"},
    "blackjack": {"bet": "Placed a bet", "accept": "Took insurance", "decline": "Declined insurance",
                  "hit": "Drew a card", "stand": "Stood", "split": "Split their hand",
                  "double": "Doubled down"},
    "roulette": {"spin": "Spun the wheel"},
    "slots": {"spin": "Spun the reels"},
    # Read as "Dev discarded and declared: 4 ♥"; a false declaration shows on the seat.
    "rummy": {"draw_stock": "Drew from the stock", "draw_discard": "Took the discard",
              "discard": "Discarded", "declare": "Discarded and declared",
              "fold": "Dropped out of the deal"},
    "skyjo": {"draw_stock": "Drew from the deck", "draw_discard": "Took the discard",
              "swap": "Replaced a grid card", "discard": "Discarded the drawn card",
              "reveal": "Turned over a card", "next_round": "Started the next round"},
    "tarot": {"pick": "Chose a Tarot card"},
    "four-in-a-row": {"drop": "Dropped a disc"},
    "reversi": {"place": "Placed a disc"},
    "checkers": {"move": "Moved a checker"},
    "mancala": {"sow": "Sowed seeds"},
    "word-agents": {"clue": "Gave a clue", "guess": "Chose a word", "end_guesses": "Ended guessing"},
    "gem-market": {"buy": "Bought a development", "reserve": "Reserved a market card",
                   "reserve_blind": "Reserved a face-down card", "take": "Took gems",
                   "take_pair": "Took a matching pair of gems", "return": "Returned a gem",
                   "patron": "Welcomed a patron", "pass": "Passed"},
    "flip-7": {"hit": "Flipped a card", "stay": "Stayed and banked", "target_effect": "Gave an action card",
               "next_round": "Dealt the next round"},
    "trio": {"reveal_hand": "Asked for a card", "reveal_table": "Revealed a table card",
             "continue": "Ended the turn"},
    "azul": {"draft_tiles": "Drafted tiles", "place_tiles": "Placed tiles",
             "next_round": "Started the next round"},
    "party": {"respond": "Locked a response", "vote": "Locked a choice", "choose": "Locked a choice",
              "predict": "Locked a prediction", "pick": "Locked a choice",
              "next_prompt": "Started the next prompt"},
    "the-gang": {"claim_chip": "Claimed a ranking chip", "return_chip": "Returned their chip to the center",
                 "reveal_hand": "Revealed their pocket cards", "next_heist": "Started the next heist"},
    "six-nimmt": {"select_number": "Locked a secret number", "take_row": "Took a row of penalty cards",
                  "next_selection": "Started the next selection", "next_round": "Started the next round"},
    "sea-salt-paper": {"take_stock": "Drew from the stock", "keep": "Kept one and discarded the other",
                       "take_discard": "Took the top discard", "pair": "Played a duo",
                       "inspect": "Searched a discard pile", "take_inspected": "Took a card from the searched pile",
                       "steal": "Stole a random card", "stop": "Stopped the round",
                       "last_chance": "Called Last Chance", "reveal_mermaids": "Revealed four mermaids",
                       "end_turn": "Finished the turn", "next_round": "Started the next round"},
    "boop": {"place": "Placed a piece", "graduate": "Graduated kittens", "return_piece": "Returned a piece"},
    # Read as "Dev played: 5 ♣, 5 ♦"; burns and failed flips get their own label below.
    "shithead": {"arrange": "Chose three face-up cards", "play": "Played",
                 "flip": "Flipped a hidden card", "pickup": "Picked up the pile"},
    # Fixed wording only: a typed name, place or date never enters history, and
    # nothing here says who was shown or who drew whom.
    "secret-santa": {"add_name": "Added a name", "rename": "Changed a name",
                     "remove_name": "Removed a name",
                     "set_exclusions": "Changed who someone can't draw",
                     "add_group": "Added a group", "rename_group": "Renamed a group",
                     "remove_group": "Removed a group", "set_group": "Changed who is in a group",
                     "set_title": "Set the title", "set_location": "Set the location",
                     "set_budget": "Set the budget", "set_day": "Set the date",
                     "clear": "Cleared a detail", "draw": "Drew the names",
                     "reveal": "Showed one person their name", "hide": "Hid the name again",
                     "redraw": "Went back to change the list", "finish": "Finished the draw"},
    # The number just called is public. Which numbers are on a ticket is not copied.
    "housie": {"call_number": "Called a number", "mark": "Marked a number",
               "claim": "Claimed a prize"},
    # A bid is said aloud. Dice enter history only as the outcome of a call.
    "liars-dice": {"bid": "Raised the bid", "call_liar": "Called liar",
                   "next_round": "Rolled the next round"},
    # Read as "Dev played 2 as Queens"; faces appear only for the one play that was called.
    "bluff": {"play": "Played cards face down", "skip": "Passed", "call_bluff": "Called bluff",
              "continue": "Moved on from the reveal"},
    # Fixed wording only: a prompt's text never enters durable history.
    "truth-or-dare": {"pick": "Chose a prompt", "done": "Marked it done", "skip": "Passed",
                      "swap": "Swapped the prompt", "assign": "Chose three fates",
                      "next": "Moved to the next turn"},
    # Fixed wording only: an answer never names the option picked, before or after
    # the reveal; the table shows every pick once the answer is revealed.
    "quiz-night": {"answer": "Answered", "reveal": "Revealed the answer",
                   "next": "Moved to the next question"},
    # Bids and the trick cards are public. The card set aside as trump, and every
    # hand, never enter history: the trump is named only once it is revealed.
    "twenty-nine": {"bid": "Bid", "skip": "Passed", "choose_trump": "Chose a trump",
                    "play": "Played", "ask_trump": "Asked for the trump",
                    "declare_pair": "Declared the pair", "next_round": "Dealt the next hand"},
    # Fixed wording only: no statement, slot, lie or vote is ever named, before or
    # after the reveal; the table shows the statements and votes once revealed.
    "two-truths": {"write": "Worked on their statements", "mark_lie": "Worked on their statements",
                   "lock": "Is ready", "vote": "Voted", "reveal": "Revealed the lie",
                   "next": "Moved to the next player"},
}
# Allowlisted words for the labels above; nothing else from an action is copied.
HOUSIE_PRIZES = {"early_five": "Early five", "top_line": "Top line", "middle_line": "Middle line",
                 "bottom_line": "Bottom line", "full_house": "Full house"}
DICE_FACES = {1: "ones", 2: "twos", 3: "threes", 4: "fours", 5: "fives", 6: "sixes"}
BLUFF_RANKS = {"A": "Aces", "2": "Twos", "3": "Threes", "4": "Fours", "5": "Fives", "6": "Sixes",
               "7": "Sevens", "8": "Eights", "9": "Nines", "10": "Tens", "J": "Jacks",
               "Q": "Queens", "K": "Kings"}
PROMPT_KINDS = {"truth": "Chose truth", "dare": "Chose dare", "burning": "Chose burning building"}
TRUMP_SUITS = {"♠": "Spades", "♥": "Hearts", "♦": "Diamonds", "♣": "Clubs"}
# Games with no card faces at all: nothing is ever gathered into a move's cards.
FACELESS_GAMES = {"party", "tarot", "housie", "liars-dice", "truth-or-dare", "quiz-night",
                  "two-truths"}

PRIVATE_CARD_MOVES = {
    ("deal", "settle_debt"), ("tarot", "pick"), ("six-nimmt", "select_number"),
    ("gem-market", "reserve_blind"), ("sea-salt-paper", "steal"), ("twenty-nine", "choose_trump"),
}
TARGET_MOVES = {
    "deal": {"play", "give", "settle_debt"}, "uno": {"play", "choose", "catch_uno"},
    "teen-patti": {"show", "sideshow", "accept", "decline"},
    "trio": {"reveal_hand"}, "flip-7": {"target_effect"}, "sea-salt-paper": {"steal"},
}
BOARD_GAMES = {"four-in-a-row", "reversi", "checkers", "mancala", "boop"}
GEM_RESOURCES = {"pearl", "sapphire", "ruby", "emerald", "onyx", "gold"}


def family(game: str) -> str:
    if game in {"uno", "uno-no-mercy"}:
        return "uno"
    if game in {"deal", "deal-no-mercy"}:
        return "deal"
    return "party" if game in {"hot-seat", "most-likely", "spill-or-chill", "would-you-rather"} else game


def _detail_cards(view: GameView) -> list[CardView]:
    """Only documented universally public detail paths; no recursive traversal."""
    raw: list[Any] = []
    if view.game_id in {"trio", "six-nimmt"}:
        reveals = view.detail.get("revealed")
        if isinstance(reveals, list):
            raw.extend(item.get("card") for item in reveals if isinstance(item, dict))
    if view.game_id == "six-nimmt":
        rows = view.detail.get("rows")
        if isinstance(rows, list):
            raw.extend(card for row in rows if isinstance(row, list) for card in row)
    if view.game_id == "sea-salt-paper":
        tops = view.detail.get("discard_tops")
        if isinstance(tops, list):
            raw.extend(tops)
    if view.game_id == "shithead":
        last_play = view.detail.get("last_play")
        if isinstance(last_play, dict):
            raw.append(last_play.get("card"))
            cards = last_play.get("cards")
            if isinstance(cards, list):
                raw.extend(cards)
    if view.game_id == "twenty-nine":
        # The trick just taken (its last card leaves the table at once) and the
        # trump card once it is shown to everyone.
        last_trick = view.detail.get("last_trick")
        entries = last_trick.get("cards") if isinstance(last_trick, dict) else None
        if isinstance(entries, list):
            raw.extend(entry.get("card") for entry in entries if isinstance(entry, dict))
        raw.append(view.detail.get("trump_card"))
    result = []
    for value in raw:
        try:
            result.append(CardView.model_validate(value))
        except ValidationError:
            continue
    return result


def public_cards(views: Mapping[str, GameView]) -> dict[str, CardView]:
    """Exact common faces, ignoring private hands, arbitrary detail and text."""
    common: dict[str, CardView] | None = None
    for view in views.values():
        cards = [*view.community, *_detail_cards(view)]
        cards.extend(card for card in [view.discard, view.drawn] if card is not None)
        for player in view.players:
            cards.extend(player.bank)
            cards.extend(card for group in player.properties.values() for card in group)
            cards.extend(card for card in player.cards if card is not None)
        found = {card.id: card for card in cards if card.suit not in {"hidden", "empty"}}
        common = found if common is None else {
            key: value for key, value in common.items() if found.get(key) == value
        }
    return common or {}


def _destination(group: str, action: Action, before: GameView, after: GameView) -> str | None:
    if group == "uno" and action.type in {"play", "choose"} and action.color in {"red", "yellow", "green", "blue"}:
        return action.color.title()
    if group == "deal" and action.type in {"property", "rearrange", "play"}:
        key = action.choice if action.type in {"property", "rearrange"} else action.color
        groups = after.detail.get("property_groups")
        reference = next((item for item in groups if isinstance(item, dict)
                          and item.get("color") == key.split(":")[0]), None) if isinstance(groups, list) else None
        if reference and isinstance(reference.get("name"), str):
            pile = key.split(":")
            return str(reference["name"]) + (f" · set {int(pile[1]) + 1}" if len(pile) == 2 and pile[1].isdigit() else "")
    if group == "skyjo" and action.type in {"swap", "reveal"}:
        return f"Row {action.slot // 4 + 1}, column {action.slot % 4 + 1}"
    if group == "azul":
        if action.type == "draft_tiles":
            source = "centre" if action.choice == "center" else f"factory {int(action.choice) + 1}" if action.choice.isdigit() else None
            return f"{action.color.title()} · {source}" if source and action.color in {"blue", "red", "yellow", "black", "white"} else None
        if action.type == "place_tiles":
            return "Floor" if action.choice == "floor" else f"Pattern line {int(action.choice) + 1}" if action.choice in {"0", "1", "2", "3", "4"} else None
    if group == "six-nimmt" and action.type == "take_row" and action.choice in {"0", "1", "2", "3"}:
        return f"Row {int(action.choice) + 1}"
    if group in BOARD_GAMES:
        if group == "boop" and action.type == "graduate":
            cells = action.choice.split(",")
            if len(cells) == 3 and all(cell.isdigit() and int(cell) < 36 for cell in cells):
                return ", ".join(f"{chr(65 + int(cell) % 6)}{int(cell) // 6 + 1}" for cell in cells)
        if group == "mancala" and action.choice.isdigit():
            return f"Pit {int(action.choice) % 7 + 1}"
        if group == "four-in-a-row" and action.choice.isdigit():
            return f"Column {int(action.choice) + 1}"
        if group == "checkers" and ":" in action.choice:
            cells = action.choice.split(":")
            if len(cells) == 2 and all(cell.isdigit() and int(cell) < 64 for cell in cells):
                return " → ".join(f"{chr(65 + int(cell) % 8)}{8 - int(cell) // 8}" for cell in cells)
        if action.choice.isdigit() and int(action.choice) < (36 if group == "boop" else 64):
            columns = 6 if group == "boop" else 8
            return f"{chr(65 + int(action.choice) % columns)}{int(action.choice) // columns + 1}"
    if group == "trio" and action.type == "reveal_hand" and action.choice in {"low", "high"}:
        return "Lowest card" if action.choice == "low" else "Highest card"
    if group == "trio" and action.type == "reveal_table" and action.choice.isdigit():
        return f"Table position {int(action.choice) + 1}"
    if group == "the-gang" and action.type == "claim_chip" and 1 <= action.amount <= 6:
        return f"{action.amount}-star chip"
    return None


def public_move(
    before_views: Mapping[str, GameView], after_views: Mapping[str, GameView],
    actor: str, action: Action, version: int,
) -> PublicMoveView | None:
    if actor not in before_views or actor not in after_views:
        return None
    before, after = before_views[actor], after_views[actor]
    group = family(before.game_id)
    known = action.type in LABELS.get(group, {})
    kind = action.type if known else "move"
    label = LABELS.get(group, {}).get(kind, "Made a move")
    targets = [action.target] if action.type in TARGET_MOVES.get(group, set()) and action.target in before_views else []
    if group == "deal" and kind in {"pay", "no", "accept"}:
        effect = before.detail.get("pending_action")
        if isinstance(effect, dict) and all(view.detail.get("pending_action") == effect for view in before_views.values()):
            other = effect.get("actor") if effect.get("actor") != actor else effect.get("target")
            targets = [other] if isinstance(other, str) and other in before_views else []
    if group == "teen-patti" and kind == "sideshow" and isinstance(after.current_player, str) and after.current_player in after_views:
        targets = [after.current_player]
    if group in {"secret-santa", "two-truths"}:
        # The label alone: no person id, typed text, date or count is copied.
        return PublicMoveView(version=version, actor_id=actor, type=kind, label=label)
    cue = public_action(before, actor, action, version)
    amount = cue["amount"] if cue else None
    if group in {"roulette", "slots"} and kind == "spin":
        # These are solo games. The movement in the confirmed visible balance
        # describes settlement without copying the wager choice or reel stops.
        if set(before_views) == set(after_views) == {actor}:
            prior_balance = next((p.chips for p in before.players if p.id == actor), None)
            balance = next((p.chips for p in after.players if p.id == actor), None)
            if prior_balance is not None and balance is not None:
                net = balance - prior_balance
                chips = "chip" if abs(net) == 1 else "chips"
                if net:
                    label += f" and {'gained' if net > 0 else 'lost'} {abs(net)} {chips}"
                else:
                    label += " and broke even"
        return PublicMoveView(version=version, actor_id=actor, type=kind, label=label, amount=amount)
    if group == "deal":
        source = after if kind == "play" else before
        effect = source.detail.get("pending_action")
        views = after_views if kind == "play" else before_views
        if kind in {"play", "pay", "no", "accept"} and isinstance(effect, dict) and all(v.detail.get("pending_action") == effect for v in views.values()):
            value = effect.get("amount")
            if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
                amount = value
            if kind == "play" and not targets and isinstance(effect.get("target"), str) and effect["target"] in before_views:
                targets = [str(effect["target"])]
    count: int | None = None
    cards: list[CardView] = []
    if known and group not in BOARD_GAMES and group not in FACELESS_GAMES and (group, kind) not in PRIVATE_CARD_MOVES:
        old, new = public_cards(before_views), public_cards(after_views)
        chosen = [action.card, *action.cards]
        if group == "deal" and action.choice in old:
            chosen.append(action.choice)
        if group == "word-agents" and kind == "guess":
            chosen.append(action.choice)
        if group == "deal" and kind == "accept":
            # An accepted steal moves public table cards: their faces never change,
            # so name them from the public transfer list everyone already sees.
            effect = before.detail.get("pending_action")
            if isinstance(effect, dict) and all(v.detail.get("pending_action") == effect for v in before_views.values()):
                transfers = effect.get("transfers")
                for transfer in transfers if isinstance(transfers, list) else []:
                    moved = transfer.get("cards") if isinstance(transfer, dict) else None
                    if isinstance(moved, list):
                        chosen.extend(str(card) for card in moved)
        if kind == "draw_discard" and before.discard is not None:
            chosen.append(before.discard.id)
        if group == "sea-salt-paper" and kind == "take_discard" and action.choice in {"0", "1"}:
            tops = before.detail.get("discard_tops")
            if isinstance(tops, list) and len(tops) > int(action.choice):
                top = tops[int(action.choice)]
                ident = top.get("id") if isinstance(top, dict) else None
                if isinstance(ident, str):
                    chosen.append(ident)
        cards_by_id = {key: (new.get(key) or old[key]) for key in chosen if key in new or key in old}
        # Word Agents' final reveal recolours the whole key; the move is the one word chosen.
        if group not in {"gem-market", "word-agents"}:
            cards_by_id.update({key: card for key, card in new.items() if old.get(key) != card})
        cards = list(cards_by_id.values())
        count = len(cards) or None
        if group == "deal" and kind in {"bank", "pay"}:
            amount = sum(int(card.value[:-1]) for card in cards if card.value.endswith("M") and card.value[:-1].isdigit())
        if group == "deal" and kind == "play" and not action.target:
            played = next((card for card in cards if card.id == action.card), None)
            if played and played.effect in {"birthday", "heist", "crash", "super_sly"} or played and played.effect in {"rent", "rent_double"} and (before.game_id == "deal-no-mercy" or len(played.colors) == 2):
                targets = [p for p in before_views if p != actor]
    if group in {"uno", "rummy", "skyjo", "sea-salt-paper"} and kind in {"draw", "draw_stock", "take_stock"}:
        old_count = next((p.count for p in before.players if p.id == actor), 0)
        new_count = next((p.count for p in after.players if p.id == actor), old_count)
        count = 2 if group == "sea-salt-paper" else max(1, new_count - old_count)
    if group == "tarot" and kind == "pick" or group == "six-nimmt" and kind == "select_number":
        count = 1
    if group == "six-nimmt" and kind == "select_number" and after.phase != "selecting":
        old, new = public_cards(before_views), public_cards(after_views)
        cards = [card for key, card in new.items() if old.get(key) != card]
        count = len(cards)
        label = "Everyone’s numbers were revealed"
    if group == "flip-7" and kind == "target_effect":
        effect_name = before.detail.get("pending_card")
        if effect_name in ("Freeze", "Flip Three", "Second Chance") and all(
            view.detail.get("pending_card") == effect_name for view in before_views.values()
        ):
            label = f"Gave {effect_name}"
    if group == "azul" and kind == "draft_tiles":
        draft = after.detail.get("draft")
        if isinstance(draft, list) and all(view.detail.get("draft") == draft for view in after_views.values()):
            label = f"Drafted {len(draft)} {'tile' if len(draft) == 1 else 'tiles'}"
    if group == "gem-market":
        colors = action.choice.split(",")
        if kind == "take" and colors and all(color in GEM_RESOURCES for color in colors):
            label = "Took " + ", ".join(colors)
        elif kind == "take_pair" and action.choice in GEM_RESOURCES:
            label = f"Took two {action.choice} gems"
        elif kind == "return" and action.choice in GEM_RESOURCES:
            label = f"Returned one {action.choice} gem"
    if group == "the-gang" and kind == "claim_chip":
        label = f"Claimed a {action.amount}-star chip"
    if group == "boop" and kind == "place" and action.color in {"cat", "kitten"}:
        label = f"Placed a {action.color}"
    if group == "shithead":
        last = after.detail.get("last_play")
        if isinstance(last, dict) and all(view.detail.get("last_play") == last for view in after_views.values()):
            if kind == "flip" and last.get("type") == "failed_flip":
                label = "Flipped a card and took the pile"
            elif kind == "play" and last.get("type") == "burn":
                label = "Played cards and burned the pile"
            if kind == "pickup":
                picked = last.get("count")
                count = picked if isinstance(picked, int) and picked >= 0 else count
    if group == "housie":
        number = after.detail.get("last_called")
        if (kind == "call_number" and isinstance(number, int) and not isinstance(number, bool)
                and 1 <= number <= 90
                and all(view.detail.get("last_called") == number for view in after_views.values())):
            label = f"Called {number}"
        elif kind == "claim" and action.choice in HOUSIE_PRIZES:
            label = f"Claimed {HOUSIE_PRIZES[action.choice]}"
    if group == "liars-dice":
        bid, reveal = after.detail.get("bid"), after.detail.get("reveal")
        if kind == "bid" and isinstance(bid, dict) and all(
                view.detail.get("bid") == bid for view in after_views.values()):
            quantity, face = bid.get("quantity"), bid.get("face")
            if (isinstance(quantity, int) and 1 <= quantity <= 30
                    and isinstance(face, int) and face in DICE_FACES):
                label = f"Bid {quantity} × {DICE_FACES[face]}"
        elif kind == "call_liar" and isinstance(reveal, dict) and all(
                view.detail.get("reveal") == reveal for view in after_views.values()):
            # The table has just seen every die; only who was right is recorded.
            label = "Called liar and was wrong" if reveal.get("held") is True else "Called liar and was right"
    if group == "bluff":
        laid, rank, reveal = (after.detail.get(key) for key in ("last_play", "rank", "reveal"))
        if kind == "play" and isinstance(laid, dict) and all(
                view.detail.get("last_play") == laid and view.detail.get("rank") == rank
                for view in after_views.values()):
            size = laid.get("count")
            if laid.get("player") != actor:
                # The match ended: this move let a last play stand and laid nothing.
                label = "Let the last play stand"
            elif (isinstance(size, int) and 1 <= size <= 4
                  and isinstance(rank, str) and rank in BLUFF_RANKS):
                label, count = f"Played {size} as {BLUFF_RANKS[rank]}", size
        elif kind == "call_bluff" and isinstance(reveal, dict) and all(
                view.detail.get("reveal") == reveal for view in after_views.values()):
            label = "Called bluff and was wrong" if reveal.get("truthful") is True else "Called bluff and was right"
    if group == "twenty-nine":
        def agreed(key: str) -> Any:
            value = after.detail.get(key)
            return value if all(v.detail.get(key) == value for v in after_views.values()) else None
        high, symbol, last = agreed("high_bid"), agreed("trump_suit"), agreed("last_trick")
        if kind == "bid" and isinstance(high, dict) and high.get("player") == actor:
            bid = high.get("amount")
            if isinstance(bid, int) and not isinstance(bid, bool) and 16 <= bid <= 28:
                label = f"Bid {bid}"
        elif kind == "skip" and after.detail.get("deal") != before.detail.get("deal"):
            label = "Passed, and the cards were dealt again"
        elif kind == "ask_trump" and isinstance(symbol, str) and symbol in TRUMP_SUITS:
            asked = "Revealed the trump" if before.detail.get("bidder") == actor else "Asked for the trump"
            label = f"{asked}: {TRUMP_SUITS[symbol]}"
        elif kind == "play":
            # Only the card played: a deal that ends here may also turn the trump up.
            cards = [card for card in cards if card.id == action.card]
            count = len(cards) or None
            if isinstance(last, dict) and last != before.detail.get("last_trick"):
                winner = last.get("winner")
                if winner == actor:
                    label = "Played and won the trick"
                elif isinstance(winner, str) and winner in before_views:
                    label, targets = "Played; the trick went to", [winner]
    if group == "truth-or-dare" and kind == "pick" and action.choice in PROMPT_KINDS:
        label = PROMPT_KINDS[action.choice]
    if group == "word-agents" and kind == "clue":
        clue = after.detail.get("clue")
        if isinstance(clue, str) and all(v.detail.get("clue") == clue for v in after_views.values()):
            label = f'Gave clue “{clue}” for {action.amount}'
    return PublicMoveView(
        version=version, actor_id=actor, type=kind, label=label, targets=targets,
        amount=amount, cards=cards[:CARD_LIMIT], destination=_destination(group, action, before, after) if known else None,
        count=count,
    )
