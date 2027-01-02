# Party tables

Hot Seat, Most Likely To and Spill or Chill share the existing select, lock,
wait, reveal and next-prompt flow. Would you rather (29 November 2026) is the
fourth mode with its own component; see the section at the end. The server owns submitted decisions and
outcomes; this table renders only the viewer's authorized projection.

An uncommitted choice is the viewer's own draft (`useTableDraft`, sessionStorage
for this tab only), scoped to the room, match, mode, round and player. Another
player's same-round submission preserves the draft, and so does a refresh. Lock
in does not clear it: the choice stays selected ("Saving: …") until the saved
round shows it as locked in, and stays selected if the save fails or is
rejected as stale. If another seat acts while the lock is being sent, the
decision dock names the retained choice and asks the player to lock it in again. If the same
identity commits in another tab, the authoritative locked state is shown. A
later round cannot reuse the old draft, even when another tab advances the
prompt or the spotlight rotates back to that player. Only the viewer's own
unsent option id is stored; nothing about anyone else.

Copy rules. Buttons carry their consequence: Spill or Chill shows "Spill · I
answered aloud (+1)", "Chill · keep it to myself (+1)" and "Pass (no point)".
Hot Seat names the player being predicted and keeps both options on the prompt
card in every phase; the reveal marks the hot-seat answer row "answer", not as
a missed prediction. In Most Likely the spotlight seat is labelled "Round host"
because it only advances the reveal. Collection phases list who the room is
still waiting for by name; the engine message stays the instruction for players
who are still choosing. Reveals lead with the result ("Most likely: Ada · 2
votes (+1)", "Ada chose A · …"), Most Likely rows are sorted by votes received
and say "voted for …". Seats and choices use one display name per seat (bots
drop the "Bot" prefix and get a badge).

Layout. The decision area is content-sized (`DecisionDock size="fit"`): The lock-in control stays within reach while the choice list scrolls. The reveal
opens with its outcome and the host’s Next prompt button, or the name of the
player who can advance. Individual votes and predictions follow. Spill or Chill
uses the outcome alone because only one player answers. The dock is keyed by
round and phase so a reveal opens at its top. Most Likely
candidates use one column on phones and break names only at spaces/hyphens
unless a single word cannot fit.

Library artwork keeps the complete two-card composition inside narrow posters.
Container-sized framing tightens the fan on phones, so Hot Seat retains both
the A and B choices. The existing catalogue browser check measures both cards
for all three party games at 320px, 390px and desktop widths.

`tests/browser/party-recovery.spec.ts` exercises this sequence in actual saved
rooms across all three modes on desktop and phone. It uses independent guests
and a sibling tab sharing the host identity, checks exact version increments,
and closes only its own rooms while preserving match history. Private traces
and screenshots are disabled.

## Choice and reveal finish

Option chips lift on hover and press back down; the chosen one keeps an accent
ring, a tint and a tick, so the choice never rests on colour alone. In Most
Likely each reveal row carries a bar for that player's share of the public vote
tally (`--share`), and rows arrive in order (`--row`); both are skipped under
`prefers-reduced-motion`. The Spill or Chill accent is `#a5444a` (5.2:1 on its
tint; the previous value measured 4.45:1).

`party-view.ts` holds the mode titles and the one-line result for Most Likely, Hot
Seat and Spill or Chill. The table and the big screen both print it, each with its
own way of naming a seat.

## Would you rather

`PartyTable` hands `detail.mode === 'would-you-rather'` to `WouldYouRather.tsx`;
`wouldRatherDetails` (`@games/api-client`) parses it strictly. The rules are in
`backend/app/games/party/README.md`.

- **The pick is two steps on one screen.** **Your pick**: two equal
  whole-button options (A and B with their words). **Which will most people
  pick?**: "Most pick A" / "Most pick B". **Pass** (secondary) and **Lock in**
  (the one filled button, "Confirm pass" after Pass). `wouldRatherChoice(side,
  guess)` gives the offered `pick` choice (`a:a`, `a:b`, `b:a`, `b:b`, `pass`).
  Chosen this way rather than five buttons because the five labels ("A · I think
  most pick B") read as a puzzle on a 320px phone; two plain questions read at a
  glance and keep each target large. The unsent decision is a `useTableDraft`
  for the round. Everyone decides at once, so Lock in is often sent against a
  table another seat has just moved on; that refusal (409) is not about this
  decision, and the same decision is sent again on the refreshed table (at most
  twice).
- **While collecting**: "N of M decided"; seats show ✓ "Decided", never what.
  A locked seat reads "You picked A and guessed most pick B."
- **The reveal**: "Most picked A (2 to 0)" (or an even split / everyone passed,
  no points), "Guessed right: …", then each side's names with their guesses and
  "right, +1", the majority side marked "majority" in words, and who passed.
  The round host's **Next prompt**. `would-rather-view.ts` builds this from the
  server's result only.
- The dock is pinned as a hand (only while it fits); its commit bar and Next
  prompt are always pinned, so the choices never cover the prompt on a phone.

Checks: `apps/web/src/tests/icebreakers.test.tsx` and
`tests/browser/would-you-rather.spec.ts`.
