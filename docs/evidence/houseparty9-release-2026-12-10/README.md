# House party release 9 — 10 December 2026

The owner said "Ship the fix". This release carries one commit (`d820c0c`). It fixes the problem
that [release 8's live check](../houseparty8-release-2026-12-10/README.md) found on the invite
card: a one-word game's name ("Uno", "29", "Blackjack" and 13 others) was drawn right of the
inset's centre. Only names with more than one word are now balanced across lines, so a one-word
name is centred again.

## Release

- Application commit `d820c0c744390632a62bd5b82160ae731dc35590`, pushed to `main`
  (`f6b21e2..d820c0c`), author and committer rudraghav. Two files: `invite-card.tsx` and its test.
- Web only: no API change, no migration (production Alembic head stays `c3f1a9d2e4b6`), no new
  dependency.
- One production deployment, `dpl_EyfgeJ4iJQp4K2NWjzgUX11e3Ann`, READY in bom1 and aliased to
  https://games-seven-black.vercel.app. `release.py inspect`: all checks true.
- The push used the personal `rudraghav` login from `gh` for that one command, as before.
- Codex's uncommitted `progress.txt` notes were set aside for the start step and the deploy,
  and restored byte for byte (SHA-256 equal). The file was unchanged in the meantime.

## Local checks before release

- verify frontend and tooling PASSED (`verify-e4a3a9baf3704f7c93cabb19e5c7b6f0`): 827 unit tests
  in 89 files (with the new centring test), the production build and the budgets. Backend,
  contracts, multiplayer and migrations were not run again: nothing under `backend/` or
  `packages/api-client/` has changed since release 8's passing run
  (`verify-74225608869049519ac7ae8dd6a6f302`).
- Browser, both projects, the whole suites with no failures:
  - desktop: 309 passed and 64 skipped (36.7 minutes);
  - phone: 348 passed and 25 skipped (46.9 minutes).
- The new unit test fails on release 8's code ("Uno" 32 px from the centre) and passes with the
  fix.

## Live checks

- `check_hosted_http.mjs`: exit 0 (118 × 200, the expected 401 for `/me` and four 404s for
  `/design`, `/design/deal`, `/design/midgame` and `/api/dev-session`); 38 games, 34 with bots.
- `hosted.spec.ts` (desktop): passed in 2.4 minutes.
- A one-off check with one guest (removed after the release); the invite token was never printed
  or saved:
  - the secret link's page names the card: "Join Release Check for Uno", "3 seats left";
  - the card is a 289,646-byte PNG, 1200 × 630. The name's ink runs from x 263 to x 387, so its
    centre is 1 px from the inset's centre (326); in release 8 it was 34 px right of it:
    [live-invite-card.jpg](live-invite-card.jpg), saved as JPEG;
  - the same room's short link shows no card, and a made-up link's card returns 404;
  - the test room was closed afterwards.
- Logs from the release start (12:12:37 UTC) to 12:18:13 UTC: 0 runtime errors, fatals or
  warnings, and 0 requests with a 5xx status. QA readback: both test rooms closed, 0 active
  memberships.
- The runtime fingerprint after equals before (6,623 files); the owner records equal before.

## Known limits

- No chat app's own preview was tried (WhatsApp, iMessage, Slack). Some apps keep the first
  preview they saw for a link, so a link shared while release 8 was live may still show its card.
- Not checked on a real phone.
