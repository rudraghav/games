# House party release 2 — 2 December 2026

The owner said "Ship the picker". This release carries C1, the picture game picker for
starting a game at a lounge table (`5af59ae`). The lounge's access setting in production
is unchanged (open to the owner only).

## Release

- Application commit `5af59ae8d0d7e83cb78283e062b4159f1ace8cfc`, pushed to `main`
  (`a66c0dc..5af59ae`), author rudraghav.
- No migration; production Alembic head stays `c3f1a9d2e4b6`.
- One production deployment, `dpl_E8Y1g66zpxDvBLfdfpxCNggg7n5R`, READY in bom1, aliased
  to https://games-seven-black.vercel.app; `release.py inspect`: all checks true.

## Local checks before release

- Reused from release 1 (unchanged inputs): backend, multiplayer, contracts, tooling and
  migrations; the whole browser suite (`houseparty1-release-2026-12-02`).
- For this change: verify frontend PASSED (`verify-ffe33e2ad38b4914beb8984e62bc5afb`,
  751 unit tests); `lounge.spec.ts` on this tree, desktop and phone: 26 passed, 2 skipped.

## Live checks

- `check_hosted_http.mjs`: exit 0. `hosted.spec.ts` (desktop): passed in 2.8 minutes.
- Logs from the deploy start to 09:24:28 UTC: 0 errors or warnings, 0 5xx. QA readback:
  the test room closed, 0 active memberships.
- Runtime fingerprint after equals before (6,561 files); owner records equal before.

## Known limits

- The picker is inside the lounge, which production opens only to the owner, so the
  anonymous test guests cannot reach it there; it was checked locally only.
