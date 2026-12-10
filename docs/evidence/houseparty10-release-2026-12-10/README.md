# House party release 10 — 10 December 2026

The owner said "Ship the guestbook". This release carries one commit (`c6636fa`): house-party B8,
the salon's guestbook. In the salon, tap the floor just inside the east door, or scroll to the end
of the list view. The guestbook says how many people came on each of the last seven days ("14
people came Friday", once a day per person on their own calendar day, counts only). It shows the
newest lines signed this week, never from someone in a block with you, and lets you sign one
plain line a day. Leaving by the Games link offers it once a day. The build log is the
[wave A log](../lounge-house-party-wave-a/README.md).

The lounge's access setting in production is unchanged: it opens to the owner only. So in
production only the owner can use the guestbook for now.

## Release

- Application commit `c6636fafd286a0f04531b46ac370a1a01d806a67`, pushed to `main`
  (`70a674c..c6636fa`), author and committer rudraghav.
- **Production migration first:** `cloud_preview.py migrate --environment production` moved
  production from `c3f1a9d2e4b6` to `63889283cab3`. It adds two private tables,
  `lounge_visits` and `lounge_guestbook`, and the helper verified the target project, schema drift,
  RLS on every Games table and the reviewed grants. (Its first try stopped before connecting,
  because `pnpm` was not on that command's path; nothing had run.)
- API: three new routes (`GET`, `PUT /v1/lounge/zones/{zone}/guestbook`,
  `DELETE .../guestbook/{entry_id}`), allowed through the web proxy. Entering the lounge now takes
  an optional `{day}`. No other API change and no new dependency.
- One production deployment, `dpl_5pzFXvDYbvjPEcwPG5bJMEFsSF49`, READY in bom1 and aliased to
  https://games-seven-black.vercel.app. `release.py inspect`: all checks true.
- The push used the personal `rudraghav` login from `gh` for that one command, as before.
- Codex's uncommitted `progress.txt` notes were set aside for the start step and the deploy, and
  restored byte for byte (SHA-256 equal). The file was unchanged in the meantime.

## Local checks before release

- verify frontend, contracts, tooling and multiplayer (`verify-297d9db361eb416a93400e81d12c55ea`)
  and backend and migrations (`verify-208269dc4ae1446bb75143da5141aed8`) PASSED on this code:
  834 unit tests in 90 files and the production build; 9,384 backend tests; 543 multiplayer tests
  with the 7 guestbook ones; migrations, with a round trip of the guestbook migration. Budgets:
  lounge lazy JavaScript 171.6 KB of 260 KB, textures 982.0 KB of 1,024 KB, the other routes'
  first loads within 2 KB of their baselines.
- Browser, both projects, the whole suites with no failures, without the new guestbook test:
  - desktop: 309 passed and 64 skipped (37.5 minutes);
  - phone: 348 passed and 25 skipped (48.3 minutes).
- The local API on port 8217 still runs older code without the guestbook, so the new guestbook test
  cannot pass against it. It ran on a second local API with this code (port 8218) and a production
  build on 3218, desktop and phone, earlier the same day, with the rest of `lounge.spec.ts`
  (the zoom test, which needs the demo crowd, on a measuring build) and the 50-person frame-rate
  test (median 60 fps on desktop and on a phone slowed to a quarter speed). The code has not
  changed since.

## Live checks

- `check_hosted_http.mjs`: exit 0 (118 × 200, the expected 401 for `/me` and four 404s for
  `/design`, `/design/deal`, `/design/midgame` and `/api/dev-session`); 38 games, 34 with bots.
- `hosted.spec.ts` (desktop): passed in 2.4 minutes.
- A one-off check with one guest (removed after the release). The lounge opens only to the owner
  in production, so it checked that the guestbook's routes are deployed, pass the proxy and are
  closed to a guest:
  - reading, signing and removing a line each answered 403 "The lounge isn't open to you yet.";
  - entering with a `day` answered 403 too, so the closed lounge refuses it (not a 422);
  - a method the proxy does not allow (`POST` on the guestbook) answered 404;
  - the guest's room was closed afterwards.
- Logs from the release start (15:34:24 UTC) to 15:40:40 UTC: 0 runtime errors, fatals or
  warnings, and 0 requests with a 5xx status. QA readback: both test rooms closed, 0 active
  memberships.
- The runtime fingerprint after equals before (6,624 files). The owner records equal before
  except the Alembic head, which moved to `63889283cab3` as intended.

## Known limits

- The guestbook itself was not used in production: only the owner can enter the lounge there.
  The owner can open the salon, tap inside the east door and sign a line.
- Not checked on a real phone. Codex's real-phone and chat-app checks can start now that this
  release is live.
- Codex's guestbook stand, the fire's crackle and the photo booth frame arrived during this
  release; they are fitted in the next round.
