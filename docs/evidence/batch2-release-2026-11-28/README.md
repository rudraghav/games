# Batch 2 release — 28 November 2026

Quiz night (35th game), rooms up to 20 seats, Truth or Dare's 18+ edition held back on the
server, big-screen host mode, and the right-hand room toolbar with a pinned hand and moves.

## Release

- Application commit `6a0fbf8bf76cbca33813b52576fbeca107509d99`, pushed to `main`.
- Production migration applied before the deployment: Alembic head `3002383be1bd` →
  `5b8e2d0c41f7` (nullable `games.room_members.adult_confirmed_at`). No schema drift.
  Private-table RLS and grants verified.
- One production deployment, `dpl_7ZrRwQ8f7kjfafZuiDwDpbPhDbet`, READY in bom1, aliased to
  https://games-seven-black.vercel.app. Both source metadata fields match the commit.

## Local checks before release

- verify frontend, backend and contracts passed. Tooling, multiplayer and migrations also
  passed (`verify-2cd8e78ad5e84afcb46b754a29b8fcba`).
- Whole browser suite: desktop 268 passed and phone 306 passed, after fixing four tests that
  still assumed 10-seat party fixtures and the old phone header (commit `6a0fbf8`).

## Live checks

- `check_hosted_http.mjs`: exit 0. The games list has 35 games, 31 of them with bots.
- `hosted.spec.ts` (desktop) against production: passed in 2.2 minutes. All 35 games ran
  create, start, action, retry, conflict and refresh, with the secrecy checks.
- Three feature specs against production, all passed:
  - `big-screen.spec.ts`: the screen follows a Quiz night table live and shows no private
    answer.
  - `truth-or-dare.spec.ts`: the 18+ edition asks the host to confirm and gates a joining
    friend once, on the server.
  - `quiz-night.spec.ts`: one person plays against bots to the final result.
- Production runtime and request logs, 18:44–18:54 UTC: 0 errors or warnings, 0 5xx.
- QA readback: 4 test rooms, all closed, with 0 active memberships.
- Owner account, profile, rooms, memberships and identities: fingerprints and counts unchanged.
- Runtime fingerprint unchanged (6385 files).

## Known limits

- Not established: whether the production big screen updated through Supabase realtime or
  through its 3-second polling fallback. The spec passes either way.
- Not checked: a real TV, Firefox, a real phone's share sheet, and the phone project of
  `hosted.spec.ts`.
- With the phone tools sheet open, tables that don't pin (board games, Tarot, Secret Santa)
  sit under the sheet.
- The 18+ confirmation is the member's own word. The server can't verify ages.
- The naughty deck is still flirty, pending the owner's call.
