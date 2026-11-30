# QA fixes release — 30 November 2026

Three small fixes found during the joint QA with Codex
([joint QA](../joint-qa-2026-11-30/README.md)).

- `55cdaf2` (V1-01): the closed lounge page offers **Sign in** to a guest, back to
  `/lounge`, with a line for people who were invited.
- `637b491` (V3-01): the join dialog's **Join the room** waits for the saved name
  instead of stopping on an empty required field.
- `d3bbb22`: the sign-in page does not read the session before one exists, so a new
  visitor's console has no 401.

## Release

- Commit `955d15b7506c9196eeb31c79d25bca5efeae4d76` (also carries the joint-QA
  records), pushed; deployment `dpl_FvjVwY6HPYWDYpvsDKSs3CZ5s5f7`, READY in bom1,
  aliased to https://games-seven-black.vercel.app, both source fields match.
- No migration (head `d7a41c9e5b20`); no settings changed.

## Checks

- Local: `verify.py frontend tooling` passed (`verify-81f93b75b9cb434f926fdcf74d4ec2ca`);
  `account.spec.ts` 8 passed and the closed-lounge spec passed on desktop and phone;
  the join-dialog test fails on the previous dialog.
- Production, new visitor at 390 and 1440: `/sign-in` drew Google's button with no
  console errors; `/lounge` said "The lounge isn't open yet" with the invited line,
  **Sign in** to `/sign-in?next=%2Flounge` (followed, landed there) and Back to games;
  no canvas, no sideways scroll.
- `check_hosted_http.mjs` exit 0 (118 × 200, the usual five expected others);
  `hosted.spec.ts` desktop passed first time (2.4 min).
- Logs 09:59–10:05 UTC: 0 errors or warnings, 0 5xx. QA readback: 1 closed test
  room, 0 active memberships. Owner account unchanged. Runtime fingerprint before
  and after match.

## Not checked

- The join-dialog fix on production (covered by the local browser test).
- A real Google sign-in from the closed lounge page back into the salon.
