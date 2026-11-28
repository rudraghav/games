# 29

The Indian partnership trick-taking game (`id="twenty-nine"`,
`family="trick"`, exactly 4 players, competitive). An original implementation
of a traditional, public-domain game with a 32-card pack: our own wording, no
third-party art. `trick` is a new family: no existing family deals tricks, and
the web table for it comes later from this README.

This README is the contract for the web table.

## Manifest

| Field | Value |
| --- | --- |
| name, subtitle | `29`, `Bid for the points, hide a trump, win tricks with your partner` |
| minutes, icon, color | `30–60`, `spade`, `plum` |
| seats | exactly 4 (`min_players = max_players = 4`) |
| score | `score_label="Game points"`, `score_order="high"` (each player shows their side's game points) |
| rules_version | `house-1` |
| settings | `short_match`, label "Short match: first to 3", default **off** |

`manifest.rules` holds eight plain sentences for the rules sheet.

## Sources and house rules

Checked against [Pagat's Twenty-Nine](https://www.pagat.com/jass/29.html),
[Wikipedia's Twenty-eight article](https://en.wikipedia.org/wiki/Twenty-eight_(card_game))
(which covers 29), [World of Card Games](https://worldofcardgames.com/how-to-play-twenty-nine)
and [Z Level Labs' 29 rules](https://zlevellabs.com/29-card-game-rules/). Where
they differ, this table plays:

| Question | Our rule | Why |
| --- | --- | --- |
| Direction, dealer | Clockwise in seat order. Seat 4 deals first, so seat 1 bids and leads first; the deal passes one seat clockwise every deal, including a redeal. | The common direction outside Bangladesh. |
| Card points | J 3, 9 2, A 1, 10 1, others 0: **28** a deal. No point for the last trick. | Pagat's main rule; the last-trick point (making 29) is a regional addition. Later option. |
| Bids | 16 to 28. Each bid higher than the last. A pass is final. Partners may outbid each other. A bid of 28 ends the auction at once. | 16 is the common Indian minimum (Z Level Labs, Pagat's variant); 15 and 17 are also played. |
| All four pass | No score; the next dealer deals again. | Owner's baseline. Pagat instead forces the dealer to bid; we chose the redeal so nobody plays an unwanted contract. |
| Choosing trump | The highest bidder, holding four cards, sets **one of them** face down. Its suit is trump. It is out of their hand, cannot be played, and is seen only by the bidder. | Wikipedia, Z Level Labs. (Pagat uses a spare indicator card; with a 32-card pack we use the bidder's own card.) |
| The set-aside card | Returns to the bidder's hand, face up for everyone, the moment the trump is revealed. It is then an ordinary card of the bidder's hand. | Wikipedia ("turns it up and adds it to their hand"), Z Level Labs. |
| Who may ask | Before the reveal, any player who cannot follow the suit led, on their own turn. Asking is voluntary; the bidder "reveals" in the same way. | Wikipedia; Pagat's voluntary-asking variation. |
| After asking | The asker must play a trump if they have one (the bidder must follow suit with the returned card if it is of the suit led). With no trump they play anything. Players who did not ask are never forced to trump. | Wikipedia, Z Level Labs, Pagat's voluntary variation. |
| Trumps before the reveal | Have no trump power: a trick that ends before the reveal goes to the highest card of the suit led. | All sources. |
| The reveal trick | Trump counts in the **whole** trick in which it is revealed, including any trump played to it before the ask. | Pagat: "Trumps apply from the trick in which they are declared onward." One rule per trick, judged once when it ends. |
| Leading trump before the reveal | Allowed; it is just a suit until revealed. | Simplicity. Wikipedia mentions a restriction on the bidder; not adopted. |
| Never revealed | If seven tricks pass with no reveal, the deal does not count (no score) and the next dealer deals. The set-aside card is shown. | Pagat and Wikipedia both annul such a deal. Seven, because the bidder's hand is empty for the eighth trick. |
| The pair | King and Queen of trumps held in one hand. Declared on the holder's turn, once the trump is revealed and once the holder's side has won a trick that ended at or after the reveal trick, while still holding both. Once per deal. | Pagat and World of Card Games: after the trump is shown and the holder's side has won a trick. |
| Pair effect | Bidders' side holds it: their target falls by 4, never below 16. The other side holds it: the target rises by 4, never above 28. | Pagat, Z Level Labs. Pagat's bounds are 15 to 28; ours follow our 16 minimum. |
| Scoring | Bidders reaching the target gain **1** game point; otherwise they lose **1**. The other side's score never changes. | All sources. |
| Match | A side at **+6** wins; a side at **−6** loses (the other side wins). With `short_match`, ±3. | Pagat, Wikipedia (the red and black sixes). |
| Not included (later options) | Double/redouble/set, the last-trick point, single hand, seventh-card trump, No Trumps and reversed-rank indicators, the "less than half" penalty, Bangladesh ditto bidding. | Double/redouble is a common optional rule but several conflicting stake schemes exist (Pagat, World of Card Games, Z Level Labs); kept out to keep the first table simple. |

Within each suit, high to low: **J, 9, A, 10, K, Q, 8, 7**.

## Phases

| Phase | Meaning | Who acts (`current_player`) |
| --- | --- | --- |
| `bidding` | Everyone holds four cards. | The next bidder: `bid` or `skip`. |
| `trump` | The auction is won. | The bidder: `choose_trump`. |
| `playing` | Everyone holds eight cards (the bidder seven plus the face-down card until the reveal). | The player to play: `play`, sometimes `ask_trump` or `declare_pair`. |
| `scored` | A deal ended (scored, or annulled). The last trick, tricks and `last_deal` stay in `detail`. | The next dealer: `next_round`. |
| `finished` | A side reached the match target. | Nobody. `winners` holds both players of the winning side. |

An all-pass auction redeals at once: the phase stays `bidding`, `detail.deal`
goes up by one, the dealer moves on and `detail.last_deal.result` is
`"all_passed"`.

## Actions

| Type | Fields | Input | Label | When |
| --- | --- | --- | --- | --- |
| `bid` | `amount` | `input="amount"`, `minimum` = 16 or the high bid + 1, `maximum` = 28, `step` = 1 | `Bid` | `bidding`, while a higher bid is possible. |
| `skip` | none | none | `Pass` | `bidding`. Final for this deal. |
| `choose_trump` | `card` = one of the bidder's four card ids | none | `Make Hearts trump with 9 ♥` | `trump`, one option per card. |
| `play` | `card` | none | `Play J ♥` | `playing`, one option per legal card (see below). |
| `ask_trump` | none | none | `Ask for the trump` (`Reveal the trump` for the bidder) | `playing`, before the reveal, when a card has been led and the player holds none of its suit. |
| `declare_pair` | none | none | `Declare the pair` | `playing`, on the holder's turn, under the pair rule above. It does not use the turn: the same player then plays. |
| `next_round` | none | none | `Deal the next hand` | `scored`, the next dealer only. |

Legal `play` cards: anything when leading; otherwise the cards of the suit led
if any; with none, any card. Straight after `ask_trump` (`detail.must_trump`
is the viewer): the suit led if the returned card gives one, else trumps if
any, else anything. Send an offered option's action unchanged (with your
`amount` for a bid). Anything else is refused with a rule message and leaves the
saved state unchanged.

`skip` is the pass because `pass` is a steady bot action ("the only move a
player without a real one is offered"); here passing is a real choice, as in
Bluff.

## What a player sees

Card ids are the shared deck spelling (`JH:0`, `TS:0` for the 10 of spades);
`CardView.value` is `J`, `9`, `A`, `10`, `K`, `Q`, `8` or `7`, `suit` the symbol.

- `players[]`: `id`, `count` (cards in hand; the bidder's face-down card is not
  counted) and `score` (that player's side's game points).
- `hand`: the viewer's own cards, sorted ♠ ♥ ♦ ♣, high to low. A watcher's is empty.
- `community`: the current trick's cards in play order (also in `detail.trick`
  with who played them). It empties as soon as the fourth card is played; that
  trick is then `detail.last_trick`.

`detail` holds exactly these keys, in every phase:

| Key | Shape | Notes |
| --- | --- | --- |
| `deal` | `int`, from 1 | Counts redeals too. |
| `dealer` | player id | |
| `teams` | `[[seat1, seat3], [seat2, seat4]]` | Team index 0 and 1 below. |
| `game_points` | `[int, int]` | The match score by team. |
| `match_target` | `6` or `3` | |
| `settings` | `{short_match: bool}` | |
| `bids` | list of `{player, amount}` | This deal's auction in order; `amount` is `null` for a pass. |
| `high_bid` | `{player, amount}` or `null` | |
| `passed` | player ids | |
| `bidder`, `bid` | player id / `int`, or `null` | Set when the auction ends. |
| `target` | `int` or `null` | The bid after any pair change: what the bidders need. |
| `trump_set_aside` | `bool` | A face-down trump card is lying out (from `choose_trump` until the reveal). |
| `trump_revealed` | `bool` | |
| `trump_suit` | `"♠"`, `"♥"`, `"♦"`, `"♣"` or `null` | Public once revealed, and at the end of a deal (`scored`/`finished`). |
| `trump_card` | card or `null` | The set-aside card, under the same rule. After the reveal it is in the bidder's hand until played. |
| `concealed_trump` | card or `null` | **The bidder's own view only**, from `choose_trump` until the reveal. `null` for everyone else, always. |
| `revealed_by` | player id or `null` | Who asked. |
| `revealed_in_trick` | `int` or `null` | 1–8. |
| `must_trump` | player id or `null` | The player who has just asked and now plays under the asking rule. |
| `leader` | player id or `null` | Who led the current trick (`playing` only). |
| `trick` | list of `{player, card}` | The current trick. |
| `tricks` | list of `{number, leader, cards: [{player, card}], winner, points}` | Every finished trick of this deal, oldest first. All 32 cards end up here; this is the public record bots and people count from. |
| `last_trick` | the last entry of `tricks`, or `null` | |
| `points` | `[int, int]` | Card points each team has taken this deal. |
| `pair` | `{player, team, change}` or `null` | `change` is the target change actually applied (−4 to 0 or 0 to +4 after the bounds). |
| `last_deal` | `null`, or `{deal, result, bidder, bid, target, points, team, change}` | `result` is `made`, `failed`, `annulled` or `all_passed`. `team` is the bidding team (`null` on all pass), `change` the game-point change. Kept until the next deal ends. |

**At the reveal** `trump_revealed` turns true; `trump_suit`, `trump_card`,
`revealed_by`, `revealed_in_trick` and `must_trump` are set; `trump_set_aside`
and the bidder's `concealed_trump` clear; the bidder's `hand` and `count` gain
the card. Nothing else changes for anyone.

`message` speaks to the table about what happens next (for example
`The bid is 18. Bid higher or pass.`, `Trump is Hearts. Play a trump if you
have one.`, `The bidders fell short and lose a game point.`).

## Secrecy

- A view holds the viewer's own hand and no other hand. The deck order and the
  four undealt cards per player during the auction are never projected.
- The concealed trump is in the bidder's view only. Nobody else, the big screen
  (`SCREEN_VIEWER`, a viewer with no seat), public history or a bot context
  ever sees it before the reveal. A bidder bot reads its own trump from its own
  view, as a person would.
- An annulled deal shows the set-aside card at the end; the cards still in
  hands are never shown.
- Public history (`app/rooms/public_history.py`): `Bid 18`, `Passed` (`Passed,
  and the cards were dealt again` when it ended an all-pass auction), `Chose a
  trump` (never the card), `Played` with the one card, `Played and won the
  trick` or `Played; the trick went to` → winner, `Asked for the trump: Hearts`
  or `Revealed the trump: Hearts` with the turned-up card, `Declared the pair`,
  `Dealt the next hand`.

## Bots and pacing

Rule-based, from the bot's own view only (`app/bots/tricks.py`; see
`app/bots/README.md`): bids from its four cards' points and its best suit, hides
that suit's lowest card as trump, follows suit cheaply, feeds points to a
partner who is sure to win, never overtakes a partner it need not, asks for the
trump when a valuable trick is going to the other side, draws trumps when its
side bid, and always declares the pair. Levels: easy and medium sometimes play a
random legal card. A bot bid or card waits 1.75 × the base delay (1.4 s), a bot
lead after a finished trick 3 × (2.4 s) so people see who took it, and the
`next_round` deal summary the standard 8 s.

## States worth a tutorial step

1. The auction: bid, pass, a partner overbidding a partner, all pass.
2. The bidder choosing a trump card (only they see it afterwards).
3. Following suit; a void player choosing to ask.
4. The reveal: the card returns to the bidder, the asker must trump.
5. A trick taken before the reveal by a lower card of the suit led over a trump.
6. The pair lowering (or raising) the target.
7. The deal summary: made or failed, and the match score.

## Tests

`tests/test_twenty_nine.py`: the 32-card pack, rank order and 28 points; the
first deal; bidding (minimum, maximum, raises, partners, passes are final, 28
ends it, all-pass redeal by the next dealer); the trump choice and who sees it;
follow-suit enforcement; asking and the obligation to trump; trick winners before,
during and after the reveal; the pair both ways and its bounds; scoring, match
end at ±6 and ±3, annulment; seed determinism; strict `detail` keys; refused
moves; a leak search of every viewer, the big screen, bot inputs and public
history at every step of random and bot matches; bot choices and pacing.
`tests/test_parlour_rooms.py` plays one person against three bots to the end over
HTTP. `test_playthroughs.py`, `test_screen.py`, `test_screen_rooms.py`,
`test_bot_policies.py` and `test_bot_levels.py` cover it through the registry.
