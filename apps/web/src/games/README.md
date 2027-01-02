# Table modules

The registry binds generated game metadata to family compositions. All tables
consume the viewer projection in `TableProps`; they never compute legal moves,
deck order, winners or scores. `ActionPanel` renders one button per
server-owned choice. Shared visual vocabulary lives in `@games/ui`.

- `shared/CardTable`: shedding piles, seat strip and selected-card actions.
- `deal`: banks/collections, public asset selection and private hand.
- `casino`: table seats, community cards/pot and betting controls.
- `rummy`: sortable local hand groups and explicit discard/declaration choices.
- `skyjo`: 3×4 grids, hidden/revealed/removed slots and draw/swap decisions.
- `tarot`: private three-card selection and persisted AI reading status.
- `board`: public-board composition shared by Four in a Row, Reversi and Checkers; Kalah/Mancala composes shared numeric pits/stores.
- `words`: private spymaster key, one-word clues and confirmed team guesses.
- `gems`: resource selection, development/patron cards, private reservations and prestige.
- `secret-santa` (family `organiser`): one organiser's page for names, exclusions, the draw and a private link per person. It has no seats, hand or turn banner; see its README.
- `housie` (family `housie`): the viewer's ticket, the last called number, a 1–90 board, the caller's call and prize chips that anyone can claim at any time.
- `liars-dice` (family `dice`): the viewer's dice as original SVG art, everyone's dice left, the bid headline and history, a face-then-quantity bid builder and a reveal that says the outcome.
- `bluff` (family `bluff`): the shared standard hand with 1–4 card selection, a starter's declared rank, the face-down pile and a reveal of only the called play.
- `quiz-night` (family `quiz`): one question for everyone, four lettered whole-row answers, "✓ Answered" seat ticks without picks, Reveal now, a reveal in words and a scoreboard for up to 20 seats; see its README.
- `party` also draws Would you rather (`party/WouldYouRather.tsx`): a side, then a guess of the majority, locked together, and a named split at the reveal; see `party/README.md`.
- `two-truths` (family `party`, routed by game id): three typed statements and a lie marked in a form that saves field by field, then one spotlight round per player with tap-to-vote, Reveal now and a reveal in words; see its README.
- `twenty-nine` (family `trick`): 29 on the salon carpet: four cushion seats (you at the bottom, your partner opposite, sides named in words), the bid, target, trump and scores on the carpet's head, the trick as four slots by seat, a bid stepper, a confirmed trump choice, one-tap legal play with dimmed cards saying why, and a deal summary; see its README.
- `truth-or-dare` (family `truth-dare`): a shared prompt card, Done / Pass / Swap, and three-fate burning-building rounds; fate labels come from `detail.fates`. The 18+ edition is gated in `features/room` (see its README).

Adding a game touches server, contracts, web, browser tests and docs in a fixed
order; follow [the add-a-game checklist](../../../../docs/process/add-a-game.md).

Last Local, Cinder Cross and Tanker Yard run wholly in the browser and have no table here. They are listed
in `browser-games.ts`, opened by `BrowserGame.tsx` and share [arcade-kit](arcade-kit/README.md).

Typed detail parsers in the API client validate new-family metadata. The renderer
registry fails on an unknown family. PlayerStrip accepts a caption variant for
discs, team roles and prestige; existing compositions retain their defaults.

Hand arrangement and selection are transient component state. Authorized
snapshots, membership, chat and match versions belong to TanStack Query. No
hidden hand information is persisted in browser storage. Room changes invalidate
and refetch snapshots; private Broadcast payloads carry revision information only.

Tarot character references render only verified `character` or `illustration`
artwork from the generated public catalogue. Matching checks the character name
and source; actor and cosplay entries never become a fallback. Images use the
same centered 4:5 frame, intrinsic dimensions and direct local WebP delivery.
Character/source text stays beside the image without performer captions.
The shared credits disclosure deduplicates by character, preserves real source
and rights notes, and links a license only when one is actually supplied. Older
unknown references remain readable text; no saved reading is rewritten.

Synthetic minimum/maximum seat and hand scenarios are generated with
`scripts/export_fixtures.py` and exposed in Storybook and local-only `/design`.
The design gallery returns 404 in production. Browser workflow checks live in
`tests/browser`, and release acceptance is tracked in the root verification guide.


## Last Local solo practice

The [Last Local shooter](../../../../docs/LAST_LOCAL.md) loads on demand from
the All and Solo shelves at `/games/last-local`. Its local simulation and renderer stay outside the
table registry. The [playbook](last-local/PLAYBOOK.md) covers controls,
the forge, World Tour and all 28 arenas. Keep practice runs out of official results.
An online edition needs server-owned combat and a separate registration
through the add-a-game checklist.

## Table themes (29 November 2026)

`table-themes.ts` is the one list of opt-in table looks by game id. Today it has
the **Persian salon** for `twenty-nine` (its own table seats four on cushions around
the carpet; see `twenty-nine/README.md`), `teen-patti`, `rummy` and `bluff`; every other table keeps the felt. To add a game, add its id to
`salonTableGames`; tables need no change.

- The room puts `data-table-theme="salon"` on `.room-table-frame` (and the big
  screen on `.screen-table`); `packages/ui/src/styles/salon-table.css` draws it.
- **Carpet**: `.felt-table`, `.casino-felt` and `.bluff-felt` take the carpet's
  border as a nine-slice border image (corners never stretch, edges repeat) and
  the seamless field tile in the centre, at any width or height. Text on it is
  the felt's own light print, over 7:1 on the madder field.
- **Cushions**: every `.player-strip-seat` and casino seat plate sits on a floor
  cushion (madder red, indigo, saffron, turquoise by seat order), drawn as a
  border image around the plate, so the plate and its text are unchanged.
- **Diwans and props**: `shared/TableDecor` (empty, `aria-hidden`, hidden by
  default) sits in `PlayerStrip` and the casino ring. On a wide strip (container
  1000px+, four or more seats) the seats rest on a diwan, with a lamp and the tea
  tray at the row's ends from 1040px; on the wide ring (1000px+) a lamp, the tea
  tray and the side table with dates sit at three corners, clear of every seat
  position (no side table with three players), and five or more seats get diwans
  along the top and bottom. Nothing decorative shows on phones or narrow tables.
- **Card back**: `tableCardBack(gameId, worn)` gives the room's `data-card-back`:
  the earned back the viewer wears, else `salon-persian` at a salon table, else
  none (the standard back). Every face-down card wears the same back, so the theme
  says nothing about hidden cards. The back is the second pack's standard back.
- **Card faces**: the room wraps the table in `StandardDeckProvider` (from
  `@games/ui`) with `tableDeck(gameId)`; on salon tables every standard-family
  `PlayingCard` draws the salon face from `salon-deck.ts`, the one card → file
  mapping. Only the picture changes: the accessible name and the large index
  stay, and because the salon corners print small, the large index shows on
  every salon card up to 100px wide (60px elsewhere). Other games keep the vector
  deck.
- **Chips** (Teen Patti): the pot and each seat's bet show the salon's printed
  chip that fits the amount (`chipFace` in `shared/chips.ts`, carried as
  `data-chip`); the amount stays the text beside it.
- **Dealer marker**: `.casino-dealer-button` or any `[data-dealer-marker]` on a
  salon table shows the brass star token and keeps its accessible name. None of
  the three salon tables draws a dealer today.
- Checks: `tests/table-themes.test.tsx` and `tests/browser/salon-tables.spec.ts`.

## Compact table compositions

The shared card-game layout puts piles beside the hand on wide canvases and in
one compact column on phones. Action panels stay in document flow. Casino games
render the public table before a single private decision dock; the same
cards are not duplicated at the viewer's seat. Crowded tables use spaced ring
positions, then switch to a seat grid based on the available canvas width,
including when chat is open. Blackjack's projected detail is validated by the
API client and keeps each split hand, its bet and active state separate. Empty
pre-deal seats never invent card backs; the dealer's unrevealed card stays hidden.

On compact casino canvases the order is felt, own cards/decisions, then opponent
seats. The full-size ring keeps the dock immediately below the table. Uno marks
the viewer’s legal cards. A tap plays an ordinary card or stacks a legal draw card.
Wild cards open their colour choices, and a swap offers targets. Inspect lets the player
read a card, including who its effect reaches, without playing it. Tapping an unavailable card explains its restrictions.
Yellow-card ranks, corners and captions use measured contrasting ink.

Both Uno tables offer a named play beside Draw when there is exactly one complete card play. Wild colour and swap-target choices stay explicit.

Both Uno tables read the room's "Stack draw cards" rule from the projection
(`detail.stacking`, `detail.stack_floor`; `stackingRule` falls back to the saved
room settings, including the retired `stack_draw_two`, for older projections). A
pending draw says "draw 6 or stack" and offers "Stack <card>" first only when the
room stacks; otherwise the dock is the single "Draw N" with "then your turn
passes". A card just drawn that fits is outlined, leads the hand and is the first
dock button ("Play Red 9", then Pass in classic). A seat caught without UNO
carries a "Misses next turn" chip (`detail.missing_turn`) plus a felt line, and the
event line says "X was caught without UNO and misses this turn." when the turn
passes over them. `cardConsequence` names who will really play next.

Uno and Uno No Mercy retain the selected card while a move is saving or fails.
The tab's room/match/version-scoped draft also survives refresh, so a failed
same-version move can be retried deliberately. A saved version expires the
selection; Clear selection and choosing another card remain explicit local choices.

`shared/TablePile` places an authorized draw action on its corresponding pile for
Rummy and Skyjo. It is one labeled keyboard/touch control, disabled while saving
or paused. Rummy's local group buttons preserve card identity across sorting;
declarations are still validated by the engine. Skyjo rotates public seat order
to put the viewer's grid first, and names each legal slot by action, row and
column. Shithead groups the viewer's own zones; selection expires with the match
version while sorting persists until a new match. These changes never inspect a
hidden card or infer a legal move. Per-game checks and complete paired card-face
sheets are recorded in `docs/evidence/card-workspaces-2026-11-02`.

Gem Market shares typed development cards, resource tokens and complete district
illustration cells. Tier and color select the art; readable names, points and
costs remain real UI. The wallet pairs each color's token count with its permanent
discount. Tier 1 leads; phones show all four developments in a selected tier using
three explicit tier controls, while desktop keeps all twelve developments visible.
Reserved cards and current resources precede the market;
blind reservations, patrons and opponent collections expand on demand. A required
patron choice opens its collection. Azul shares six patterned ceramic pieces,
keeps the viewer's board open and opponent boards expandable. Its center and
first-player marker remain outside the horizontal phone factory rail; previous/
next controls provide a click and keyboard alternative to swiping. Reduced motion
uses immediate scrolling. The supply and own board retain their positions when a
draft becomes a placement; a reserved preview shows the chosen tiles.

Flip 7 places the viewer's live cards/risk directly before hit/stay decisions;
opponent summaries retain scores and status with native keyboard disclosures for
their public cards. Trio numbers stable table positions and distinguishes the
private sorted hand from public reveals and lowest/highest requests. Party games
show one active A/B choice set and a full-row confirmation; closed rounds retain
their option reference. The Gang groups private cards and ranks estimates from
weakest to strongest. 6 nimmt! shows exact penalties and five visible slots per
ascending row before the private number selection; missing slots never fabricate
cards. These compositions continue to send only server-enumerated actions.

Seat variants and player-name helpers identify bots explicitly. Renderers still
consume only personalized projections and server-owned legal actions. Pure visual
art wrappers never infer rules, hidden cards or scores. Storybook's Board pieces
story exercises all 16 district cells, all six ceramic cells and development-card
states. Browser density tests sweep every minimum/maximum projection for page
width, painted card text, enabled 44px controls and reachable decision workspaces;
separate tests cover crowded casino collisions and keyboard card grouping.


Original TokenArt variants decorate public board discs and casino wagers; Mancala
composes the same marble art with independent exact seed counts. AtlasArt clips
each selected cell explicitly before meet framing so neighboring source cells
cannot appear in letterbox space. Classic boards preserve all 44px squares at a
390px viewport; smaller canvases retain an internal board scroller. Skyjo keeps
the own grid first and shows opponents as compact public miniature grids with
explicit inspection controls. See the
26-game matrix and retained inspected images in the table-refresh evidence.


Card inventory stories use the generated 488-face source
(`scripts/export_card_faces.py`): both Uno and both Deal editions with every wild
orientation, Flip 7, Skyjo, Trio, 6 nimmt! and the standard deck with both printed
jokers, each drawn at the sizes its game uses (Storybook loads the app's DM Sans).
PlayingCard owns the printed faces; tables only size the frame and every face scales
its print with container units (`packages/ui/src/styles/card-faces.css`):

- Flip 7 has its own `flip` face (also chosen for ✦ cards a table passes as
  `shedding`): numbers carry no colour word, +N reads "points", ×2 "double", and
  Freeze, Flip Three and Second Chance have distinct pictograms and names.
- Uno prints an R/Y/G/B colour letter beside every corner index, so colours never
  rely on hue; captions drop when the available inner width is 50px or less (discards, activity).
  A wild is an ink card whose white well is ringed by all four colours, so its print
  sits on one dark background instead of a gradient.
- Skyjo (five value bands), Trio (one colour per number, gold 7) and 6 nimmt!
  (penalty colours) take their palettes from card data, with AA-contrast numerals.
- Standard faces draw compact WebP derivatives of the pinned SVG masters
  (`scripts/prepare_card_art.mjs playing-cards`) and print a large index, with an
  index-first face for number cards, below 60px. Printed jokers use joker art.
- Deal Rent cards carry an action band with colour dots; a wild's active half is
  solid and the inactive half hatched; the any-colour wild says "No cash value".
- An emptied pile (a taken discard, a drained stock) is an empty slot, never a back.
  A pile with cards is drawn as a stack whose edges thicken with its count.
- Every colour is a set, as on the Deal faces: the fill, the print on the fill, the
  same hue as print on the white well, and a keyline where the fill meets the white
  frame (`--card-color`, `--card-on`, `--card-deep`, `--card-edge`). Small print is
  5.2:1 or more and the keyline 4:1 or more, measured on the inventory; fills only
  shade darker towards the foot and yellows shade to amber, never to olive.
- A legal card lifts inside a ring (ink on Uno, sage on white-framed decks); the rest
  are muted but stay opaque and at full print contrast. No table fades or veils a card.
- Motion lives in `card-motion.css`: a card arrives in a hand or row, a played card
  settles on its pile, and a card the table has just been sent turns over from its
  back (Skyjo reveal, Trio reveal, casino reveals). It is transform and opacity only,
  320ms at most, never delays input, and is off under reduced motion.
- `data-tip` explains faces whose meaning is a symbol: Flip 7 actions and modifiers
  (cards and opponent chips), Uno action cards with this room's rule wording, 6 nimmt!
  penalty marks and compact Sea Salt & Paper cards. Face-down cards never carry one.

PlayingCard also owns the shared 24-effect symbols, all 28 named US properties with
rent schedules and accessible orientation labels. Renderers forward validated
metadata instead of inferring actions from subtitles. Presentation coverage is
separate from engine rules.

## Shithead

`shithead/ShitheadTable` composes the shared standard PlayingCard/Hand/Seat system.
Setup exposes only the viewer's six candidates; selecting exactly three locks
public table cards. The same-rank hand selector sends an actual enumerated legal
option, and face-up pickup requires selecting its added card. Hidden slots are
anonymous backs with occupied/cleared state; only legal own flips are buttons.
No hidden rank or identity exists in the renderer. Rank/suit sorting preserves
card IDs; pending, missing-presence and out-of-turn views disable moves.

The API-client `shitheadDetails` parser owns stages/counts/slot booleans, pile
comparison, optional rule flags, public last play, finish order and loser. The
engine—not presentation—decides when a blind play fails and who loses. Its
unscored outcome has all escaped player IDs as winners, never the last player.
Stories cover setup, five seats, pending and disconnected. Focused real-browser
checks select setup cards, commit a hand play, reload the saved state and verify
stale-version rejection/room closure; full solo acceptance uses the actual bot
client driver through the shared harness.

## Casino transitions

`casino-transitions` compares only authorized projections. It animates contiguous
versions of the same unpaused match, reads allowlisted public receipt amounts,
and preserves hidden backs as anonymous slots. Refresh, jumps, rematches and the
first foreground/reconnect snapshot establish a baseline. `useCasinoMotion`
expires transient cues; the latest committed public action stays readable.

`CasinoMotion` composes the shared PlayingCard and TokenArt with short card/layout
changes and actual DOM-measured chip paths. Amounts/actions update immediately;
motion never locks controls or drives turns. The existing `useMediaQuery` applies
Reduce Motion changes during play. Split blackjack reuses known card identities,
keeps separate bets/active hands, and scrolls only its own hand rail on a hand shift.
The single `casino-layout` width container owns the ring/grid fallback.

`scripts/export_casino_motion.py` exports complete legal authorized-view sequences
for Hold'em, Teen Patti and split blackjack. Its `--check` verifies 49 deterministic
snapshots. Storybook Casino motion provides next-move, jump, refresh and pause
controls. Focused verification/evidence is in
`docs/evidence/casino-motion-2026-11-01`; it supplements real-room release tests.

Enabling Reduce Motion cancels its current event, so restoring the preference
cannot replay an earlier payment or reveal. The opt-in mounted regression in
`tests/browser/casino-motion.spec.ts` uses `GAMES_STORYBOOK_URL` and covers both
widths without creating rooms. Blackjack's total is labeled hand bets because
the projected main/split/double sum excludes the separate insurance stake.


## Stable decision workspaces

Docks compose the shared `DecisionDock`. In the Uno and Rummy docks, selecting or
clearing a card (`shared/ClearSelection`) changes the contents of a fixed action
area rather than inserting rows before the hand. The compact, standard and extended
variants use bounded internal scrolling. Selection never switches a dock's size. The
clear-control footprint stays reserved, and board squares, factories and card piles
remain in place.

The instruction is said once. The `TurnNotice` above the table names the turn
and gives the instruction (the tutorial coach does in guided play), so a dock
(`ActionPanel`, the Uno dock in `CardTable`, `CasinoDock`, `RummyDock`) has no
"Your turn" heading. It shows its buttons and at most one line, and drops that
line when it only repeats the notice (`repeatsNotice` in
`shared/turn-state.ts`); a dock with no buttons keeps its one waiting line.
One button in a dock is filled: the first choice that commits to something.
Every other choice is secondary.

Family compositions reserve the controls that can appear later in a turn:
Rummy's grouping lane, Trio's reveal/review lane, Azul's tile preview and own
floor action, Boop's graduation choices, Word Agents' clue/guess controls,
Sea Salt & Paper's draw/keep/steal choices, and party voting/reveal states.
Private keep choices use compact card art and visible confirmation buttons.
Casino tables retain the own-card well before dealing and between hands, while
existing authoritative chip/card transitions keep their DOM anchors. Casino
controls use a fixed 192px desktop / 252px phone area; their context does not
inherit the wider horizontal-panel flex basis. Every legal control remains
scroll-reachable, and the first action starts inside the visible area. Split
blackjack hands use explicit previous/next controls and preserve active-hand
reveal. Tarot
spread meanings reserve their line before a reveal.

`PlayerStrip` and custom card rows use `HorizontalRail` for bounded scrolling
with external 44px previous/next controls. Focus reveals only the relevant
horizontal item. Skyjo and Shithead share `OpponentPanel`: a public seat and
summary remain visible, while an explicit Inspect button opens the full public
assets. Hidden cards remain anonymous; inspection never receives unprojected
ranks, other hands or deck order. Gem Market and Azul always show public
progress in their expandable-player summaries.

`tests/browser/stable-game-tables.spec.ts` checks phone and desktop bounds before
and after private selection, exact public-target previews, grouping, clearing
and a committed legal Azul draft. It also checks anonymous opponent inspections.
The local midgame review adds legally reached phases at both seat limits; it
changes local projections only and cannot write rooms. Evidence and practical
limits are recorded in `docs/evidence/stable-play-2026-11-02/non-deal`.


## Decision information

Deal card/set inspection has separate keyboard/touch controls, labelled rent
ladders, completion, current buildings/rent and exact legal rent previews; see
`deal/README.md`. Selected Uno effects, blackjack visible totals, Teen Patti
blind/stake state, actual Hold’em settlement, Skyjo final turns and public Gem
token holdings use authorized projections. Gang/Paper completed rounds compact
their existing docks without moving live-phase choices. The per-game interaction
checklist and verification limits are recorded in
`docs/evidence/game-info-2026-11-02/README.md`.

## Crowded assets and decision-state coverage

Public Deal, Gem Market and Sea Salt & Paper collections wrap into readable rows.
Casino seat previews are bounded to three actual projected cards; larger public
hands open the shared inspector. Private casino hands and Paper's keep/crab
choices use the shared rail. Rail card spacing stays identical before and after
navigation appears, preventing overflow controls from oscillating as Rummy groups
change. No hidden identities are supplied to public inspectors.

Word Agents and Boop use the same rail with navigation below their board, keeping
readable words and full-size squares without consuming horizontal card space.
Boop reserves the extended decision area before graduation. Cleared Trio slots
are named static elements. Current per-game checks and remaining limits are in
`docs/evidence/crowded-actions-2026-11-02`; this evidence does not claim exhaustive
coverage of every possible game state.
