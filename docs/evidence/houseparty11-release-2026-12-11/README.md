# House party release 11 — 11 December 2026

The owner said "Ship them now". This release carries one commit (`8f58ee6`) with three things for
the salon:

- **The photo booth (house-party B9).** The reactions tray's **Group photo** calls a photo.
  Everyone within earshot who heard the call gets **Get in <name>'s photo** for 12 seconds
  (**Step out**, or **Cancel** for the caller). Then each person in it gets a picture in Codex's
  frame with everyone's names and the date, to save as a JPEG, or to share where the device can
  share files. Each device draws its own picture: only people who got in, at most eight, never
  anyone blocked either way or muted. The picture never reaches the server.
- **Codex's guestbook stand (B8)**, against the east wall by the door. A tap opens the guestbook,
  and its page glints once someone you can see signed today.
- **Codex's fire crackle (B5).** With game sounds on, the fire crackles, full on the hearth
  cushions and fading to silence 10 units away.

The build log is the [wave A log](../lounge-house-party-wave-a/README.md). The lounge's access
setting in production is unchanged: it opens to the owner only. So in production only the owner
can use these for now.

## Release

- Application commit `8f58ee6a5663f967a0610abcd62baa89d68df559`, pushed to `main`
  (`9b4a2b7..8f58ee6`), author and committer rudraghav.
- **No migration.** Production's Alembic head was already `63889283cab3`, the same as the code's.
- API: no new route and no new dependency. The only server change is in chat: `/photo` is an emote,
  and a photo answer (`/join-photo <id>`, `/leave-photo <id>`) is not refused for repeating the last
  words. The photo booth adds no new kind of Realtime message.
- One production deployment, `dpl_9RvNdbnKqUWSoZR4kHXBrVAsGPw6`, READY in bom1 and aliased to
  https://games-seven-black.vercel.app. `release.py inspect`: all checks true.
- The push used the personal `rudraghav` login from `gh` for that one command, as before.
- Codex's uncommitted `progress.txt` notes were set aside for the start step and the deploy, and
  restored byte for byte (SHA-256 equal).

## Local checks before release

- verify frontend, backend, contracts, tooling, multiplayer and migrations PASSED on this code in
  one run (`verify-8054089b7e4f490f9220091c3988d99a`; selected checks
  `verify-befacb09a9984d5880b85d307c4c1c2e`): 862 unit tests in 92 files and the production build;
  9,384 backend tests; 544 multiplayer tests; migrations. Budgets: lounge lazy JavaScript 175.1 KB
  of 260 KB, textures 1,001.5 KB of 1,024 KB (the photo booth frame is outside the scene and is
  fetched only when a picture is drawn), the other routes' first loads within 1 KB of their
  baselines.
- Browser, both projects, the whole suites with no failures, with the new photo booth test and
  without the guestbook and stand tests:
  - desktop: 310 passed and 64 skipped (37.0 minutes);
  - phone: 349 passed and 25 skipped (44.9 minutes).
- The local API on port 8217 still runs older code without the guestbook, so the guestbook test and
  the stand test cannot pass against it. Earlier the same day they ran on a second local API with
  this code (port 8218) and a production build on 3218, desktop and phone, with the rest of
  `lounge.spec.ts` (with the photo booth test) and `sounds.spec.ts`: 44 passed, and the 2 skipped
  run on desktop only. The code has not changed since.
- The 50-person frame-rate test was not run again for this release. It last passed in the stand
  and crackle round (median 60 fps on desktop and phone).

## Live checks

- `check_hosted_http.mjs`: exit 0 (118 × 200, the expected 401 for `/me` and four 404s for
  `/design`, `/design/deal`, `/design/midgame` and `/api/dev-session`); 38 games, 34 with bots.
- `hosted.spec.ts` (desktop): passed in 2.4 minutes.
- A one-off check of the three new files (removed after the release; no guest sign-up needed).
  Production serves each one byte for byte as committed (SHA-256 equal):
  - `/photo-booth/frame.webp`: image/webp, 68,302 bytes;
  - `/sounds/fire-crackle.mp3`: audio/mpeg, 43,632 bytes;
  - `/lounge/guestbook-stand.webp`: image/webp, 19,904 bytes.
- Logs from the release start (08:35:40 UTC) to 08:41:20 UTC: 0 runtime errors, fatals or
  warnings, and 0 requests with a 5xx status. QA readback: the test room closed, 0 active
  memberships.
- The runtime fingerprint after equals before (6,631 files). The owner records equal before,
  with the Alembic head still `63889283cab3`.

## Known limits

- None of the three was used in production, because only the owner can enter the lounge there.
  The owner can open the salon and:
  - tap **Group photo** in the reactions tray and wait 12 seconds for a picture of just themselves;
  - tap the stand by the east door to open the guestbook;
  - turn on game sounds and walk to the hearth to hear the fire.
- Not checked on a real phone: **Share** (headless Chromium cannot share files) and **Save
  picture** on an iPhone. Codex's real-phone and chat-app checks can start now that this release is
  live.
- The tray's camera is a drawn icon until Codex paints a badge for the emote sheet's spare cell.
- Nobody has listened to the crackle yet (Codex could not play it); the owner can play the file.
