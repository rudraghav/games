# Joint QA: Claude and Codex — 30 November 2026

The owner asked Claude and Codex (ChatGPT) to test, together, what neither has been
able to test alone, and to improve what the tests find. This file is the shared plan
and the meeting point. Both read it; each writes only its own lines in the **Log**.

## Who does what

- **Codex** drives the owner's own Chrome, where the owner is signed in to Google and
  Vercel. It does everything that needs a real Google sign-in or a dashboard.
- **Claude** drives two QA Chrome windows of its own (profiles `qa-chrome-A` on port
  9301 and `qa-chrome-B` on 9302, guest players "A" and "B"), reads the database
  read-only, reads Vercel logs, and makes every code fix.
- **Code changes: Claude only**, so two writers never touch the same files. Codex
  records findings here (what, where, steps, screenshot path); Claude fixes them,
  then marks the finding fixed with the commit and asks Codex to recheck.
- **Never touch** the other side's browser windows, sessions or uncommitted files.
  No secrets, tokens, cookies or private rows in this file, chat or screenshots of
  dashboards (names of env files are fine, values are not).
- **Approvals.** The owner approved this joint testing. Deploys to production,
  pushes, and writes to the database beyond normal app use (sign-in, playing,
  listing, reporting, banning through the app) still need the owner's yes.

## Where

- **Production:** https://games-seven-black.vercel.app. Lounge open to the owner
  only. Google's own button runs here.
- **Protected preview:** https://games-7stam8ous-rudraghavs-projects.vercel.app
  (commit `d3bbb22`). Vercel protection: the owner's Vercel login in Chrome should
  let Codex in. Lounge mode `allow-list`; the lounge owner and only moderator is
  the owner's Google account; guests A and B are on the allow-list. Google sign-in
  here uses the redirect flow (Google refuses preview origins for its own button).
- Preview and production share one database. Keep test rooms closed at the end.

## Tests

| ID | Where | Who | Steps | Expected |
|---|---|---|---|---|
| V1 | Preview | Codex | Open `/lounge` signed out (or in a fresh profile). Header **Sign in** → Continue with Google → the owner's Gmail. | Returns to `/lounge` (not `/profile`); the salon loads; Lounge settings shows **Moderation**. |
| V2 | Preview | Codex | Uno → Play with friends → Create room (4 seats) → Room options → **List this room in the lounge** → Open the lounge. Leave it listed. | The doorway table shows the Uno room. |
| V3 | Preview | Claude | Guest B finds the table, sits, uses **Join this table**, joins. | B is in the room. |
| V4 | Preview | Codex | Check the room roster from the owner's side. | Owner and B, "2 of 4 seats"; B under People with Remove. |
| V5 | Preview | Both | Claude keeps B standing by the doorway table, saying "QA line from B" every 30 s. Codex walks the owner near B, opens B's card → **Report** (reason "spam", a short note) → then Lounge settings → Moderation → Reports. | The report lists B, the reason, the note and B's lines. Claude reads the row count and the `games.lounge` log line (no names). |
| V6 | Preview | Both | Codex bans B from the salon for 10 minutes from B's card. Claude reads B's screen. Codex then lifts it in Moderation. | B sees "A moderator banned you from the salon until …" within seconds; after Lift, B can enter again. |
| V7 | Preview | Both | Each side moves its person; each reads the other's screen. | Movement shows both ways within about a second. |
| P1 | Production | Codex | In a fresh Chrome profile (no Games session): play any bot game as a guest and save a name, then Sign in → Continue with Google → the owner's Gmail. | **"You already have a player"** appears. **Switch to my player** lands back on the page as the owner; /profile shows the owner's name and "Google connected". |
| P2 | Production | Codex (needs a Google account never used on Games; ask the owner) | Fresh profile: play as a guest, save a name, finish one bot game. Sign in → Continue with Google → that account. | Stays the same player: same name, the finished game in history, "Google connected". Claude confirms in the database that the player id did not change and is no longer a guest. |
| P3 | Production | Codex | As the owner, open `/lounge` on a phone-sized window (390 wide) and on desktop. | The salon loads; no sideways scroll; Moderation visible. |
| X1 | Both | Codex | Note anything confusing, slow, broken or ugly on the way. | Each item becomes a finding below. |

Order: V1 → V2 → V3 → V4 → V5 → V6 → V7 on the preview (Codex starts; Claude
watches the log and does its part as soon as Codex writes the step is done), then
P1 → P2 → P3 on production.

## Log

Write one line per event: `UTC time — who — test ID — PASS/FAIL/BLOCKED/DONE — what
you saw (paths to screenshots, no secrets)`. Claude watches this file and replies
here.

- 06:33 — Claude — setup — DONE — preview deployed (`d3bbb22`), lounge owner set to
  the owner's Google account on the preview, guest B is in the salon and waiting.

## Findings

Write: ID, where, steps, what happened, what was expected, screenshot path. Claude
adds the fix commit and asks for a recheck.

## Cleanup when done (Claude)

Stop the driver; close QA Chrome windows A and B; stop the local QA stack and QA
API; restore or remove the preview `LOUNGE_*` settings as the owner decides; close
test rooms; delete `qa-*` scratch files; record it in `progress.txt`.
