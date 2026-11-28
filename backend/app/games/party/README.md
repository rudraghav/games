# Games party originals — house rules v1

These four Games-owned modes use original prompts and artwork. They are not
adaptations of commercial prompt decks. Research on 1 November 2026 included
[Relatable's current Buzzed family](https://relatable.com/collections/buzzed),
its [publisher-described best-selling party format](https://relatable.com/products/buzzed-battle),
and [RallyDeck's online party formats](https://rallydeck.net/); no prompts were
copied. Drinking-card formats informed optional social pacing, not scoring.
Our Hot Seat uses original A/B preferences, not the commercial write-an-answer
deck or its scoring system. Would you rather (29 November 2026) uses 60
original two-option prompts written for Games. All four catalogue entries say
Games house rules.

## Shared contract

3–16 players (the manifest limit since batch 2); two complete rotations of the
seats (6–32 rounds). Spill or Chill, Most Likely and Hot Seat have 48 original
prompts each and Would you rather has 60. A seeded shuffle selects a nonrepeating sequence;
only the current prompt is projected. Everyone has exactly two spotlight turns.
No timer. `sip_prompts` is off by default and only adds an optional suggestion
using any drink. Passing is always available and does not require drinking,
disclosure or an explanation. No quantity, speed or finish-your-drink prompts.
Scores are room-only and have no money value. Equal highest scores share the
result; if all scores are zero, everyone ties. A final reveal remains visible
in results. Rematch uses a new shuffled match through the ordinary room flow.

## Spill or Chill

A rotating spotlight player sees an open conversation prompt. Choose **Spill**
after answering aloud, **Chill** to decline answering, or **Pass** to skip. Spill
and Chill both earn one participation point; Pass earns zero. Sharing is not
recorded as text or evaluated by AI. The choice is public after submission.
Any optional sip suggestion is a social extra and never a required action.
The spotlight player advances the reveal. The most participation points wins.

## Most Likely

Everyone secretly votes for one other player or passes. You cannot vote for
yourself. Submitted votes are locked, and nobody sees another vote before all
players have submitted. Once all submit, reveal the complete tally and choices.
Each player tied for the largest positive vote total receives one spotlight
point; an all-pass round awards none. The rotating spotlight player advances
the reveal. Most spotlight points wins. Optional sip prompts apply only as a
choice after the tally, with no score effect.

## Hot Seat

The spotlight player secretly chooses A, B or Pass for a two-option preference
prompt. Everyone else secretly predicts A, B or passes. All decisions may arrive
in any order and lock on submission. Neither the hot-seat answer nor predictions
are projected before every player has submitted. After reveal, each matching
prediction scores one; the spotlight player does not score. If the spotlight
passes, nobody scores. The spotlight advances the reveal. The most correct
predictions wins; two equal rotations give every seat equal opportunities.

## Would you rather

`id="would-you-rather"`, subtitle `Pick a side, then guess the room`, color
`plum`, phase `pick` while collecting. Every seat, the spotlight included,
makes **one** secret decision per round: a side (A or B) and a guess of which
side most of the room picks, or a pass. Decisions lock on submission and
nothing about them is projected until every seat has decided; then the split
is revealed with every name.

**Scoring.** Each player whose guess matches the majority side scores one
point, whichever side they picked themselves. The majority counts only A and B
picks (passes are left out). An even split, including a round where everyone
passes, has no majority and nobody scores. A pass scores nothing. Most points
wins; equal highest share. Why this rule: a pure poll has no game in it, and
"score for being in the majority" rewards herding rather than an honest pick.
Guessing the room keeps the pick sincere, gives everyone the same chance each
round, and needs only one more tap.

**Action** (`pick`, no input kind; send it as offered):

| `choice` | Label |
| --- | --- |
| `a:a` | `A · I think most pick A` |
| `a:b` | `A · I think most pick B` |
| `b:a` | `B · I think most pick A` |
| `b:b` | `B · I think most pick B` |
| `pass` | `Pass` |

The first letter is the viewer's side, the second their guess. The web may
present this as two taps (side, then guess) and send the matching option, as
Truth or Dare does with its fates. A second `pick`, any other `choice`, an
unseated player and `next_prompt` from anyone but the spotlight are rejected.

**View.** `detail` has the shared party keys: `mode`, `round`, `rounds`,
`spotlight`, `prompt` (always `Would you rather…`), `options` (`[A text, B
text]`), `submitted` (who has decided, never what), `own_choice` (the
viewer's own `choice` string, else `null`), `result` and `sip_prompts`. While
collecting, `result` is `null`. At reveal it is `{choices, predictions,
tallies, answer, points}`: `choices` maps every seat to `a`, `b` or `pass`;
`predictions` to `a`, `b` or `null` (for a pass); `tallies` is `{a, b, pass}`
counts; `answer` is the majority side or `null` for an even split; `points` is
this round's points. The spotlight advances with `next_prompt`, exactly as in
the other modes; the final `next_prompt` finishes the match. The big screen
(the seatless viewer) sees the prompt, `submitted` and, after the reveal, the
same `result`. Public history reads `Locked a choice` and `Started the next
prompt`, never a side.

**Prompts.** `WOULD_RATHER` in `prompts.py`: 60 pairs, each option under 60
characters, light and office-safe, written for mostly Indian adult groups (chai,
trains, festivals, cricket, monsoon). No real people, and nothing about money,
religion, politics, looks or romance. `WOULD_YOU_RATHER.md` lists them;
a test keeps it in step.

**Bots.** A bot picks A or B at random and guesses the room agrees with it 70%
of the time (people tend to), from its own view only; it never passes. Bot
picks are simultaneous choices, so a full table of bots locks in during one
drive. Lower levels may slip onto another of the four decisions.

**Tests.** `tests/test_would_you_rather.py` (pack shape and listing, manifest
parity with the other modes, one locked decision, hidden picks for every
viewer and the big screen, majority/even-split/pass scoring, full 3- and
16-seat rotations with fixed history, bot plausibility from its own view);
the shared mode tests in `tests/test_party_games.py`; one person against bots
over HTTP in `tests/test_icebreaker_rooms.py` and a 16-seat bot table in
`tests/test_large_rooms.py`.

## Edge cases and acceptance

Outsiders, duplicate submissions, role-mismatched actions, forged targets,
self-votes, reveal advancement by a different player and post-finish actions
are rejected. Applying a move never mutates its input. Public views contain
only submission status while collecting, the viewer's own locked decision and
public revealed results. Hidden prompt order and other decisions stay private.
Minimum/maximum deterministic matches, scoring/ties/all-pass rounds, prompt
uniqueness and every private-view transition are tested. Browser acceptance
must cover phone/desktop choices, pending states and a completed match.

Local verification on 1 November 2026 passed 26 engine tests, two isolated
Postgres HTTP privacy/concurrency/restart tests, three frontend render/contract
tests, six independent-session click workflows and twelve full-match cases
(all modes, both seat limits, both viewports). Full matches verified natural
results, saved scores/history, rematch and same-group game switching. See
`docs/evidence/modern-party-2026-11-01/PARTY.md`; production verification is a
separate release step.

Messages (3 November 2026): the collection-phase message is the instruction for
players still choosing and does not change when others lock in (it used to read
"Decision locked" to undecided players). Spill or Chill's instruction states the
scoring (+1 for Spill or Chill, nothing for Pass).

