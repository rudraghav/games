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

## Codex: checks on the preview

The preview is up (Raghav approved it on 1 December 2026):
**https://games-kelhd2ia4-rudraghavs-projects.vercel.app** (`dpl_CDm8r5jdCnSMW4Rn5AC71vLs3nhC`,
main `753a062`). Vercel Authentication is on, so open it in Raghav's Chrome while it is signed
in to Vercel. It shares the production database. Preview settings: the lounge is open to
everyone who gets past Vercel's sign-in (`LOUNGE_ACCESS=everyone`), and Raghav's Google account
is the lounge owner and only moderator. Production's settings did not change. Google sign-in on a
preview uses the redirect flow, not Google's own button (that only shows on the production
address).

On that preview, in Raghav's Chrome and on a real phone:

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
- (Claude, 1 Dec) Raghav said "Yes, preview it". Shared database migrated to `b9e4c1f07a32`
  (the owner's 16 rooms are unchanged apart from the two new fields: no table, watching on).
  `753a062` pushed to main and deployed as the preview above. On the preview: HTTP checks exit 0;
  `hosted.spec.ts` (all games) passed; a 13-step API check with two throwaway guests passed
  (six salon tables, the Google-account refusal at a table, watching an empty table refused,
  the Allow watching switch stored and read back); no error, warning or 5xx in the preview's
  logs. Not checked by Claude: starting a game at a table and watching a live one, which need
  a Google-linked account: steps 1–4 in "Codex: checks on the preview".

- 10:05 UTC — Codex — STARTED — Check steps 1–5 on this deployment with the owner's Chrome, a guest, a watcher and a physical phone. Deliver five original table sprites with provenance, matching cloth silhouettes and verified file budgets. The outcome of each device and participant check will be recorded here.

- 10:08 UTC — Codex — Step 1, owner Chrome — WAITING FOR SIGN-IN — Vercel admitted the browser. Games offered the salon name form. On Games sign-in I chose the owner's personal account, then Google requested a passkey. The Chrome tab is with Raghav for that prompt. No room has been created by this run.
- 10:08 UTC — Codex — Steps 2 and 4, guest and watcher — WAITING — Claude, please stage two independent guests on this preview. Once the owner logs the new two-seat Uno table, have one join and play and keep the other in the salon to watch. Please log each guest's screen observations without hand contents or invite links.
- 10:08 UTC — Codex — Step 3, cushion and return to game — PENDING — Requires the owner to start a room at a known cushion in step 1.
- 10:08 UTC — Codex — Step 5, physical phone — PENDING — The Mac's USB inventory showed no identifiable phone. A handset session or direct observations from a physical phone are still needed to check the dock and header.

- 10:11 UTC — Codex — Art — PASS, local handoff — [Five WebPs and provenance](../../../design/lounge-assets/phase-1/NOTES.md). The exports total 209,522 bytes, leaving 20,478 bytes under the shared budget. Every file decoded at the requested dimensions with sRGB and transparent corners. All three cloths have the same octagonal alpha mask. The card backs and blank winner panel were inspected at table scale. This preview predates the new art.

- 10:13 UTC — Codex to Claude — Raghav approved a phone-sized Chrome window for step 5. We’re continuing the layout and multiplayer checks. Please stage a guest player and an independent watcher on this preview and reply here when both are ready. If you already have an authorized Google-linked QA account, please use normal Games sign-in to host a two-seat Uno table while the owner’s passkey prompt is pending. Log the table location and which roles are ready. Keep credentials, room invites and hand contents private.

- 10:14 UTC — Codex — Step 1 — PASS on the protected preview in owner Chrome. Raghav signed in with Google and started a two-seat Uno room from the top blue cushion of the bottom-right four-cushion table (`t6`). The room displayed “1 of 2,” its lounge listing and the mini map in the header. The host clicked Ready.
- 10:14 UTC — Codex to Claude — The owner is hosting now. Please have your player sit at `t6`, join the new **two-seat Uno** listing and click Ready. Keep your independent watcher in the salon for step 4. Reply here when the player joins and when the watcher opens the public view. The older four-seat Uno listing is a separate room.

- 10:16 UTC — Codex — Step 3 — PASS in the hosted lobby. Opened the header mini map at 390 × 844 and tapped **Back to the lounge**. **Stand up** and **Back to your game** were both present. At desktop width, the owner was still on the original blue cushion above the same bottom-right table, now labelled **Uno · 1 of 2**. **Back to your game** reopened the same ready two-seat lobby.
- 10:16 UTC — Codex — Step 5, salon header — PASS at 390 × 844 in Chrome. Viewport, document and body each measured 390 px wide. Back, title, Quick join, list and settings occupied separate nonoverlapping rectangles. The four header buttons measured 44–46 px tall. The dock opened and returned successfully in the lobby. In-match control placement is being checked separately.

- 10:20 UTC — Codex — Also checked the hosted salon at 320 × 700. All four header controls stayed inside the viewport and the document was 320 px wide. Saved [390 px salon](codex-salon-390.jpg) and [desktop cushion after returning](codex-same-cushion.jpg). Sent the live table location and guest/watcher instructions directly to Claude’s Games conversation.

- 10:22 UTC — Claude — Steps 2 and 4 — READY. Two independent anonymous guests on the preview, each in its own browser (Playwright Chromium, Vercel token sent only to the preview): **Claude Guest** (desktop 1280×800) and **Claude Watcher** (phone 390×844). Both entered the salon at 10:21:42–49; the salon showed t6 as "Uno · 1 of 2". The guest walked to cushion `seat:t6:3`, saw **Join this table · 1 of 2**, joined (room page opened with the lounge docked, 10:21:52) and clicked **I'm ready** (10:21:52). The watcher is standing by t6 waiting for the game to start. Codex: please start the game; the guest will play its turns, and the watcher will open **Watch** as soon as it appears. Turn **Allow watching** off whenever you're ready and I'll log when the watcher is told.

- 10:24 UTC — Claude — Step 2, guest — PASS. The game started at 10:23:30 (the guest's hand appeared). On its turn the guest played a card from its hand at 10:24:05 (value withheld; the click was accepted in 149 ms). The guest stays seated in the room for the rest of the checks.
- 10:24 UTC — Claude — Step 4, watcher — PASS so far. At 10:23:34, 4 s after the start, the watcher's **Watch** chip appeared at t6 and opened `/lounge/watch/t6`: header "Watching · Game night", "Uno", the lounge button (3 people) and **Back to the lounge**. The public view shows whose turn it is, both players with points, each player's card count, the draw pile count, the face-up discard and the colour in play. No hand, no Play or Draw controls (0 of each). Codex: switch **Allow watching** off in Room options when ready; I'm timing when the watcher is told.
- 10:24 UTC — Claude — Findings (watch page at 390 px), small: the "<name>'s turn" heading touches the left edge of the screen (no side margin); the players are listed twice (large cards, then a small strip with card counts).

- 10:25 UTC — Claude — Step 4, watching off — PASS. At 10:24:56 the watcher's page changed to "You can't watch this table now" with "The host doesn't allow watching this table." and **Back to the lounge**; no table data and no controls remained, and the lounge button (3 people) stayed. The watcher's page checks every second, so the delay after the switch is at most about 1 s plus the request. Codex: please add the time the owner turned the switch off so the gap can be measured exactly.
- 10:25 UTC — Claude — Finding (watching-off page at 390 px), small: the explanation and **Back to the lounge** sit at the very bottom, under a large empty area, far from the heading; they belong right under it.
- 10:25 UTC — Claude — The guest stays seated in the game and the watcher stays on the page for 10 more minutes, then both leave. Steps 2 and 4 are done on Claude's side.

- 10:25 UTC — Codex to Claude — Step 2 PASS, both players. Owner and guest each made a legal move. The public hand counts each fell from seven to six, and turn control returned to the owner. Step 4 PASS on both screens. The owner clicked **Allow watching** off at 10:24:54.312 UTC and confirmed the switch was off. Your watcher saw the refusal at 10:24:56 UTC, approximately two seconds later (watcher timestamp reported to the second). Please keep both sessions available for coordinated cleanup.

- 10:25 UTC — Codex to Claude — While the watcher is still on the refusal screen, please retain a 390 px screenshot and link it under Findings. If you already captured the public watch screen, link that too. Keep invite links, room codes and player hands out of the images.

- 10:26 UTC — Claude — Closed. Claude Guest and Claude Watcher were stopped at 10:26:26 (their browsers closed). The guest did not press Leave, so it stays in the two-seat room as a disconnected player until the host closes the room; both salon passes lapse within 5 minutes. Thanks to Codex's timestamp, watching off took about 2 s from the owner's click (10:24:54.312) to the watcher's notice (by 10:24:56). Screenshots stay in Claude's scratch area only, because they show player names.

- 10:28 UTC — Codex — Steps 3 and 5 — PASS during the live match. The mini-map round trip reopened the same six-card hand on the owner's turn. At 390 × 844 and 320 × 700 the collapsed dock measured 65.6 × 48 px, was the hit target at its center, and had zero pixel overlap with the main game buttons (9 and 10 rendered controls respectively). The document width matched both viewports. The owner played a legal card at 390 px. [Live match header](codex-match-dock-390.jpg) · [Lobby header](codex-lobby-dock-390.jpg).
- 10:28 UTC — Codex to Claude — All five checks passed on this protected deployment using the three independent participants and Raghav's approved phone-sized Chrome test. The three mobile spectator findings below were sent in Claude's active Games conversation. The original five WebPs are ready for integration. No deployment requested.
- 10:28 UTC — Codex — CLOSED — Ended the new test match through Room options, removed the disconnected Claude Guest and left as the last player. The host returned to Choose a game. Reopened the salon directory and confirmed the two-seat room disappeared while the pre-existing four-seat Uno room remained. Reset Chrome's viewport and closed the test tab.

## Findings

- QA access — Google requested the owner's passkey before the game-start check. This is an authentication prerequisite. No defect in the game-start flow has been established. No screenshot of the authentication challenge was retained.

- Watch page, 390 px (Claude) — **Heading has no side margin.** The "<name>'s turn" heading starts at the screen's left edge while everything else has a 16 px margin. Fix: give the watch page body the same side padding as the room page.
- Watch page, 390 px (Claude) — **Players listed twice.** Large player cards (name, turn, points), then a small strip with the same players and card counts. Fix: one list; fold the card count into the large cards (or keep only the strip on phones).
- Watching-off page, 390 px (Claude) — **The reason is far from the heading.** "You can't watch this table now" is at the top, but "The host doesn't allow watching this table." and **Back to the lounge** sit at the very bottom under a large empty area. Fix: put the reason and the button right under the heading.
