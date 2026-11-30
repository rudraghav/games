# Lounge code release — 30 November 2026

The live lounge (the 3D Persian salon at `/lounge`) and its moderation fixes, released
with the lounge **switched off** in production. Production has no `LOUNGE_*` settings,
so every visitor sees "The lounge isn't open yet" and no 3D scene loads. The release
also carries the room remove-and-ban tools, room listing, the release helper and the
onboarding docs from the same run.

## Release

- Application commit `cba1458d9762b30aec27b04f297f4dabe27f89cb`, pushed to `main`
  (`e0c8d3b..cba1458`, 21 commits, author rudraghav).
- Migration: none in this release. Production was already on Alembic head
  `d7a41c9e5b20`. The owner approved that migration on 29 November for the
  protected-preview checks, because preview and production share one database.
- One production deployment, `dpl_HMTTud1DCH52TDE5jfhFJjvWLZqY`, READY in bom1,
  aliased to https://games-seven-black.vercel.app; both source metadata fields match
  the release commit.
- The deploy command exited 1 with "Not authorized" after the upload. The deployment
  had been created and was building. `vercel inspect --wait` showed it Ready, and the
  release helper's `inspect` step confirmed it. No second deployment was made.

## Local checks before release

- `verify.py frontend backend contracts tooling multiplayer migrations` passed on this
  tree (`verify-3cf472c89fd64cd094482fd89174685a`); `frontend` passed again after later
  edits (`verify-4f06cd1ee4e149d7b621393eb94f9382`).
- `lounge.spec.ts`: 24 passed, 2 skipped, desktop and phone.
- The same commit's lounge fixes passed hosted checks on the protected preview
  `dpl_EsaXCtghMMdSTHxtZGxV73SWxN6E` (see `progress.txt`, 30 November).

## Live checks on production

- `check_hosted_http.mjs`: exit 0. 118 answers were 200. The five others are
  expected: `/design`, `/design/deal` and `/design/midgame` are hidden (404),
  `/api/dev-session` does not exist in production (404), and `/v1/me` without a
  session is 401.
- `hosted.spec.ts` (desktop): passed in 2.5 minutes on the first run. Every game went
  through create, start, action, retry, conflict and refresh, with the secrecy checks.
- Lounge off: a new guest opening `/lounge` got 200 from `/v1/lounge/zones` and read
  "The lounge isn't open yet"; no canvas was drawn.
- Runtime and request logs, 03:07–03:15 UTC: 0 errors or warnings, 0 5xx.
- QA readback: 1 test room, closed; 0 active memberships.
- Owner account, profile, rooms, memberships and identities: counts and fingerprints
  unchanged.
- Runtime fingerprint (6,540 files): before and after match.

## Known limits

- The lounge is not open to anyone in production. Opening it to the owner first
  needs `LOUNGE_ACCESS=owner` and `LOUNGE_OWNER_ID` in production, with the owner's
  approval.
- Not checked on a hosted site: listing a table and joining it from the salon, and
  sending a report. Both need a Google-linked account on the allow-list.
- A banned person whose connection stays open keeps receiving salon broadcasts until
  their ticket lapses; their own sends are refused at once.
- Not checked: Firefox, Safari, real phones, and the phone project of `hosted.spec.ts`.

## Opened to the owner — same day

- The owner said "Yes, owner only". Production now has `LOUNGE_ACCESS=owner` and
  `LOUNGE_OWNER_ID` set to the owner's Google-linked account, read from the database
  by the owner email in `.env.release.local` and never printed. Preview settings
  are unchanged.
- A setting applies only to a new deployment, so production was rebuilt once from
  the same deployment (`vercel redeploy`, no new upload):
  `dpl_G5oqXTa2t6duEB1uvH3KQPvbTzxA`, READY in bom1, aliased, both source fields
  `cba1458`.
- Checks: `check_hosted_http.mjs` exit 0 (118 × 200, same five expected others); a
  new guest on `/lounge` still reads "The lounge isn't open yet" with no canvas;
  logs 03:27–03:31 UTC 0 errors or warnings, 0 5xx. Invalid lounge settings would
  stop the API from starting, so the 200s also show both values passed validation.
- Not verified by me: that the owner gets in. Vercel does not return production
  values, and only the owner can sign in to that account. The owner opens
  https://games-seven-black.vercel.app/lounge signed in with Google; the salon
  should load, with Lounge settings showing Moderation.
