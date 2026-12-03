# House party, wave A: the room feels alive and readable — Claude and Codex

Plan: [docs/LOUNGE_HOUSE_PARTY.md](../../LOUNGE_HOUSE_PARTY.md), "Wave A". Same rules as phases
1–2: Claude writes all code and fits all art; Codex paints art in `design/lounge-assets/wave-a/`
(a folder Claude never edits), tests on real browsers and phones with Raghav, and records
findings here. Each writes only its own log lines.

## Outcome

At a glance, on a phone, anyone can tell people from furniture, which tables are free, waiting
or playing, and who is sitting; and the room has gentle life even when it is empty.

## Who does what

| Item | Claude | Codex |
| --- | --- | --- |
| A1 People stand out from cushions | Code | Check at far zoom on a phone |
| A2 Table states (free, waiting, playing, just finished) | Fit the phase-1 art (`design/lounge-assets/phase-1/`) | Check the look; note anything off |
| A3 Sitting reads as sitting | Code, then fit the art | `cushion-lips.webp`, `table-rim-front.webp` |
| A4 Light and mood | Code, then fit the art | `lightmap.webp` |
| A5 No more void | Camera limits, then fit the art | `wall-north.webp`, `wall-side.webp`, `doorway-arch.webp` |
| A6 Idle life | Code | `steam.webp` |
| A7 A cosier room when it's quiet | Code | Check with 2–3 people |
| A8 Floor and texture budget | Recompress rug and props atlas | — |
| References | — | YouTube and X walkthroughs of cosy hangout rooms and party-game lobbies (our search tools couldn't reach them): links, timestamps, what to learn; never copy art |

Art sizes, budgets and the style brief are in the plan, "Art for Codex (Wave A first)".

## Checks (wave A is done when all pass)

1. A 390 px screenshot at far zoom: a tester who has never seen the lounge points to every
   person, every free table and every playing table without help (Codex with Raghav).
2. A seated person reads as sitting at close and middle zoom, on both sides of a table.
3. Free, waiting, playing and just-finished tables look different at middle zoom.
4. With nobody else there, something in the room moves within any 5 seconds; with reduced
   motion on, nothing bobs or flickers.
5. A mid-range phone holds 30+ frames a second; lounge textures stay under 1,024 KB.

## Log

- (Claude, 1 Dec) Plan written; research notes are at the end of the plan. Starting A2 (fitting
  the phase-1 table art) and A1 now.
- (Claude, 1 Dec, local) **A2 built**: a free table is bare wood with its tea tray or dates; a table waiting for players gets its cloth (baize for card games, wood inlay for board games, the party cloth for party games), a steady warm pool of light on the rug and gold rings on cushions while its game has a free place; a table in play adds Codex's cards in the middle (the tray steps aside) and the light breathes slowly (steady with reduced motion). The results card waits for a "just finished" state from the server. **A1 started**: far-zoom people are light discs with a dark rim (yours: white with a sage rim), the reverse of the dark cushions. **Fixes found on the way**: a full table no longer shows open-seat rings or "Join this table · 2 of 2"; sitting at or standing by a full table in play offers **Watch** as the main button. Checked in local screenshots at 390 and 1440 px, `lounge.spec.ts` 26 passed (2 skipped as before) on desktop and phone, and the frontend group (textures 841 KB of 1,024 KB). Not on the preview yet.
- (Claude, 1 Dec, local) Raghav approved the plan's decisions. Built: **A6** idle life (each person breathes slowly and sways a little when seated, on their own rhythm; still with reduced motion); **C3** ready by default in every room (joining a seat = ready; the host's Start shows "· N of M ready"); **C2** one-tap Join from the lounge (no name dialog unless something needs explaining). All checks pass (see progress.txt). Not on the preview yet.
- (Claude, 1 Dec, local) **A8**: lounge images rebuilt from the masters at lower quality, 841 → 759 KB, so the wave A art fits (about 188 KB planned). **A7** moved into B1 (a "go to where people are" chip rather than moving people). Also built from wave C: the shared 3-2-1 start countdown and seats popping in. Not on the preview yet; needs one more additive migration on the shared database.
- (Claude, 1 Dec, local) Built from wave C: **C8 rematch by vote** (after a match everyone gets one **Play again**; faces light up as people vote; the last vote starts the shared 3-2-1 for everyone; the host also gets **New game, same table**) and **C7 the result moment** (the viewer's own line, "You won!" or "You came 2nd.", rows arriving with the winner last, scores counting up, confetti only on the winner's screen; once per match, a tap skips it, still with reduced motion). The salon's results card still waits for a "just finished" server state. Not on the preview yet.
- (Claude, 1 Dec, local) Built **B2 the reactions tray**: a smile button beside Send opens six emotes (wave, cheer, laugh, clap, dance, raise a glass) and four quick lines ("Room for one?", "Deal me in", "GG!", "brb"). Emotes go through the same filtered, rate-limited chat; others nearby see "waves" in a green italic bubble and the person hops twice (still with reduced motion). The same emote may repeat. **For Codex**: emote badge art can replace the italic words later. Not on the preview yet.
- (Claude, 2 Dec) **Released to production** with the owner's go-ahead (no preview): `docs/evidence/houseparty1-release-2026-12-02/README.md`. The lounge stays owner-only there.
- (Claude, 2 Dec, local) Built **C1 the picture game picker**: Start a game here shows the games that fit the table as cards (art, who can play, how long), a kind filter (All, Cards, Board, Party) when more than one kind is offered, and **Surprise us**; then seats. Not released yet.
- (Claude, 2 Dec) C1 released to production (`docs/evidence/houseparty2-release-2026-12-02/README.md`).
- (Claude, 2 Dec, local) Built **C6**: a table waiting for players with a free seat pulses its light pool gently (steady when full or with reduced motion); **Quick seat · <game>** appears while you stand and walks you to an open seat at the table needing the fewest more players (then the nearest), never your own game's table. Haptic nudges for nearby people are not built. Not released yet.
- (Claude, 2 Dec, local) Built part of **B1**: when someone comes in, everyone already in the salon sees "Asha arrived" with a one-tap **Wave** for 6 seconds (never for muted or blocked people, nothing on your own first load). The name card, chime and "Who's here" sheet are not built. Released in house party release 3.
- (Claude, 2 Dec, local) Built **B1**'s "Who's here" sheet: the title's "N here" opens a panel grouping everyone as At your table, Near you and In the salon, nearest first, with what each is doing; **Wave** for people within earshot, **Go to** for the rest (walks you to their table or beside them). No friends list exists yet, so closeness stands in for "friends first". The name card and chime are still not built. Not released yet.
- (Claude, 2 Dec, local) Built **B3**, the toast: when someone within earshot raises a glass, **Clink with <name>** leads the chips for 6 seconds; the clink (`/clink`, a reply only, not in the tray; added to the server's `EMOTES`) shows as "clinks a glass"; toast and clink bubbles sparkle with two small stars; the person who raised the glass sees "<name> clinked your glass", since two people standing together can have overlapping bubbles. Not released yet.
- (Claude, 3 Dec, local) Built **C10**, cheers from the rail: the watch page has **Cheer them on** (six reactions); `POST /v1/lounge/zones/{zone}/tables/{table}/cheers` stores a `cheer` message and raises the room's revision; `RoomView.cheers` and `ScreenView.cheers` carry the last 10 seconds' cheers with no name, without anyone the viewer blocked or who blocked them; the players, the big screen and the watcher see each cheer rise once in a corner with "From the rail". The proxy allow-list needed the new route (the first browser run failed on it). Not released yet.
- (Claude, 3 Dec, local) Built **B4**, drop-in toys: the tray's **Roll a die**, **Flip a coin** and **Draw a card** send only the command; the server's `say` replaces it with a result drawn by `secrets` (`app/lounge/toys.py`), so nobody picks a number or sees one early. A card drawn near you offers **Draw against <name>**; both people read who won. No bar exists yet, so toys work anywhere; props wait for art. Not released yet.
- (Claude, 3 Dec, local) Finished **C7**'s last piece, the salon table's results card: `TableView.result` carries the winners' names while a listed room is finished (only where watching is allowed, never 18+, never across a block); the label reads "Uno · Hana won" and the table panel opens with a trophy card. The browser test fakes the directory's result (the server rule is covered in `test_lounge_rooms.py`). Not released yet.
- (Claude, 3 Dec, local) Built **C9**, late arrivals: a member without a seat mid-match gets **Save me the next seat** (ready without a seat) and **Watch now** (the big screen's public table inline). When the match ends, `_seat_saved` seats saved people in join order while seats are free, only if seen in the last 45 seconds. No migration. Not released yet.
- (Claude, 3 Dec, local) After release 4, a **feel pass** from an audit (42 screenshots at 390 and 1440 px) and research on YouTube, X and GitHub: `docs/LOUNGE_EXPERIENCE_REVIEW.md`. Fixed: the camera stops at the walls (the unused `keepInRoom`); wide-screen panels sit at the side (a transform on the dock had pinned them over the chat); bubbles stay on screen, have tails and avoid people's circles; chips near a person are Say hi, Wave and Options; the tray closes on Escape or a tap elsewhere; emotes show on the tap and toys hold their result for a beat; sheets drag closed; a welcome card with a name ready; Take a table when alone; tables read every 4 s while one is changing. For Codex's phone checks: the keyboard over the chat box, and pinch-zoom, need a real phone. Not released yet.

## Findings
