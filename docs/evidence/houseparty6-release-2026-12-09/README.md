# House party release 6 — 9 December 2026

The owner said "Ship it". This release carries one commit (`295ee58`): Codex's wave A art in
the lounge and the game sound kit in every room. In the salon: painted walls and a carved
doorway, a light map with a mood that follows the local hour, people who sink into their
cushions behind the painted cushion front, steam over the teapots and lamps that flicker. In
every room: game sounds, off by default and offered once on the results of a first finished
game, with a switch in a room's Options and in the lounge's settings. The build log is the
[wave A log](../lounge-house-party-wave-a/README.md).

The lounge's access setting in production is unchanged (open to the owner only). Game sounds
are the first part of the house-party work that every guest can reach in production.

## Release

- Application commit `295ee58f8412a0dbc51618ee4f16a204d841f754`, pushed to `main`
  (`b1b2601..295ee58`), author rudraghav.
- Web only: no backend change, no migration (production Alembic head stays `c3f1a9d2e4b6`),
  no new dependency.
- One production deployment, `dpl_Fyk5bH1CChGPEyozWUK8B7gZpZLW`, READY in bom1, aliased to
  https://games-seven-black.vercel.app; `release.py inspect`: all checks true.
- The first push was refused (403): this Mac's default GitHub login is another account. The
  push used the personal `rudraghav` login from `gh` for that one command, without changing
  the active account.
- Codex's uncommitted `progress.txt` notes were set aside for the start step and the deploy,
  and restored byte for byte (SHA-256 equal).

## Local checks before release

- The whole browser suite before release found three desktop failures, all caused by the
  sound offer showing mid-game: a tarot reading's deck and card preview were pushed down, and
  rummy's cut card went under the pinned move dock at 320×640. Fixed before the commit: the
  offer moved to the results of a finished match (under the rematch, above the final table);
  tarot readings and organisers' draws make no game sounds; a match that names no winner plays
  no result sound. The tests' type-check also found a browser test that read an optional field
  (`salon-tables.spec.ts`, since 29 November); it is fixed.
- On the release commit's code: phone, the whole suite, 346 passed and 25 skipped (42.0
  minutes); desktop, the 22 specs that reach a results screen or had failed, 89 passed and 7
  skipped. The other desktop specs passed in the whole-suite run before the fix (303 passed,
  64 skipped); they never reach a results screen, where the fix moved the offer.
- verify frontend PASSED (`verify-ef8bb7aff941440eacba5152d5818e31`): 811 unit tests in 87
  files and the production build. Lounge lazy JavaScript 170.8 KB of 260 KB; lounge textures
  867.9 KB of 1,024 KB; the room routes' first load 550.9 KB (this change raised that baseline
  by a reviewed update; the reasons are in `progress.txt`). verify tooling PASSED on the
  release commit (`verify-5832f46f362d49baa93c1bd8362f9432`).
- Reused (inputs unchanged since release 4): backend, contracts, multiplayer and migrations.

## Live checks

- `check_hosted_http.mjs`: exit 0 (118 × 200, the expected 401 for `/me` and four 404s for
  `/design*` and `/api/dev-session`); 38 games, 34 with bots.
- The 21 new files (15 sounds, 6 lounge textures) return 200 as `audio/mpeg` or `image/webp`,
  each with its exact local byte size. Before the deploy they returned 404.
- `hosted.spec.ts` (desktop): passed in 2.5 minutes.
- Logs from the release start (12:14:34 UTC) to 12:21:00 UTC: 0 runtime errors, fatals or
  warnings, and 0 requests with a 5xx status. QA readback: the test room closed, 0 active
  memberships.
- The runtime fingerprint after equals before (6,604 files); the owner records equal before.

## Known limits

- `sounds.spec.ts` signs its guests in through the local-only development session, which
  production refuses by design (404). The sound offer and the cues were therefore checked
  locally only; production serves the sound files and runs the same commit.
- Every lounge change (walls, light, sitting, steam, lamps and the lounge's sounds) is inside
  the lounge, which production opens only to the owner, so it was checked locally only.
- Not checked on a real phone: sounds with an iPhone's ring switch set to silent, loudness on
  a phone speaker, and the doorway curtains' stir. These are on Codex's phone list in the
  wave A log.
