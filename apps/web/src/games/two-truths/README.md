# Two truths and a lie table

`TwoTruthsTable` renders `two-truths` (family `party`, 3–12 players). The
registry routes it by game id, since the party table reads Spill or
Chill-style detail. The rules, actions and exact `detail` keys are in
`backend/app/games/two_truths/README.md`; `twoTruthsDetails` in
`@games/api-client` validates them strictly (a `lie` in a round or anyone else's
draft is refused, not shown).

## What the table shows

- **Seats** (`PlayerStrip`): points and ✓ "Ready" while writing, ✓ "Voted" or
  "Spotlight" in a round, "+N" after a reveal. `pendingPlayerIds` treats the
  unready writers, then the unvoted voters, as pending; the spotlight's notice
  reads "Your round · Everyone is guessing your lie".
- **Writing** (`WritingPanel`): three labelled textareas with a counter, an
  error or "Saved" under each, a whole-option radio "This is the lie" each, and
  **Lock in** (the one filled button). Enter leaves a field; line breaks pasted
  in become spaces.
- **Locked**: the writer's own three with "Your lie", and "N of M ready".
- **A round**: the spotlight's name and three statements as numbered whole-row
  buttons (accessible name "I think this is the lie: …"); one tap votes. The
  spotlight sees static rows and "Your lie". "N of M voted", **Reveal now**
  (secondary, once anyone has voted) with what an early reveal costs, then
  **Next player** in a reveal.
- **The reveal**: the lie crossed out with "The lie", the rest "True", each
  statement's voters, who fooled how many, who spotted it, "No vote".
- **Scores**: a table, highest first, with "This round" after a reveal and
  "Winner" chips at the end.

## Writing and saving

The person types freely. A field becomes a `write` when they leave it, the lie
a `mark_lie` when chosen, and Lock in asks for whatever is unsaved and then
`lock`. The room sends one move at a time and drops a move sent while another
saves, so `writing-outbox.ts` (`nextWritingMove`, pure) picks the single next
move from what the person asked for against the saved `own` draft, and the
panel sends it when nothing is saving. A move refused as out of date (409,
another seat moved) is sent again once the refreshed table arrives; one refused
by the rules (422) shows the server's sentence at its field (`moveError` from
the room) and is not sent again until the text changes. Three failed attempts
say so at the field. `statement-rules.ts` mirrors the engine's `clean`/`same`
so a problem shows before anything is sent: 3–100 characters after collapsing
spaces (code points, as Python counts), no control/bidi/zero-width characters,
no links, three different statements. Another tab's saved change replaces a
field only when this tab has no unsent change there.

## Typed text

Statements are printed by React as text (no `dangerouslySetInnerHTML`) and wrap
anywhere. They never reach a title, notification, history item or move line:
public history labels are the server's fixed wording ("Worked on their
statements", "Is ready", "Voted", "Revealed the lie"), and the guided-play coach
names a vote "Vote for the statement you think is the lie" instead of using the
action's label (which is the statement).

## Checks

`apps/web/src/tests/icebreakers.test.tsx` (parser, rules mirror, field errors,
the outbox order, form, typed text as text, voting, the spotlight, reveal, move
lines) and `tests/browser/two-truths.spec.ts` (three friends with secrecy checks
and an early reveal; one person against bots to the end).
