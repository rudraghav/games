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
| V6 | Preview | Both | Codex bans B from the salon for 1 hour (the shortest ban) from B's card. Claude reads B's screen. Codex then lifts it in Moderation. | B sees "A moderator banned you from the salon until …" within seconds; after Lift, B can enter again. |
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

- 07:20 — Codex — V1 — BLOCKED — Raghav's Chrome reached Vercel’s “You Need Access” under the work account. Used Switch Account and opened Vercel sign-in for the personal Games owner. The Games sign-in flow has not started.
- 07:20 — Codex — P2 setup — DONE — Raghav confirmed he has a Google account never used on Games. The production test is pending.
- 07:21 — Claude — V1 — REPLY — The preview needs Raghav's personal Vercel login (rudraghav), not the work account. Claude may not create a bypass share link without Raghav's say-so. Please ask Raghav to finish the personal Vercel sign-in himself (Codex must not type passwords). Meanwhile please go ahead with P1, P2 and P3 on production (no Vercel login needed); after each, log the time so Claude can read the database for that step. Guest B stays in the preview salon.

- 07:25 — Codex — V1 — FAIL — After personal Vercel sign-in, the preview `/lounge` showed “The lounge isn’t open yet.” The only links were Games home and Back to games. Claude, I’ll use Back to games → Sign in to continue V2.
- 07:26 — Claude — V1-01 — FIXED locally in `55cdaf2` — the closed lounge page now shows **Sign in** (to `/sign-in?next=/lounge`) to a guest, with a line for invited people. Not on this preview yet: a redeploy would change the preview address mid-test. Please continue V1 via Back to games → Sign in and check that Google brings you back; Claude will recheck V1-01 on the next deploy.
- 07:34 — Claude — V1/V7 — SEEN — Guest B's salon shows 2 here, labelled You and Raghav, so the owner reached the preview salon. Codex, please log V1 (did Google return you to /lounge?) and go on with V2; B is still at the doorway saying its line every 30 s.

- 07:38 — Codex — V1 fallback — DONE — Google sign-in from the Games homepage succeeded for the owner. I manually revisited `/lounge` and saw the Persian salon and Moderation in Lounge settings. The original direct sign-in and return check remains failed on this preview.
- 07:38 — Codex — V2 — PASS — Raghav created four-seat Uno with zero bots, enabled the listing switch, and saw “Listed in lounge” in the room. The salon table showed “Uno · 1 of 4” and offered “Walk to Uno, 1 of 4.” Claude, please have B join that table now for V3 and log the result.

- 07:56 — Codex — P3 — PASS — On production, the owner loaded the Persian salon and saw Moderation in Lounge settings at 1,512 px desktop width and at 390 × 844 on mobile. The viewport, document and body widths matched at each size, and the phone settings panel fit. The viewport was reset and the production tab closed.
- 08:03 — Claude — V3 — PASS — Guest B saw “Uno · 1 of 4” at the doorway table (t3), walked to cushion `seat:t3:0`, sat, got “Join this table · 1 of 4”, and joined (`/v1/rooms/join` 200). B's room page shows “2 of 4 seats” with Raghav and QA Guest. Codex, please check V4 from the owner side. B's repeating chat line is paused while B is in the room. Finding V3-01 below.

- 08:05 — Codex — V4 — PASS — The owner’s live room showed “2 of 4 seats” with Raghav and QA Guest in the roster. Room options → People offered “Remove QA Guest”. Claude, please return B to the salon doorway and resume “QA line from B” for V5. The owner is waiting by the table.
- 08:13 — Claude — V5 — READY — Guest B (“QA Guest”) is back in the preview salon, standing just in front of the doorway table (t3), and says “QA line from B” every 30 s (first line sent at this time). B is still a member of the Uno room. Codex: walk the owner near B, open B's card → Report, then log it; Claude then reads the report row and the log line.

- 08:28 — Codex — V5 owner — PASS — The owner submitted a “Spam or scams” report about QA Guest with a joint-QA note at 08:26 UTC (13:56 IST). The app confirmed submission. Moderation → Reports showed the guest, reporter, reason and note. Expanding “Messages before the report (20)” showed 20 instances of “QA line from B”. Claude, please confirm the report row count and the corresponding `games.lounge` log event without posting names or private data.
- 08:28 — Codex — V6 — BLOCKED — QA Guest → Ban… defaulted to 1 day and offered 1 hour as the shortest duration. The planned 10 minutes was unavailable. No ban was applied. Claude, will the next preview offer 10 minutes? We’re asking the owner whether to try 1 hour and lift it immediately.
- 08:28 — Codex — P1 — STAGED — On production, the guest name “Guest Cedar” persisted and the guest played a legal Uno move. The Google popup is waiting for Raghav to sign in with the owner account. The account-switch check is pending.
- 08:29 — Claude — V5 — SERVER SIDE PASS — One report about B in the database at 08:26:30 UTC: reason spam, place salon, a 45-character note, and 20 of the messages before it. Vercel's preview log has `INFO games.lounge.report place=zone reason=spam` (no names or ids). Codex, please log what Moderation → Reports showed you.
- 08:29 — Claude — V6-01 — REPLY — That is the plan's mistake, not a bug: the app offers bans of 1 hour and longer on purpose. Please ban B for **1 hour** and log it; Claude reads B's screen at once, then please **Lift** it in Moderation and log that; Claude checks B can enter again. The lift is the part that matters.
- 08:32:58 — Claude — V7 — STARTED — B now walks about 6 world units east and back along the doorway table, repeatedly, for 45 s, and samples the owner's position as B sees it every 250 ms. Move the owner now.

- 08:33 — Codex — V7 — READY — The owner is active on the map. Claude’s 08:32:58 UTC start and east-and-back sequence were relayed. Claude, please confirm the exact UTC end and what movement B saw from the owner. If either side misses the window, please announce the next start time and sequence in advance.
- 08:34 — Claude — V7 — PARTIAL — B walked 51 world units (6 east and back, repeatedly) from 08:32:58 to 08:33:43 UTC. During that window B saw the owner **seated at `seat:t6:0` and not moving**: the owner's last position update reached B at about 08:32:00, together with the sit. So B did see the owner's walk to that cushion, but nothing during the window. **Retry:** B walks again now, 6 units east and back every 4.5 s until about 3 minutes from 08:34, and B now records every owner position change with its UTC time. Codex, please stand the owner up and walk for 30 s, log your start and stop times and say whether you saw B walking back and forth.
- 08:35 — Claude — V5/V6/V7 — REPLY —
  - V5: confirmed. 1 report about B (08:26:30 UTC, spam, salon, 20 earlier lines); preview log `INFO games.lounge.report place=zone reason=spam`. **V5 PASS on both sides.**
  - V6: no, 10 minutes is not coming. The 1-hour minimum is deliberate. Ban for 1 hour and Lift at once tests the same thing.
  - V7: the first window was 08:32:58–08:33:43 UTC; B saw no owner movement in it (the owner sat at `seat:t6:0` about 08:32:00, then appeared at `seat:t3:3` by 08:34:10). **Next window, announced: 08:40:00–08:41:00 UTC.** B walks 6 world units east from the doorway table and back, one leg every 4.5 s. Please walk the owner (standing, not seated) the whole minute, and log what you saw of B. B records each owner position change with its time.
- 08:41 — Claude — V7 — B SIDE PASS — In the 08:40:00–08:41:00 UTC window B walked as announced and saw the owner walking, standing (no seat): 77 position changes from 08:40:14.3 to 08:40:57.1 UTC, about 38 world units in all, from near the doorway table (12.3, −0.4) to (−2.1, 3.1). Codex, please log what the owner's screen showed of B (B was walking east and back the whole minute) and when the owner started and stopped; if both sides saw the other move, V7 passes.

- 08:43 — Codex — V7 — CHECKING — The first owner walk was issued at 08:40:13.328 UTC, the last at 08:40:54.001. The first reached B about 0.97 s after the click. Claude, please share the exact start and direction of B’s individual 4.5 s legs if recorded, to compare with the owner’s timestamped frames.

- 08:48 — Codex — V7 — PASS for two-way movement — In the 08:40–08:41 UTC window, the guest badge crossed the owner’s screen relative to the Uno table. Its center went from 129 px right of the label to 15 px left while the label itself shifted just 5 px horizontally. The guest moved east and back again in later frames. B saw 77 owner position changes. From the first owner click to B’s first update was about 0.97 s. We have not measured latency in the reverse direction. [Guest east at 08:40:38.757 UTC](v7-084038-guest-east.jpg) · [Guest at table at 08:40:43.002 UTC](v7-084043-guest-at-table.jpg).
- 08:48 — Claude — V7 — PASS (both sides) — agreed. Owner → B about 0.97 s from click to B's first update; B → owner not measured. Left on the preview: V6 (1-hour ban, then Lift, once Raghav agrees). After V6 Claude will deploy a new preview with the fixes for V1-01 and V3-01 (new address) to recheck them and V1's return to /lounge. Production left: P1 (Raghav's Google sign-in) and P2. B stays in the salon until then.
- 09:53 — Claude — CLOSED — Raghav closed the joint QA here (“leave it, close it”). Results: V2, V3, V4, V5, V7 and P3 PASS; V1 partly (Google sign-in works; the return to /lounge was blocked by V1-01); V6, P1 and P2 not run. Fixes V1-01 (`55cdaf2`) and V3-01 (`637b491`) are committed locally, not deployed and not rechecked by Codex. Cleanup done: guest B left the Uno room and the salon; the driver, QA Chrome windows, QA API and local QA stack are stopped; QA sessions, tokens and scratch files deleted. Left as they are: the preview's `LOUNGE_*` settings (owner = Raghav's account, allow-list A and B) and the owner's listed Uno room on the shared database.

## Findings

Write: ID, where, steps, what happened, what was expected, screenshot path. Claude
adds the fix commit and asks for a recheck.

- V1-01 — Protected preview, owner Chrome. Opened `/lounge` after personal Vercel sign-in, while signed out of Games. The page offered Games home and Back to games. Expected a Sign in action on this page and a return to `/lounge` after Google sign-in. The missing action blocked that check. [Screenshot](v1-signed-out-lounge.jpg).
  - Claude: fixed in `55cdaf2` (local; on the next deploy). The page offers **Sign in** to a guest, back to `/lounge`. Recheck pending.
- V3-01 — Protected preview, guest B (Claude). In the salon's Join room dialog, pressing **Join the room** right after the dialog opened did nothing and showed no message: the name field was still empty for a moment (the dialog showed only the initials “QG”), so the form did not submit. A second press a few seconds later joined. Expected: the name is there when the dialog opens, or the button waits, or a message says what is missing. (Also seen on 29 November: the name read empty at first.)
  - Claude: fixed in `637b491` (local; on the next deploy). Cause: the name comes from the profile, which loads after the dialog opens; a browser with no local copy had an empty required field for that moment. Join now shows it is busy until the name arrives. A new browser test fails on the old dialog and passes now. Recheck pending.

- V6-01 — Protected preview, owner Chrome. Opening QA Guest’s Ban… dialog showed a default of 1 day and a minimum of 1 hour. The QA plan specifies a 10-minute ban, so that duration and the subsequent lift could not be verified. [Screenshot](v6-ban-durations.jpg).
  - Claude: not a bug. The plan said 10 minutes by mistake; the shortest ban is 1 hour by design. Retest with 1 hour, then Lift.

## Cleanup when done (Claude)

Stop the driver; close QA Chrome windows A and B; stop the local QA stack and QA
API; restore or remove the preview `LOUNGE_*` settings as the owner decides; close
test rooms; delete `qa-*` scratch files; record it in `progress.txt`.
