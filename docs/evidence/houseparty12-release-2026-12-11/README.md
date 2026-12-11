# House party release 12 — 11 December 2026

The owner said "Ship it". This release carries one commit (`f815226`) with one change for the
salon:

- **Codex's painted camera.** After release 11, Codex painted a camera into the empty last cell of
  the emote badge sheet. The reactions tray's **Group photo** button shows it in place of the drawn
  icon, and the photo call's bubble ("is taking a group photo") leads with it, like the other
  emotes. The countdown card and the list view keep their small line icon.

The build log is the [wave A log](../lounge-house-party-wave-a/README.md). The lounge's access
setting in production is unchanged: it opens to the owner only. So in production only the owner
can see the camera for now.

## Release

- Application commit `f8152263ca55f7c839aa852482a660d79e619b32`, pushed to `main`
  (`4a36796..f815226`), author and committer rudraghav.
- **No migration.** Production's Alembic head was already `63889283cab3`, the same as the code's.
- No server change, no new route and no new dependency. One image changed:
  `apps/web/public/lounge/emote-badges.webp`, 21,828 bytes (194 bytes smaller than before).
- One production deployment, `dpl_DUQFd7quTgEgsxDUnrCiaoB73Zhn`, READY in bom1 and aliased to
  https://games-seven-black.vercel.app. `release.py inspect`: all checks true.
- The push used the personal `rudraghav` login from `gh` for that one command, as before.
- Codex's uncommitted `progress.txt` notes were set aside for the start step and the deploy, and
  restored byte for byte (SHA-256 equal).

## Local checks before release

- verify frontend, backend, contracts, tooling, multiplayer and migrations PASSED on this code in
  one run (`verify-3b9c9a8e592b48728760668b5c29f932`; selected checks
  `verify-f737b57c5dde4a1bb9a2a9ab6f804690`): 862 unit tests in 92 files and the production build;
  9,384 backend tests; 544 multiplayer tests; migrations (7 passed, 1 skipped). Budgets: lounge lazy
  JavaScript 175.1 KB of 260 KB, textures 1,001.3 KB of 1,024 KB, the other routes' first loads
  within 0.6 KB of their baselines.
- Browser, both projects, the whole suites on the local web (3217) and API (8217), without the
  guestbook and stand tests:
  - desktop: 310 passed and 64 skipped, with no failures (42.8 minutes);
  - phone: 348 passed, 25 skipped and **1 failed** (48.0 minutes).
- The phone failure was `salon-tables.spec.ts`, "bluff sits in the Persian salon at phone and
  desktop widths". The test plays one card at a Bluff table with three bots, then waits up to
  45 seconds for a face-down pile. In this run a bot called bluff at once, so the pile turned face
  up and the game waited for the player to press **Continue**, which the test never does. It passed
  when run again on its own (6.1 seconds). This release does not touch room tables; the test should
  press **Continue** after a reveal.
- Follow-up the same day, after this release: the test now presses **Continue** when a called
  bluff waits on its player, and plays one card when the next round waits on it. See the
  `progress.txt` entry "the Bluff salon test presses Continue after a called bluff".
- The local API on port 8217 runs older code without the guestbook, so the guestbook test and the
  stand test ran on a second local API with this code (port 8218) and a production build on 3218:
  desktop and phone, 4 passed (16.5 seconds).
- Earlier the same day, the tray test and the photo booth test, both now checking the camera's
  cell, passed on desktop and phone (4 of 4). At 320 px wide nothing scrolls sideways and
  **Group photo** is 65 × 66 px.
- The 50-person frame-rate test was not run again for this release. It last passed in the stand
  and crackle round (median 60 fps on desktop and phone).

## Live checks

- `check_hosted_http.mjs`: exit 0 (118 × 200, the expected 401 for `/me` and four 404s for
  `/design`, `/design/deal`, `/design/midgame` and `/api/dev-session`); 38 games, 34 with bots.
- `hosted.spec.ts` (desktop): passed in 2.4 minutes.
- Production serves `/lounge/emote-badges.webp` byte for byte as committed: image/webp,
  21,828 bytes, SHA-256 equal (`7a1b94db…`).
- Logs from the release start (14:27:21 UTC) to 14:33:07 UTC: 0 runtime errors, fatals or
  warnings, and 0 requests with a 5xx status. QA readback: the test room closed, 0 active
  memberships.
- The runtime fingerprint after equals before (6,631 files). The owner records equal before,
  with the Alembic head still `63889283cab3`.

## Known limits

- Nobody has seen the camera in production, because only the owner can enter the lounge there.
  The owner can open the salon, open the reactions tray (the smile button in the chat bar) and see
  the camera on **Group photo**. Tapping it shows the camera on "is taking a group photo" too.
- The photo booth's real-phone checks (**Save picture** on an iPhone, **Share** to a chat app) and
  listening to the fire's crackle are set aside at the owner's word.
- The Bluff salon test still does not press **Continue** after a reveal, so it can fail again when
  a bot calls bluff on the first play.
