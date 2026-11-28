# Two truths and a lie

The classic icebreaker (`id="two-truths"`, `family="party"`, 3 to 12 players,
competitive). Everyone privately writes three short statements about
themselves, two true and one a lie; then each player takes one turn in the
spotlight while the others guess the lie. An original Games implementation;
the bot statements in `bot_sets.py` were written for Games. `PACK.md` lists
them for skimming.

This README is the contract for the web table. No table or big-screen layout
exists yet (see "For the web" at the end).

## Manifest

| Field | Value |
| --- | --- |
| name, subtitle | `Two truths and a lie`, `Write three things about yourself; the room finds the lie` |
| family | `party` (see "For the web": the party table and big-screen layout do not draw this game) |
| minutes, icon, color | `10–25`, `sparkles`, `pine` |
| score | `score_label="Points"`, `score_order="high"` |
| rules_version | `house-1` |
| seats | 3 to 12 |
| settings | none |

`manifest.rules` holds seven plain sentences.

## Phases

| Phase | Meaning | Who acts |
| --- | --- | --- |
| `writing` | Everyone writes at the same time. | Every seated player who has not locked in: `write`, `mark_lie`, and `lock` once ready. A locked player is offered nothing. |
| `voting` | One player's round: their three statements are on the table. | Every other seated player who has not voted: one `vote`. Once anyone has voted, **every** seated player (spotlight, voted or not) may also `reveal`. |
| `reveal` | The lie, every vote and the points are shown. | Every seated player: `next`. The first press moves everyone on. |
| `finished` | The last round has been revealed. | Nobody. |

Writing ends the moment the last player locks in; the first round starts at
once. Rounds go in **seat order**, one per player, so a match has as many
rounds as seats. A round's reveal comes automatically when the last voter
votes. The last round's reveal ends the match directly (there is no `next`
after it): `phase` is `finished` and `detail.reveal` still holds that reveal.

`current_player` is a hint only: in `writing`, the first seat that has not
locked in; in `voting`, the first voter (seat order) who has not voted; in
`reveal` and `finished`, `null`. Do not show it as "X's turn".

## Actions

| Type | Fields | Input | Label | When |
| --- | --- | --- | --- | --- |
| `write` | `slot` = 0, 1 or 2; `choice` = the statement | `input="text"`, `minimum=3`, `maximum=100` | `Write statement 1` (`Edit statement 1` once filled) | `writing`, before locking. Replaces that slot. |
| `mark_lie` | `slot` = 0, 1 or 2 | none | `Statement 1 is the lie` | `writing`, before locking. Offered for the two slots that are not already the lie. |
| `lock` | none | none | `Lock in` | `writing`, once all three slots are filled and a lie is marked. Final: nothing can change after it. |
| `vote` | `choice` = `"0"`, `"1"` or `"2"` | none | the statement's text | `voting`, once per voter. The digit indexes `detail.round.statements` (the shown order). |
| `reveal` | none | none | `Reveal the lie` | `voting`, once at least one vote is in. Unvoted players score nothing this round. |
| `next` | none | none | `Next player` | `reveal`, any seated player. |

Send `write` as offered with the typed text in `choice`; send every other
action exactly as offered. The web should keep its own draft of a field while
the person types and send `write` when they leave it (or press "Save"), so the
saved draft survives a refresh. Locking needs three saved slots.

**Statement rules** (the server applies them on every `write`; a refusal is a
422 whose message never repeats the text):

- Trimmed, with any run of spaces (including no-break spaces) turned into one
  space. 3 to 100 characters after that.
- No control characters (line breaks, tabs, NUL and the rest of Unicode `Cc`),
  no line/paragraph separators, no bidirectional overrides or isolates, and no
  zero-width space, word joiner or BOM. The joiners U+200C/U+200D are allowed:
  Indic scripts and emoji sequences need them.
- No links: a scheme (`https://`, `ftp://`), `www.`, or a host name ending in
  a common domain (`.com`, `.in`, `.net`, `.org`, `.io`, `.co`, `.me`, `.ly`,
  `.app`, `.dev`, `.xyz`, `.info`, `.biz`, `.link`, `.gg`, `.tv`, `.site`,
  `.online`, `.shop`). A rare false positive is possible when a sentence has no
  space after a full stop ("Delhi.In 2019"); the message says "can't contain a
  link".
- The three statements differ from one another, ignoring case and spacing.
  Rewriting a slot with its own text (or a new case) is allowed.

Rejected and changing nothing: another `vote` from the same voter, a vote by
the spotlight player, a vote outside 0–2, `reveal` before any vote, `next`
outside `reveal`, `write`/`mark_lie`/`lock` after locking or outside
`writing`, a slot outside 0–2, extra fields, any action from an unseated
player, and anything after the match finished.

## Scoring

| Event | Points |
| --- | --- |
| A voter picks the lie | +1 for that voter |
| A voter picks a true statement | +1 for the spotlight player (they were fooled) |
| No vote (revealed early) | 0 for that voter; it does not count as fooled |

Highest total wins; equal highest totals share the win (everyone, if all are
equal). Points are added at each reveal. `players[].count` is the player's
correct guesses so far.

## What a viewer sees

`hand` and `community` are empty. `detail` holds exactly these keys in every
phase:

| Key | Shape | Notes |
| --- | --- | --- |
| `ready` | `[player id]` | Who has locked in, in the order they did. This is all anyone learns about another player's writing. |
| `own` | `{statements: [3 str], lie: 0–2 or null, locked: bool}` or `null` | The viewer's own draft in the **typed** order; `""` for an empty slot. `null` for a viewer without a seat (the big screen). |
| `round` | `{number, total, spotlight, statements}` or `null` | Only in `voting`. `statements` is the spotlight's three in this round's **shown** order. There is no lie here. |
| `voted` | `[player id]` | In `voting`: who has voted, in order. Never what. `[]` otherwise. |
| `my_vote` | `0–2` or `null` | The viewer's own vote this round. |
| `my_lie` | `0–2` or `null` | Only for the spotlight player during their own round: where their lie sits in `round.statements`, so their screen can mark it "your lie". |
| `reveal` | the reveal below, or `null` | The latest round's reveal in `reveal` and `finished`; `null` in `writing` and `voting`. |
| `reveals` | `[reveal]` | Every finished round so far, oldest first, for a results screen. |
| `scores` | `{player id: int}` | |
| `correct_counts` | `{player id: int}` | Same as `players[].count`. |
| `limits` | `{statements: 3, min_length: 3, max_length: 100}` | For the form. |

A reveal is `{number, spotlight, statements, lie, votes, voted, correct,
fooled, points}`: `statements` in the shown order, `lie` its index there,
`votes` maps every voter to `0–2` or `null`, `voted` is the order of votes,
`correct` and `fooled` list voters, `points` is this round's points for every
seat.

**What changes when.** A player's statements first appear for anyone else when
their round starts (`round.statements`), in the shown order. Their lie first
appears in that round's `reveal`. Votes appear only in the reveal. Before
that, only `ready`, `voted` and the viewer's own `own`, `my_vote` and `my_lie`
differ.

**Shown order.** At setup the match seed draws, per player, a uniform random
order of their three slots. That order is used for their round. It is uniform
on purpose and so is sometimes the typed order: the lie's shown position is
then independent of where the player typed it, so position carries no
information even for a player who always types the lie last. (Never showing
the typed order would make the typed position *less* likely and leak a
little.) Tests check all six orders occur and each position shows the lie
about a third of the time when everyone types it last.

`message` speaks to the viewer: `Write two truths about yourself and one lie,
mark the lie, then lock in.`, `You are ready. Waiting for everyone to lock
in.`, `Which one is the lie? Vote once.`, `Vote locked in. Waiting for the
others.`, `These are your statements. Everyone is guessing your lie.` (the
spotlight), `The lie is revealed. Move on when everyone is ready.`, and
`Everyone has had a turn. Highest total wins.`; a viewer without a seat gets
`Everyone is writing two truths and a lie.` or `Everyone is guessing the lie.`

### The big screen

The big screen is the projection for a viewer with no seat (`SCREEN_VIEWER`):
`own`, `my_vote` and `my_lie` are `null` and there are no actions. During
`writing` it shows only `ready`. From a round's start it shows that round's
statements, then the reveal, and keeps `reveals` for the results.
`tests/test_screen.py` checks at every step that it shows nothing a seated
player cannot also see.

## What the server keeps to itself

The saved state holds every draft (`drafts`), each display order
(`shuffles`) and the current votes (`votes`). None of these reach another
viewer early: tests change other players' drafts, future display orders, the
current lie and other votes in a saved state and compare each viewer's
projection (and the big screen's) byte for byte, at every step of random
legal matches with 3, 7 and 12 seats. Public history uses fixed wording only:
`Worked on their statements` (`write`, `mark_lie`), `Is ready`, `Voted`,
`Revealed the lie`, `Moved to the next player`; it never copies text, a
slot, a vote or a lie, even after the reveal. Typed text lives only in the
match state (the database row for the match), never in a receipt, log, bot
memory or error message.

## Bots

A bot writes one prewritten set from `bot_sets.py`: three plainly fictional
lines a cartoon bot might say ("I once lost a staring contest to a ceiling
fan."). The set comes from the public seat list, stepping through the pack so
no two bots at one table share a set. Every line is fiction, so the bot picks
which one is its lie with its private seed: knowing the pack never reveals a
bot's lie. It writes its three slots, marks the lie and locks in.

Voting, it reads only its own view: with a level chance (easy 0.3, medium 0.6,
hard 0.85) it follows a "tall tale" hunch, picking the shown statement with
the most absolute or boastful words (never, always, once, first, record,
million…) or digits, the longer on a tie; otherwise it guesses at random. The
level is applied by the policy itself (`OWN_LEVEL_GAMES`); the generic slip is
not added. A bot whose only move is `reveal` reveals, and presses `next` in a
reveal.

Pacing (`app/rooms/bots.py`): each bot starts writing 4 to 10 seconds after
writing opens, a time fixed per bot, and its other statements, mark and lock
follow in the same drive. Bots vote 2 to 7 seconds after a round starts, in
order of their own times. A bot that has voted, or is in the spotlight, waits
25 seconds before revealing for the table; it waits 6 seconds on a reveal
before `next`. A person can do any of these sooner. Details are in
`app/bots/README.md`.

## Hosts, typed text and gaps

There is no moderation and no report path. What a host can do today:

- **End the match** (`abandon`): the match is saved as abandoned; nothing is
  scored. Statements stay in that match's saved state.
- **Remove a player** (`kick`), but only in the lobby, after ending the match.
- Chat and leaving work as in every room.

Gaps worth deciding before release:

1. **A player who never locks in stalls the room.** Writing waits for every
   seat (bots never stall it; a disconnected person pauses the room as usual).
   The only remedy is ending the match. A "start without them" vote was
   considered and left out: bots could not tell when to use it, and a fast
   player could cut others out.
2. **Typed text is shown to the table without review.** Validation blocks
   links and control characters only; offensive text cannot be reported,
   hidden or removed from a revealed round.
3. **Retention.** Drafts, including those of an abandoned match, stay in the
   saved match state for as long as match rows are kept. The room layer has no
   purge for typed game text (Secret Santa's typed names have the same
   property).
4. The web needs a three-field form with a lie picker; the generic text-input
   control is one field per action.

## States worth a tutorial step

1. Writing: three empty slots, none marked.
2. Ready and waiting, with other players' ready ticks.
3. A round: three shown statements, the vote buttons, someone's vote tick.
4. The spotlight's own round, with `my_lie` marked and `Reveal the lie`.
5. A reveal: the lie, each vote, who was fooled, points.
6. A reveal made early, with someone's vote `null`.

## Tests

`tests/test_two_truths.py`: manifest; the bot pack's shape (44 sets, unique,
each line valid) and that `PACK.md` matches it; statement validation (trim,
collapse, Indic and emoji text kept, control/bidi/zero-width characters, links,
length limits, repeats); simultaneous editable writing and the final lock;
forged, out-of-phase, outsider, duplicate, spotlight and post-finish actions;
seat-order rounds; reveal by the last vote and by `reveal`; scoring with
fooled counts and shared wins; purity; seed determinism; the uniform shown
order; byte-for-byte privacy at every step of random 3-, 7- and 12-seat matches
for every viewer and the big screen, with fixed history; distinct bot sets and
private bot lies; the bot's writing and voting from its own view. Pacing is in
`tests/test_bot_pacing.py`. Over HTTP, `tests/test_icebreaker_rooms.py` plays a
person against bots to the end and a two-person round checking every response,
the screen and the stored history; `tests/test_large_rooms.py` fills a 12-seat
room with bots and finishes. `tests/test_screen.py`,
`tests/test_screen_rooms.py`, `tests/test_playthroughs.py` and
`tests/test_public_history.py` cover it through the registry.

## For the web

- The catalogue family is `party`, but `PartyScreen`/the party table read
  Spill or Chill-style detail (`mode`, `prompt`, `options`). Until a table
  exists, route `two-truths` to the generic big-screen layout (by id), not the
  `party` layout.
- After the backend lands, regenerate the client and catalogue (see the root
  `progress.txt` entry for the exact commands).
