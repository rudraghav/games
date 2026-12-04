# House party release 5 — 4 December 2026

The owner said "Ship it". This release carries one commit, the lounge feel pass (`f608d1f`):
the camera stops at the walls, wide-screen panels sit at the side, bubbles have tails and
cover nobody, chips near a person are Say hi, Wave and Options, emotes show on the tap, toys
hold their result for a beat, phone sheets drag closed, a welcome card arrives with a name
filled in, "Take a table" when alone, and tables refresh faster while one is changing. The
audit, the research (YouTube, X, GitHub) and the ranked next steps are in
[LOUNGE_EXPERIENCE_REVIEW.md](../../LOUNGE_EXPERIENCE_REVIEW.md).

The lounge's access setting in production is unchanged (open to the owner only).

## Release

- Application commit `f608d1f58f3fc532bdc5b3a8fc31497772d5b3e1`, pushed to `main`
  (`cb3cd02..f608d1f`), author rudraghav.
- Web only: no backend change, no migration (production Alembic head stays `c3f1a9d2e4b6`),
  no new dependency.
- One production deployment, `dpl_CSzH5Ye5Ve6CmRhy2FWFNigJiuwW`, READY in bom1, aliased to
  https://games-seven-black.vercel.app; `release.py inspect`: all checks true.
- The first deploy command did not run (exit 127, "command not found: pnpm"): the session's
  `pnpm` shim in scratch had been cleared overnight. Nothing reached Vercel. The shim was
  recreated from the corepack cache (pnpm 11.25.0) and the deploy ran once.

## Local checks before release

- verify frontend and tooling PASSED on this commit (`verify-d7f319ad9ef34bacb2be70573fe8868a`,
  `verify-95485aeb0a4d4278905fd3ddaae9654a`): 783 unit tests; lounge lazy JavaScript 168.0 KB
  of 260 KB.
- `lounge.spec.ts`, desktop and phone: 28 passed, 2 skipped.
- Reused from release 4 (unchanged inputs): backend, contracts, multiplayer and migrations.

## Live checks

- `check_hosted_http.mjs`: exit 0 (118 × 200, the expected 401 for `/me` and four 404s for
  `/design*` and `/api/dev-session`). `hosted.spec.ts` (desktop): passed in 3.2 minutes.
- Logs from the release start (10:56:10 UTC) to 11:03:41 UTC: 0 runtime errors, 0 5xx. QA
  readback: the test room closed, 0 active memberships.
- Runtime fingerprint after equals before (6,572 files); owner records equal before.

## Known limits

- Every change is inside the lounge, which production opens only to the owner, so the
  anonymous test guests cannot reach it there; it was checked locally only.
- Not checked on a real phone: the keyboard over the chat box, pinch-zoom, and dragging a
  sheet with a finger (the browser test drags with pointer events). These are on Codex's
  phone list in `docs/evidence/lounge-house-party-wave-a/README.md`.
