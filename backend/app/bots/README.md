# Rule-based bot players

Bots are ordinary algorithmic opponents, with no model, provider call, network
access or paid inference. The authoritative game engine remains the sole move
validator and scorer. Policies choose from each bot's own `GameView` and its
bounded durable observation memory; they never receive engine state, deck order,
another player's hidden hand, a key unavailable to its role, the engine seed or
another bot's memory.

`choose_action(view, player_id, memory)` returns a `BotDecision(action, memory)`.
`observe_view` records permitted public observations between decisions without
advancing the policy RNG. The service calls it after every committed move for
Trio and Flip7, whose policies remember public reveals. Memory is bounded to 16KiB,
and policy randomness uses a separate private bot seed plus decision cursor, never the
engine's shuffle seed. No projection is saved wholesale.

Each policy module ends with a table from game id to `BotPolicy` (`context.py`):
the function that acts and, only where a game needs them, `observe`,
`after_slip`, `slip_filter` and `own_level`. `policy.py` merges the tables into
`POLICIES`, which is the one list of games with bots (`BOT_GAMES`). `observes(game_id)`
says whether a game's bots must be shown every move. A new bot is one entry in its
module's table.

## Levels

`choose_action(view, player_id, memory, level="hard")`. `hard` is each game's
policy below, unchanged: the same decisions and memory as a call without a level.
`medium` and `easy` first let the policy decide, then with a fixed chance
(`SLIP_CHANCE`: medium 0.18, easy 0.5) play a uniformly random ordinary legal
move instead. The slip is drawn from the same seeded decision cursor after the
policy has used it, so a given memory and view always slip the same way, and the
step and memory accounting are those of the hard decision.

A slip never replaces the policy's move when it is one of `STEADY_ACTIONS`:
advancing a review or round (`continue`, `next_round`, `next_prompt`,
`next_selection`, `next_heist`, `next`, `reveal_hand`, `reveal_mermaids`), calling or
catching UNO (`uno`, `catch_uno`), a forced `pass`, the Spill or Chill `respond`
(a bot never claims it answered aloud), and moves the policy composes from
several cards or text (`declare`, `clue`, `arrange`, `pay`, and any option whose
input is cards or text).

A slip never lands on those, nor on `fold` (leaving a hand or deal), `all_in`,
Deal's free `rearrange`, The Gang's `return_chip`, or a party "pass" choice. In
The Gang it only takes a free chip, never a crewmate's. Amount inputs use the
option's minimum, as `Context.action` already does. When a Trio slip turns a
different card, the bot's memory records the card it actually turned.

Quiz night is the exception (`own_level`): its policy applies the level
itself, as how often the bot knows the answer, and no slip is added on top.
29 applies its own level too: easy and medium play a random legal card with
the same chances (0.5, 0.18), but never slip a bid, the trump choice, an ask or
the pair, so a lower level is weaker card play rather than reckless contracts
(see below). The
level reaches the policy as `Context.level`; every other policy ignores it.

`test_bot_levels.py` checks that hard equals the level-free call for every game,
that levels repeat for a seed, that slips are legal ordinary moves and that the
steady actions are never replaced. `test_bot_policies.py` finishes every bot
game with all-hard, all-medium and all-easy tables within the same 4,000-step
bound.

## Policies

| Family | Decision method |
| --- | --- |
| Four in a Row | Bounded alpha-beta search, immediate wins/blocks and line/center evaluation |
| Reversi | Bounded public-board search, corners, dangerous adjacent squares and end-game disc counts |
| Checkers | Bounded search with legal capture continuation, crowning, material and advancement |
| Kalah/Mancala | Exact public sow/capture/extra-turn simulation and bounded lookahead |
| boop. | Public push simulation, immediate adult wins, opponent one-move threats, graduation and bounded repeat avoidance |
| Uno editions | Color retention, action pressure, swap hand counts, legal UNO/catch reactions, and penalty stacking under the room's "Stack draw cards" rule: the smallest draw card that answers (the largest against a nearly empty hand), never a two-player Reverse +4 onto itself |
| Deal editions | Property-set completion, action value and opponent pressure; minimum-cost bank-first payments preserving sets |
| Hold'em | Samples unseen cards, prices the affordable call against contestable contributions, and bounds raises |
| Teen Patti | Samples multiway hand strength for ordinary wagers and counts all 18,424 possible single-opponent hands for shows and sideshows. Equal hands favour the responder. A paid show must justify its cost. |
| Blackjack | Multi-deck basic hard/soft/pair strategy; no insurance, ordinary small room-only wagers |
| Rummy | One meld enumeration per hand, disjoint coverage search, pure/two-sequence priorities and genuine declarations |
| Skyjo | Visible-card replacement, unknown-card expectation, matching-column removal and reveal decisions |
| Gem Market | Affordable prestige/discount purchases, closest public target costs and useful token collection/returns |
| Flip7 | Observed public shoe counts, duplicate risk, round points and action-target selection |
| Trio | Own sorted hand plus remembered public table/hand-end reveals; no sharing hands between bots |
| Azul | Valid colored-wall rows, completion/adjacency, overflow and center-marker cost |
| 6 nimmt! | Public row fit, known row penalties and an estimate of intervening unseen choices |
| The Gang | Own pocket/community estimate against unknown hands, mapped to the nearest free ranking chip |
| Sea Salt & Paper | Own collection marginal value, duo effects, protected hand counts and Stop/Last Chance choices |
| Word Agents | Original finite semantic categories; spymaster chooses a clue using its authorized key, operative understands the public clue only |
| Party originals | Clearly simulated preferences/votes. A bot never claims it drank or answered aloud; Spill or Chill chooses Chill |
| Housie | Marks its own called numbers, claims every prize the moment it is offered (smaller prizes first, Full house last), and calls when it is the caller |
| Liar's Dice | Binomial chance that a bid holds given its own dice and the count of unseen dice; calls when the standing bid plus its best raise are together less likely than not |
| Bluff | Honest play of every card of the declared rank; an occasional one-card bluff; calls a claim that cannot be true, a play that empties a hand, or on a weighted doubt |
| Truth or Dare | Weighted pick of truth, dare or burning building; mostly `done`; random fates. A table move, not a claim that a bot answered |
| Quiz night | Looks the visible question up in the public printed pack and answers it right with its level's chance, otherwise a random wrong option |
| 29 | Bids from its four cards' points, best suit and top trumps (a partner's bid only with a clearly better hand); hides that suit's lowest card as trump; counts every card played this deal from the public tricks to find top cards; follows cheaply, feeds a partner who is sure to win, asks for the trump when a valuable trick is going to the other side, draws trumps as a bidder, always declares the pair |
| Would you rather | A coin-flip side and, 70% of the time, the guess that the room picks the same side; never passes |
| Two truths and a lie | Writes a fictional prewritten set (distinct per seat) with a privately chosen lie; votes for the "tallest tale" with its level's chance, otherwise at random |

The Gang scheduler must stop scheduling a chip-holding bot while a human is
still choosing: the published basic game permits steals/returns, but an
already-ranked bot should not endlessly shuffle chips. Only bots listed in the
public `pending_players` are scheduled during that phase.

Own legal UNO announcements receive scheduling precedence before another bot's
ordinary turn or catch reaction. Otherwise bots could continually catch the
previous bot before it ever gets an opportunity to announce its last card.
Announcements and catches remain ordinary versioned engine actions; a human
can still commit a legal catch before the scheduled bot announcement.

## Pacing

`app/rooms/bots.py` sets each match's `bot_due_at` after every committed move;
the room page drives the due bot at that time. An ordinary bot move waits
`BOT_DELAY_SECONDS` (0.8s). When the bot due next can only advance past a review
or reveal, it waits long enough for people to read it first: Trio `continue`
5s, 6 nimmt! `next_selection` 4s, party `next_prompt` 6s, Truth or Dare `next`
6s, and `next_round` / `next_heist` round summaries 8s. Bluff's reveal uses the
same `continue` pause and Liar's Dice's reveal the same `next_round` pause. A
Housie bot whose only move is `call_number` waits 3s, so each number stays up
long enough for people to find it, mark it and claim. Quiz night bots answer
3 to 9 seconds after a question appears (a time fixed per bot and question,
from public identifiers), one drive at a time in that order; a bot that has
answered waits 25 seconds before revealing, and 6 seconds on a reveal before
`next`. Simultaneous choices that are due together lock in during one drive
(`SIMULTANEOUS`, `joins_batch`): every bot vote in Most Likely, every Hot Seat
choice and prediction, and the Quiz night answers whose thinking times fall
within `BOT_DELAY_SECONDS` of the one before. Each is still that bot's own
policy call on its own projection, saved as its own move with its own receipt;
turn-based moves, reveals and reviews are never batched. A 16-seat Most Likely
table therefore waits one drive, not fifteen, for its bot votes. A person who holds that review advances it
whenever they choose. When the due bot could catch a person who has just
reached one card without calling UNO, it waits `BOT_CATCH_GRACE_SECONDS` (3s)
so the person has a fair chance to call it; a bot's own announcement keeps the
ordinary pace. Pacing never changes which bot acts, its policy or the legal
actions: after the pause the same catch or advance is still taken.
`test_bot_pacing.py` covers every review action and the UNO window on engine
states; `test_bots_rooms.py` checks the published due time, early no-op drives
and the eventual move through HTTP.

Tarot is already solo and has no opponent bot. Word Agents bots understand the
finite original category lexicon and a weak spelling fallback for unfamiliar
human clues; they do not have unrestricted language understanding. Casino
sampling is intentionally small and approximate, not a solver or a guarantee of
winning. Rummy can withdraw after 70 unsuccessful own turns to bound a stagnant
deal; it never submits a knowingly false declaration. Party bot responses are
synthetic entertainment, not human preferences or personal disclosures.

Existing pure poker and rummy validation helpers are reused. Public-board rule
helpers are used only on reconstructed public boards. Large RL/ML frameworks
are unnecessary for these actual game formats and would add heavy runtimes and
model artifacts without replacing authoritative game rules.

## Acceptance

Focused tests verify useful wins/blocks, basic blackjack strategy, valid rummy
declarations, no hidden-hand dependence, deterministic decisions, immutable input
views/memory, bounded memory/search and natural complete matches at every
supported seat limit. HTTP tests separately verify persistence, scheduling,
ownership and concurrency. Exact passing counts/timings belong in progress.txt;
this module documentation does not itself claim a completed production release.

Current local policy acceptance: `test_bot_policies.py` passes 414 cases, including
360 natural matches: every multiplayer game at both player limits, two independent
seeds per limit, at each of the three levels. Other cases prove deterministic immutable decisions,
hidden-hand/key parity, memory bounds, real rummy declarations, board wins/blocks,
hard/soft/pair blackjack choices, bank-first payments, Gang free-chip estimates,
Trio observation and transparent party behavior. Each natural scenario asserts a
generous two-second upper bound per policy call to catch unbounded searches.
Ruff and mypy pass for all nine policy source files. This is local algorithm
proof; the platform's HTTP/browser and production gates are separate.

Shithead adds own-six-card setup ranking, legal equal-rank sets and blind occupied
slot choices. Only own cards and public ranks/counts inform the policy; hidden
slots are never inspected. A bounded64-entry hash history recognizes repeated
own/public rank situations. Varied legal plays and occasional voluntary pickup
break greedy high-pair cycles without inventing a draw, turn deadline or forced
loser. All movement and loser-last scoring remain authoritative engine rules.

Deal property actions now name their exact collection destination in `choice`.
The policy scores the visible count of that selected pile, so a free new-pile
option cannot distract it from completing an existing set. Older projections
without a destination keep the original color-based fallback. Rearrangements
still do not enter the policy's ordinary play priorities, preventing free-move
loops; no hidden collection, hand or stock data is added to its inputs.

## Housie, Liar's Dice, Bluff and Truth or Dare

`app/bots/parlour.py`. Each policy reads only that bot's own `GameView` and
keeps no memory beyond the shared decision cursor.

**Housie.** With "Mark called numbers for me" off, the bot first marks every
called number on its own ticket, lowest first, because a claim counts only
marked numbers. It then claims every prize it is offered, in the order Early
five, Top line, Middle line, Bottom line, Full house: Full house ends the
match, so claiming it first would forfeit a line completed by the same number.
With nothing to mark or claim, the caller calls. The policy only ever returns
`call_number` when it is the bot's sole option, so no level withholds a call. A
slip (medium, easy) can call before claiming or marking, or claim Full house
before a line: the claim usually still stands on a later call, as for a person
who was slow.

Scheduling (`app/rooms/bots.py`): a Housie bot that can mark or claim acts
before a bot caller's `call_number`, so its claim lands on the call that earned
it. These are that bot's own legal moves; a person can always claim in the same
window and share.

**Liar's Dice.** From its own dice and the number of unseen dice the bot
computes the chance that a bid holds: each unseen die counts with chance 1/6,
or 1/3 when ones are wild and the bid is not on ones. Opening, it bids the face
it holds most of at the highest quantity it still believes with chance 0.62 or
more. Facing a bid, it compares the standing bid with the cheapest raise on
each face and takes the raise most likely to be true, unless the two chances
add up to less than one, in which case calling is the better bet. With no
raise left it calls. A slip lands on another face's cheapest raise or on a
call.

**Bluff.** Starting a round, the bot declares the rank it holds most of and
plays those cards. Following, it plays every card it holds of the declared
rank. With none, it bluffs one card (the rank it holds least of) with chance
0.2, or 0.55 with three cards or fewer, and otherwise passes; it never bluffs
its last card. Before playing it may call: always when its own cards of that
rank plus the claimed count exceed four, always when the play emptied the
other hand, and otherwise with a small chance that grows with the claimed
count, with its own holding of that rank and when the round's claims cannot all
be true. A play is composed from cards, so a slip never replaces it; a slip
can turn a pass into a call or a call into a pass.

**Truth or Dare.** Truth, dare and burning building are picked with weights
0.45, 0.35 and 0.2. On a truth or dare the hard bot marks it done about 86% of
the time, passes about 8% and uses its one swap about 6%. Fates are assigned
uniformly at random. A slip can land on a pass (the action is `skip`, which is
not one of the steady actions), so easy and medium bots pass more often; the
review step `next` is steady and is never replaced. A bot's `done` keeps the
table's scoring going and is not a claim that a bot said or did anything.

The Bluff and Truth or Dare pass is named `skip` because `pass` is a steady
action: "the only move a player without a real one is offered". In these two
games passing is a real choice.

## Quiz night

`app/bots/parlour.py`. **What a bot may know.** A Quiz night bot may consult
the static question pack (`app/games/quiz_night/questions.py`): it is public
game content shipped with the game, like a quiz book a well-read person has
studied. It looks up the question shown in its own view by `id`, finds the
pack's answer text among the four options as its view lists them, and so
learns which option is right in this match. It never reads match state: not
the saved correct index, not another player's pick, not the questions still to
come. If a question were missing from the pack, it would guess.

**Accuracy.** The bot knows the answer with chance 0.45 (easy), 0.70 (medium)
or 0.88 (hard) per question, drawn from its private decision cursor; when it
does not, it picks uniformly among the three wrong options. Because the level
is the accuracy, the generic slip is not applied (`own_level`).

**Other moves.** A bot that can still answer always answers. A bot whose only
move is `reveal` (it has answered, a person has not) reveals; the scheduler
holds it for 25 seconds first. In a reveal it presses `next`.

**Scheduling.** Among bots that can still answer, the scheduler picks the one
with the shortest thinking time and waits only the gap since the last bot
answer on that question, so a table of bots answers within about 9 seconds of
the question rather than 9 seconds each. The first question of a match starts
on the service's ordinary 0.8-second start delay.

## 29

`app/bots/tricks.py`. Everything comes from the bot's own `GameView`: its hand,
the auction, the partner seating in `detail.teams`, every card played this
deal (`detail.tricks`, `detail.trick`) and, for the bidder alone, its own
face-down trump in `detail.concealed_trump`. No other hand, the deck or another
bidder's hidden card is ever available; no memory is kept beyond the decision
cursor.

**Bidding.** From its four cards it picks its best suit (most cards, then
strongest) and values the hand at 6 + its card points + 1.5 per card of that
suit + 2 for its Jack + 1 for its Nine. It bids the minimum legal amount while
that is within the value, and passes otherwise. Facing its own partner's high
bid it needs 3 more. Measured over 60 all-bot matches, a bid of 16 is made
about two times in three; about four deals in ten are passed out and redealt,
which costs four moves.

**Trump.** The best suit, hiding its lowest card (the hidden card cannot be
played until the reveal).

**Play.** It counts the cards it has not seen to know which of its cards are
the top of their suit. Leading: as a bidder after the reveal it draws trumps
with the top trump while any are out; otherwise it leads its top card of a side
suit with the most points, else its cheapest side card. Following: with its
partner winning it gives the most points (keeping trumps) when it plays last or
the partner's card is safe after the reveal, else its cheapest card; with the
other side winning it plays last the cheapest card that wins, earlier a top
card that wins, or the cheapest winner when the trick holds two points or more,
and otherwise its cheapest card. Void before the reveal, it asks (or, as
bidder, reveals) when the other side is winning a trick worth a point (two for
the defenders) or late in the deal. It always declares the pair when offered,
and deals the next hand at the summary.

**Pacing.** A bot bid or card waits 1.75 × `BOT_DELAY_SECONDS` (1.4 s), a lead
after a finished trick 3 × (2.4 s) so people can see who took it, and the deal
summary's `next_round` the standard 8 s (`TRICK_PACE` in `app/rooms/bots.py`).
A base of 0 stays 0, so unpaced room tests are unaffected.

## Would you rather

`app/bots/modern.py` (`_party`). Each round the bot picks A or B with a coin
flip from its private decision cursor, and guesses the majority is its own
side with chance 0.7, the other side otherwise, a plausible "most people agree
with me" bias. It never passes. Its view shows no other seat's decision, so
nothing hidden can influence it. A slip (medium, easy) lands on another of the
four decisions. Picks are simultaneous (`SIMULTANEOUS`), so a table of bots
locks in during one drive; the spotlight bot waits the party `next_prompt`
6 seconds.

## Two truths and a lie

`app/bots/parlour.py`. **Writing.** The bot submits one set from
`app/games/two_truths/bot_sets.py`: 44 original sets of three plainly
fictional lines a cartoon bot might say (no real people). The set index comes
from a hash of the public seat list plus the bot's seat times a step coprime
with the pack size, so no two bots at one table share a set. Every line is
fiction, so which one is the "lie" is the bot's choice: it is drawn from the
bot's private seed, and reading the printed pack never reveals it. The bot
writes any slot that differs from its set, then marks its lie, then locks in.

**Voting.** From its own view only (the shown statements): with chance 0.3
(easy), 0.6 (medium) or 0.85 (hard) it follows a "tall tale" hunch and votes
for the statement with the most absolute or boastful words (never, always,
once, first, record, million, …) or digits, the longer one on a tie; otherwise
it votes at random. Because the level is the hunch rate, the generic slip is
not added (`own_level`). A bot whose only move is `reveal` (it voted or
is in the spotlight) reveals; in a reveal it presses `next`.

**Pacing** (`app/rooms/bots.py`). A bot starts writing 4 to 10 seconds after
writing opens (fixed per bot from its id); once it has started, its other two
statements, its mark and its lock follow in the same drive, so a person sees
each bot become ready a few seconds apart. Bots vote 2 to 7 seconds after a
round starts (fixed per bot and round), in the order of those times, each
waiting only the gap since the last bot vote, as Quiz night answers do. The
scheduler serves a bot that can still write or vote before one that can only
reveal. A bot that can only reveal waits the Quiz night patience (25 s); a bot
on a reveal waits 6 s before `next`. Writing, marking, locking and votes are
in `SIMULTANEOUS`, so those due together share a drive. No bot ever stalls
writing: each locks in on its own.
