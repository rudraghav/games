# 29 table

`TwentyNineTable` renders family `trick` (the game `twenty-nine`, 29: four players in
two fixed partnerships). The rules, phases, actions and the exact `detail` contract
are in `backend/app/games/twenty_nine/README.md`; `twentyNineDetails` in the API
client (`packages/api-client/src/twenty-nine-details.ts`) validates that detail
strictly (exactly the README's keys, nested objects strict too). The table uses only
`detail`, the viewer's own `hand` and the offered actions; it never computes a legal
move, a trick winner or a score.

## Layout

- **The carpet** (`.felt-table.trick-carpet`, the Persian salon from
  `games/table-themes.ts`): four seat plates on cushions around a middle. You sit at
  the bottom, your partner opposite, and play goes clockwise (bottom, left, top,
  right; `seatPositions`). A watcher (the big screen) sees seat 1 at the bottom.
  Partners sit on the same cushion colour (madder for seats 1 and 3, indigo for 2
  and 4), and every plate says the side in words: "Your team" / "Opponents", or
  "Team 1" / "Team 2" for a watcher. Each plate shows the name (and a bot mark), the
  card count, and badges in words: Dealer, `Bid 17` / Passed during the auction,
  `Bidder · 18`, Asked for trump / Revealed trump.
- **The head of the carpet**: the bid and bidder (the high bid during the auction),
  the target with `Pair: −4` / `Pair: +4` once a pair moved it, and the trump:
  "Not chosen yet", "Being chosen", "Hidden" (the bidder also reads "You chose
  Hearts"), then the suit in words with its symbol and the turned-up card. Beside it
  a small table: each side's card points this deal and game points in the match
  (`Match (±6)`, or `±3` with `short_match`).
- **The middle**: bidding shows the bids so far and who bids first (and "Everyone
  passed last time, so the cards were dealt again" after an all-pass redeal); the
  trump phase says who won the bidding; play shows the trick as four slots by seat
  (a dashed slot for a card not yet played), `Led` on the leader's slot and
  `Trick 3 of 8`. Between tricks the last trick stays in the slots with `Won` on the
  winner's card and "Ada won trick 2 · 4 points to your team" until someone leads
  again; the winner's card lifts once (520ms, transform only; none under reduced
  motion, where the words and the ring stay). After a reveal: "Ben asked for the
  trump in trick 3." The deal summary (`scored`) says who made or missed the bid,
  the bid, target and points taken ("3 short", "2 over", "exactly"), the game-point
  change and the trump card; an annulled deal says "The deal does not count" and
  why; the final table says which side won the match and the final game points.
- **Hidden trump**: while it lies face down, the bidder's seat shows a face-down
  card named "The trump card, face down". Only the bidder's own view has
  `concealed_trump`; they see it face up beside their hand, ringed and captioned
  "Your trump (hidden)".

- **Phones (table 640px wide or less)**: the head is two short lines (bid, target and
  trump; then "Us 3 · 0  Them 7 · 0  deal · match ±3", with the full table headers and
  side names kept as the accessible names), seat plates are two lines on thin cushions,
  and during play the three other seats stack beside the trick, so the whole trick sits
  above the pinned hand at 320×640 and 390×844 without scrolling. At 380px or less the
  hand uses 44px cards, the slots 36×50 and the point legend is left to the rules.

## Your hand and decisions (`TwentyNineWorkspace`)

The hand is sorted ♠ ♥ ♦ ♣, then J 9 A 10 K Q 8 7 (`sortHand`), one row on wide
tables and wrapping rows of 56px cards with 8px gaps on phones, so every card is a
44px+ target. The heading carries the point legend "Points: J 3 · 9 2 · A 1 · 10 1".
The workspace is `data-viewer-pin="group"`, the hand `data-viewer-pin="hand"` and the
dock a `DecisionDock`, so the room pins them under the 55% rule.

- **Bidding**: a stepper (Lower / Raise the bid, 44px) inside the offered `minimum`
  to `maximum` only (`bidRange`, `clampBid`), the filled `Bid 17` and a secondary
  Pass. The dock adds "Your four cards hold 5 of the 28 points." and, at 28, that it
  ends the bidding at once.
- **Choose trump** (bidder): tap a card (it lifts), then confirm with the offered
  label, `Make Hearts trump with 9 ♥` (filled), or Choose another. Without a choice
  the dock says "Tap a card in your hand to set it aside as trump."
- **Play**: one tap plays a legal card (each card has exactly one offered `play`
  option, so a tap is never ambiguous). Cards that cannot be played are muted (the
  shared `data-playable="false"`, never faded) and the line under the hand says why
  once ("Follow clubs. Dimmed cards can’t be played now.", or "You asked for the
  trump: play hearts"); tapping one names it ("A ♠: Follow clubs.") and sends
  nothing. Ask for the trump / Reveal the trump (secondary) comes with one line on
  what it does; Declare the pair (filled) says whether the target goes down or up.
- **Deal summary**: the next dealer has the filled `Deal the next hand`.
- **Finished**: the room's results and rematch lobby; the carpet keeps the final
  summary.

The bid amount and trump choice are a draft (`useTableDraft`) scoped to room, match,
version and seat. Pure helpers live in `twenty-nine-view.ts` and are unit tested in
`apps/web/src/tests/twenty-nine.test.tsx`.

## Secrecy

Nothing but `detail` and the viewer's own hand is drawn. Other seats are counts;
the face-down trump is a back; `deck` never reaches the client (the parser would
reject it). The big screen (`screen-layout.ts` lists `trick` as a read-only table)
draws the carpet with no workspace and no concealed trump.

## Checks

- Unit: `apps/web/src/tests/twenty-nine.test.tsx`.
- Browser: `tests/browser/twenty-nine.spec.ts` (one person with three bots through a
  short match on both projects; two friends with two bots through a deal with
  secrecy checks between them). `TWENTY_NINE_SHOTS=<dir>` keeps the craft-check
  screenshots.
- Tutorial driver: `tests/browser/twenty-nine-tutorial-player.ts`.
- Styles: `packages/ui/src/styles/twenty-nine.css`, root class `.trick-game`.
- Story: `apps/web/src/stories/TwentyNine.stories.tsx`.
