# House party release 7 — 10 December 2026

The owner said "Ship it". This release carries one commit (`6f7774a`): Codex's wave B art in
the lounge, invite cards for the secret invite link, and a fix to the game sound guard. In the
salon: painted reaction badges, toys and drinks in the tray and the bubbles; a fireplace at the
north wall with a burning fire and two hearth cushions ("By the fire"); a house cat that naps
on empty cushions and walks the runner, in the same place for everyone; an unlit jukebox by the
door; and drinks a guest can hold. In every room: the host's Share and Copy link now send the
secret `/join/<token>` link, which previews a card in chat apps, and the sound guard no longer
drops the deal sound when it lands with the countdown's "go". The build log is the
[wave A log](../lounge-house-party-wave-a/README.md).

The lounge's access setting in production is unchanged (open to the owner only). The invite
card and the sound fix reach every guest.

## Release

- Application commit `6f7774a306556ac326df6316958ebb650aa79ec6`, pushed to `main`
  (`5a4dca2..6f7774a`), author and committer rudraghav.
- One new API route, `GET /v1/invites/{token}/card`: no sign-in, called only by the web
  server (the browser proxy does not allow it), secret tokens only. No other API change, no
  migration (production Alembic head stays `c3f1a9d2e4b6`), no new dependency.
- One production deployment, `dpl_Ta1e7hKZi1YdqnhVzA9DYmC2qQR5`, READY in bom1, aliased to
  https://games-seven-black.vercel.app; `release.py inspect`: all checks true (the first try
  timed out connecting; the second passed).
- The push used the personal `rudraghav` login from `gh` for that one command, as in release 6.
- Codex's uncommitted `progress.txt` notes were set aside for the start step and the deploy,
  and restored byte for byte (SHA-256 equal).

## Local checks before release

- verify frontend, backend, contracts, tooling, multiplayer and migrations PASSED
  (`verify-8fce72750d624832b8c7eae62467270f`): 824 unit tests in 89 files and the production
  build; 9,383 backend tests; 536 multiplayer tests, with the three new card tests; migrations
  6 passed and 1 skipped. Budgets: lounge lazy JavaScript 170.3 KB of 260 KB; lounge textures
  982.0 KB of 1,024 KB; first loads within 2 KB of their baselines (home 380.3 KB, +0.4; a
  game's page 394.3 KB, +0.4; a room 551.4 KB, +0.5).
- Browser, both projects, the whole suites with no failures:
  - desktop, 309 passed and 64 skipped, in two runs. The browser check group
    (`verify-ca6a840c899b48889503afc854824872`) ran 354 desktop tests with no failures, then
    stopped at its 30-minute limit per command (it reports TIMED_OUT). The four files it had not
    finished (`dashboard-live`, `liars-dice`, `lounge-performance` and `lounge`, 21 tests) then
    ran on their own in 4.7 minutes, with this round's two new lounge tests.
  - phone, 348 passed and 25 skipped (42.0 minutes).
- The local API on port 8217 was started on 3 December, before this round, and this chat may
  not restart it. Its API equals the last release's exactly (OpenAPI compared), and this round's
  backend change only adds the card route (64 lines added, none removed). So the browser suites
  ran this round's web code against the last release's API. The card route is covered by the
  backend and multiplayer tests, was checked end to end on a second local API with this round's
  code before the release, and was checked live after it.

## Live checks

- `check_hosted_http.mjs`: exit 0 (118 × 200, the expected 401 for `/me` and four 404s for
  `/design`, `/design/deal`, `/design/midgame` and `/api/dev-session`); 38 games, 34 with bots.
- The seven new lounge images return 200 as `image/webp`, each with its exact local byte size.
  Before the deploy they returned 404.
- The invite card, with one guest (a one-off test, removed after the release):
  - the secret link's page names the card: title "Join Release Check for Uno", description
    "3 seats left", Twitter card `summary_large_image`;
  - the card is a 286,277-byte PNG cached for 5 minutes (`public, max-age=300`), with Codex's
    frame and the bundled font: [live-invite-card.jpg](live-invite-card.jpg), saved as JPEG;
  - the same room's short link shows no card, and a made-up link's card returns 404;
  - the test room was closed afterwards. The token was never printed or saved.
- `hosted.spec.ts` (desktop): passed in 2.3 minutes.
- Logs from the release start (19:54:10 UTC) to 20:01:18 UTC: 0 runtime errors, fatals or
  warnings, and 0 requests with a 5xx status. QA readback: both test rooms closed, 0 active
  memberships.
- The runtime fingerprint after equals before (6,618 files); the owner records equal before.

## Known limits

- The wave B art, the cat and the drinks are inside the lounge, which production opens only to
  the owner, so they were checked locally only.
- The sound guard fix was checked locally only: `sounds.spec.ts` signs its guests in through the
  local-only development session, which production refuses by design.
- No chat app's own preview was tried (WhatsApp, iMessage, Slack). The live check reads the same
  tags and image those apps fetch. Some apps keep the first preview they saw for a link.
- The card uses Next's built-in Geist font. The brand fonts (Fraunces, DM Sans) need their font
  files downloaded, with the owner's OK.
- Not checked on a real phone. Codex's phone list is in the wave A log.
