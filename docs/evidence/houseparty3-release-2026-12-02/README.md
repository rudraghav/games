# House party release 3 — 2 December 2026

The owner said "Ship them". This release carries two lounge changes: C6, tables that call
for players and the Quick seat chip (`2dbb59d`), and the first part of B1, the arrival
card with a one-tap Wave (`189db4b`). The lounge's access setting in production is
unchanged (open to the owner only).

## Release

- Application commit `189db4bd89b6007bae46ad092bec76429b732ad2`, pushed to `main`
  (`71b31aa..189db4b`), author rudraghav.
- No migration; production Alembic head stays `c3f1a9d2e4b6`.
- One production deployment, `dpl_3mq64jyDQwQoEKhvUSo7JbqmP5FV`, READY in bom1, aliased
  to https://games-seven-black.vercel.app; `release.py inspect`: all checks true.

## Local checks before release

- Reused from release 1 (unchanged inputs): backend, multiplayer, contracts, tooling and
  migrations; the whole browser suite (`houseparty1-release-2026-12-02`).
- For these changes: verify frontend PASSED for each commit
  (`verify-7c57f98d5c304d30818a711aed1687cb`; `verify-50b9a31c57764ddeb6a1856640889988`,
  754 unit tests); `lounge.spec.ts` on this tree, desktop and phone: 26 passed, 2 skipped.

## Live checks

- `check_hosted_http.mjs`: exit 0 (117 × 200, the expected 401 for `/me` and 404s for
  `/design*` and `/api/dev-session`). `hosted.spec.ts` (desktop): passed in 2.4 minutes.
- Logs from the deploy start to 13:10:03 UTC: 0 errors or warnings, 0 5xx. QA readback:
  the test room closed, 0 active memberships.
- Runtime fingerprint after equals before (6,563 files); owner records equal before.

## Known limits

- Both changes are inside the lounge, which production opens only to the owner, so the
  anonymous test guests cannot reach them there; they were checked locally only.
