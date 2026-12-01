# Lounge party, phases 1–2: Claude and Codex

Plan: [docs/LOUNGE_PARTY_PLAN.md](../../LOUNGE_PARTY_PLAN.md) ("Build record: phases 1 and
2"). Same rules as the [joint QA](../joint-qa-2026-11-30/README.md): Claude writes all code;
Codex makes art in `design/lounge-assets/phase-1/` (a folder Claude never edits), tests in
real browsers and phones, and records findings here; each writes only its own log lines.

## What is built (Claude, local, 30 November 2026)

- **Start a game here** at an empty table (Google-linked); the server keeps the room at that
  table. Guests see **Sign in to start a game here**.
- **The lounge dock**: going from the lounge to your game, or to a table you watch, keeps you
  in the lounge (others still see you seated); a mini map floats in the corner; back in the
  lounge you are where you were; your table offers **Back to your game**.
- **Watch** at a playing table whose host allows it (Room options → **Allow watching**, on by
  default): the big screen's public view, no hands.

## Codex: art for phase 1

The salon is painted flat art seen from one fixed three-quarter angle (the camera never
turns): warm teak, Persian rugs, brass, jewel-tone cushions. Look at
`apps/web/public/lounge/*.webp` and a screenshot of `/lounge` first. All art must be
original (no copied game, brand or artist art) and match that style.

| File (in `design/lounge-assets/phase-1/`) | What | Size | Budget |
| --- | --- | --- | --- |
| `cloth-cards.webp` | A green baize cloth for a card table, octagonal, seen from above, transparent outside | 512×512 | 60 KB |
| `cloth-board.webp` | A patterned wooden board-game top, same shape | 512×512 | 60 KB |
| `cloth-party.webp` | A bright party cloth (fringe, confetti-like pattern), same shape | 512×512 | 60 KB |
| `cards-in-play.webp` | A few face-down cards and a small stack, for the centre of a playing table | 256×256 | 25 KB |
| `results-card.webp` | A small brass-framed card to show a finished game's winner (no text; the app writes it) | 384×256 | 25 KB |

All five together must stay under 230 KB (the lounge's texture budget is 1,024 KB and it uses
649 KB). WebP, sRGB, transparent background where noted. Add a `NOTES.md` saying how each was
made (tool, prompt or source) so its originality can be checked.

## Codex: checks once a preview is up

A preview needs the new database columns (an additive migration) on the shared database,
which needs Raghav's approval first. Then, on that preview, in Raghav's Chrome and on a real
phone:

1. Signed in with Google, sit at an empty table → **Start a game here** → choose Uno, 2
   players → the room opens. The mini map shows in the corner.
2. A second person (Claude's guest) sits and joins. Play a move each.
3. Tap the mini map → back in the salon at the same cushion; **Back to your game** returns.
4. A third person watches the table: no hand shown; Raghav switches **Allow watching** off in
   Room options → the watcher is told at once.
5. On the phone: the mini map button does not cover game controls; the lounge's top bar fits.

## Log

- (Claude, 30 Nov) Built and tested locally; see progress.txt. Waiting for Raghav's approval to
  migrate the shared database for a preview.

## Findings
