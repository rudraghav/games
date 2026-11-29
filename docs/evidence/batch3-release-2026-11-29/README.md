# Batch 3 release — 29 November 2026

29 (Indian partnership trick-taking game) on a new Persian salon table, Two truths
and a lie, Would you rather, the salon look on Teen Patti, Rummy and Bluff, and phone
dock fixes for Rummy, Bluff, Shithead and Deal. 35 → 38 games.

## Release

- Application commit `18aa89b8e472d0033cc09830bebe4fa94eefd51b`, pushed to `main`.
  It adds `.claude` and `generated_images` to `.vercelignore` so local worktrees
  (2.3 GB) and generated images stay out of the upload.
- No migration; production Alembic head stays `5b8e2d0c41f7`.
- One production deployment, `dpl_CyWbcAZMyKfvSMaRbzVWCfe9XPHz`, READY in bom1,
  aliased to https://games-seven-black.vercel.app; both source metadata fields match.

## Local checks before release

- verify frontend, backend, contracts, tooling, multiplayer and migrations passed on
  the batch 3 tree (`verify-a37e28c37e334569b02c64955e8fbd5e`).
- Whole browser suite: phone 326 passed, 22 skipped. Desktop 283 passed, 63 skipped,
  2 failed. Both failures were home-page assertions that assumed 35 games: page height
  and the "For teams" count. The spec was fixed and then passed 10/10 on desktop.

## Live checks

- `check_hosted_http.mjs`: exit 0. 38 games, 34 with bots.
- `hosted.spec.ts` (desktop):
  - **Run 1:** stopped after 12 games, on one sideways-scroll check on the
    Four in a Row page. A probe on production straight after found no overflowing
    element on Four in a Row, Reversi or Uno.
  - **Run 2:** passed in 3.5 minutes. All 38 games went through create, start,
    action, retry, conflict and refresh, with the secrecy checks. Those include 29's
    hidden trump and other hands, and Two truths' statements before their round.
  - The first failure is recorded as transient and has not been reproduced.
- New games' specs against production, all passed (5/5):
  - 29: one player against three bots to the end of a short match;
  - 29: two friends with two bots, neither sees the other's hand or the hidden trump;
  - Two truths: three friends, each lie hidden until its reveal;
  - Two truths and Would you rather: one person against bots to the final result.
- Production runtime and request logs, 10:59–11:21 UTC: 0 errors or warnings, 0 5xx,
  no excluded intervals.
- QA readback: 8 test rooms, all closed, 0 active memberships.
- Owner account, profile, rooms, memberships and identities: fingerprints and counts
  unchanged.
- Runtime fingerprint: the before snapshot (6490 files) caught `apps/web/next-env.d.ts`
  while the dev server had rewritten it. The committed version was restored before
  deploying, so the after check differed in that one file only. Every tracked file
  matched the released commit at deploy time.

## Known limits

- Two truths and a lie: a player who never locks in holds the writing phase (the host
  can only end the match); typed text has no report path.
- Not checked: Firefox, Safari, real phones, and the phone project of `hosted.spec.ts`.
- The 18+ confirmation is the member's own word; the naughty deck is still mild,
  pending the owner's call.
