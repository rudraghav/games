# House party release 1 — 2 December 2026

The owner said "you can just deploy directly, no need to preview". This release carries
everything since the QA-fixes release (`955d15b`): lounge party phases 1–2 (start a game at
a lounge table, the lounge dock with a mini map, watching tables) and the first house-party
items: table states with Codex's art, ready by default in every room, one-tap join from the
lounge, idle life in the salon, the shared 3-2-1 start countdown, seats popping in, lighter
lounge images, rematch by vote, the staged result moment and the lounge reactions tray.
The lounge's access setting in production is unchanged (open to the owner only).

## Release

- Application commit `2f5b76a45e294eee25000a741145914955ae723a`, pushed to `main`
  (`753a062..2f5b76a`; earlier commits of this run were already on `main`), author rudraghav.
- Migration `c3f1a9d2e4b6` (adds nullable `games.rooms.starting_at`) applied to the shared
  database before the deploy: `cloud_preview.py migrate --environment production` verified
  the upgrade, schema drift and private-table RLS/grants. Head `b9e4c1f07a32` → `c3f1a9d2e4b6`.
- One production deployment, `dpl_4Viza4XpGrm8cxzr2DVxhXT7gMhj`, READY in bom1, aliased to
  https://games-seven-black.vercel.app; `release.py inspect`: all checks true, both source
  metadata fields equal the release commit.

## Local checks before release

- verify frontend + backend + multiplayer PASSED on the release tree
  (`verify-0564de3152ac4b31bc76d62425e9cee5`: 748 unit, 9,383 backend, 526 multiplayer);
  contracts + tooling + migrations PASSED (`verify-3418b48effa240f5b1c0c86569b06614`).
- Whole browser suite. The first attempt failed almost entirely because the local web
  server had stopped (connection refused); it was restarted and the suite rerun:
  - phone: 339 passed, 25 skipped, 2 failed (both `tarot-astrology.spec.ts`: a heading not
    seen within 15 s and a progress box 83 px lower than allowed, with the machine's load
    at about 28). Both passed when rerun alone (2/2, 18 s).
  - desktop: 302 passed, 64 skipped, 0 failed.

## Live checks

- `check_hosted_http.mjs`: exit 0 (118 responses 200; `/design*` 404, `/me` 401 and
  `/api/dev-session` 404 as expected in production).
- `hosted.spec.ts` (desktop): passed in 2.5 minutes, every game through create, start,
  action, retry, conflict and refresh.
- `room-layout.spec.ts` first test against production (desktop): passed in 17 s. Two
  players: Start runs the shared countdown, a full Four in a Row match, the result, the
  rematch vote ("1 of 2 in · waiting for you"), the countdown seen by the friend, and the
  rematch starting on the last vote, with Realtime on.
- Production runtime and request logs from the deploy start to 08:33:47 UTC: 0 errors or
  warnings, 0 5xx. QA readback: the 2 test rooms closed, 0 active memberships.
- Runtime fingerprint after equals before (6,560 files). Owner records: account, profile,
  memberships and identities equal before; rooms differ only by the new `starting_at`
  column (recomputed without it, the 17 rooms equal before; the column is empty on all).

## Known limits

- The lounge features (tray, table states, dock) are live for the owner only, as before;
  opening the lounge to friends is a separate decision.
- Codex's wave A art (A3–A5) is not in this release; the salon's results card still needs a
  "just finished" server state.
