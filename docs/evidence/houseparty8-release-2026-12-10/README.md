# House party release 8 — 10 December 2026

The owner said "Ship it". This release carries one commit (`b8637a6`). It finishes house-party
C11. The invite card that a host's secret link previews in chat apps is now set in the site's
fonts: Fraunces for the game and the title, DM Sans for the players and seats. And the big
screen's lobby shows the room's short link as a QR code to scan. The build log is
[card fonts and QR](../card-fonts-qr-2026-12-10/README.md).

Both changes reach every guest. The lounge's access setting in production is unchanged (open to
the owner only).

## Release

- Application commit `b8637a6041e6880217b3d89694ed41089a612e5e`, pushed to `main`
  (`64c26c2..b8637a6`), author and committer rudraghav.
- Web only: no API change and no migration (production Alembic head stays `c3f1a9d2e4b6`). One
  new dependency, `qrcode.react` 4.2.0, and two font files with their licences; the owner
  approved both downloads.
- One production deployment, `dpl_EPvX7Ffa44yR4VMJTLiKse7Fhpag`, READY in bom1 and aliased to
  https://games-seven-black.vercel.app. `release.py inspect`: all checks true.
- The push used the personal `rudraghav` login from `gh` for that one command, as in release 7.
- Codex's uncommitted `progress.txt` notes were set aside for the start step and the deploy,
  and restored byte for byte (SHA-256 equal). The file was unchanged in the meantime.

## Local checks before release

- verify frontend, backend, contracts, tooling, multiplayer and migrations PASSED
  (`verify-74225608869049519ac7ae8dd6a6f302`): 826 unit tests in 89 files and the production
  build; 9,383 backend tests; 536 multiplayer tests; migrations 6 passed and 1 skipped. Budgets:
  lounge lazy JavaScript 170.3 KB of 260 KB; lounge textures 982.0 KB of 1,024 KB; first loads
  within 2 KB of their baselines (home 380.3 KB, a game's page 394.3 KB, a room 551.4 KB; the big
  screen and the watch page too, because the QR library loads on demand).
- Browser, both projects, the whole suites with no failures:
  - desktop: 309 passed and 64 skipped, in one run (36.9 minutes);
  - phone: 348 passed and 25 skipped (43.9 minutes).
- The local API on port 8217 still runs older code (started 3 December). This release changes no
  API, so the browser suites tested this release's web code against an API without the card
  route; the card was tested in unit tests and live.

## Live checks

- `check_hosted_http.mjs`: exit 0 (118 × 200, the expected 401 for `/me` and four 404s for
  `/design`, `/design/deal`, `/design/midgame` and `/api/dev-session`); 38 games, 34 with bots.
- `hosted.spec.ts` (desktop): passed in 2.4 minutes.
- A one-off check with one guest (removed after the release). The invite token and the room code
  were never printed or saved in text:
  - the secret link's page names the card: title "Join Release Check for Uno", description
    "3 seats left", Twitter card `summary_large_image`;
  - the card is a 289,683-byte PNG, 1200 × 630, cached for 5 minutes, drawn in Fraunces and
    DM Sans: [live-invite-card.jpg](live-invite-card.jpg), saved as JPEG;
  - the same room's short link shows no card, and a made-up link's card returns 404;
  - the big screen's lobby shows the QR code, 346 px wide at 1920 px and 176 px at 390 px, with
    no sideways scroll. macOS's barcode reader (Vision) decoded both screenshots as exactly the
    room's short link (`https://games-seven-black.vercel.app/r/<the room's code>`);
  - the test room was closed afterwards.
- Logs from the release start (10:30:44 UTC) to 10:39:01 UTC: 0 runtime errors, fatals or
  warnings, and 0 requests with a 5xx status. QA readback: both test rooms closed, 0 active
  memberships.
- The runtime fingerprint after equals before (6,623 files); the owner records equal before.

## Found in the live check

- **A one-word game's name sits right of centre on the card.** In the live card, "Uno" is about
  34 px right of the inset's centre, while "2–10 players" below it is centred. The cause: the
  card balances the name's line breaks, and Satori, which draws the card, narrows a balanced box
  to half the width of a word it cannot break. This affects the 16 one-word games (Uno, 29,
  Blackjack and others); names of two or more words and the titles are drawn as intended. The
  local review missed it.
- **Fixed in house party release 9** (`d820c0c`, `docs/evidence/houseparty9-release-2026-12-10/README.md`).
  At the time of this release the fix was ready locally, not committed or released. Only names with more than one word are
  balanced now. A new unit test finds the name's ink and checks it is within 6 px of the inset's
  centre for "Uno" and "Two truths and a lie". It fails on release 8's code ("Uno" 32 px off) and
  passes with the fix. Verify frontend PASSED with the fix
  (`verify-e654ea81374d4e3680d0ca675d411cf5`: 827 unit tests, the build and the budgets).
  Releasing it needs the owner's word.

## Known limits

- No chat app's own preview was tried (WhatsApp, iMessage, Slack). The live check reads the same
  tags and image those apps fetch. Some apps keep the first preview they saw for a link.
- No real phone scanned a real TV. A simulation of a phone camera looking at a 55-inch TV read the
  production-length code at 3 m and 4 m, not at 5 m (see the build log).
- Not checked on a real phone. Codex's phone list is in the wave A log.
