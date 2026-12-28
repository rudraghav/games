# V27 · Last Local and Games lounges · 28 December 2026

[Play Last Local](https://games-seven-black.vercel.app/games/last-local) · [Games](https://games-seven-black.vercel.app/) · [Lounge](https://games-seven-black.vercel.app/lounge)

Personal Games main advanced from a900e21 to e8203320caa4ddbda396a97299b37f9a10100afe.
Production advanced from 49b5c45 (V23) to this V27 commit, including V24–26.
One staged production build, dpl_5g1zQz8UXrZAExZW8VitbDZsZn6F, promoted after the
database check. Both deployment source fields matched main. Confirmed READY,
Mumbai functions, unchanged settings, alias and signed LiveKit files. The 6,844
runtime input hashes matched across release. The upload dry run included 7,407 files.

## Checks before publication

- Frontend passed in verify-e17393aa44934fe0937916a8e2d13902. Types, lint, 2,136 tests,
  production build and budgets. Lounge lazy JS was 217.2 KiB gzip. Texture files total
  681,404 bytes, down 343,906 bytes from V26. The revised limit is 768 KiB.
- Backend passed in verify-3680b5dad3ab43bea088bfa1c096c81b. Ruff, mypy, 9,524 tests and
  19 warnings for deprecated Result.tuples(). This combined run subsequently stopped on
  the contracts step. The first frontend attempt also stopped when pnpm tried to replace
  the local modules directory. Installed the new build-only client using its lockfile
  integrity and kept the existing modules. Contracts and tooling passed on rerun
  verify-da814441795a4a0681570a5c3bf65a30. Browser spec TypeScript passed separately.
- All 34 maps simulated. 33 extracted after round five. Endless Open Field reached
  609 kills and a peak of 132 active enemies. Busy fixed-step p95 was 191 µs, excluding
  browser rendering. Scenery buffers summed across 28 maps fell from 44,598,768 to
  27,407,124 bytes. This does not measure frame rate or whole-app memory.
- Chrome at 390 × 844 showed 13 changing frames with 155 live enemies in a separate
  Open Field stress scene. In a local isolated Next/FastAPI party using SQLite,
  the Backyard shortcut, untimed roast, two turns, chocolate and crackers, and
  taking the finished sweet worked. Host inventory showed the new item.

## Schema

Direct PostgreSQL was unavailable locally. The single production build opted into
the reviewed a92f6d3b7ce1 → b6f841cd209e migration on the dedicated Games project.
The builder confirmed application, private access and existing room checks before
promotion. The four columns and three checks are additive. No provider setting was
changed. Keep the revision in place for an application rollback.

Three gate tests passed, including exact SQL parity with Alembic. Embedded PostgreSQL
17.5 rehearsals covered legacy rows, guests, invitations, nondefault approvals,
seven invalid writes, nine role and topic checks, downgrade and re-upgrade.
The production function matched Alembic, rejected 12 invalid states, rolled back
interrupted and altered writes and preserved an occupied party on a second run.

## Public checks and remaining gaps

- Home, game and lounge returned 200. 123 hosted HTTP assertions passed, including
  catalogue and artwork, expected 401 for an unauthenticated profile and expected 404
  for development endpoints. Three obsolete lounge assets returned 404. The rug and
  both audio files matched source bytes.
- Live Chrome showed 34 maps and 80 guns. Filtered Ray guns at phone width, equipped
  Tractor, fired on Open Field, saw 12 kills and 8/84 remaining, paused and restored
  First Light. Returned to the catalogue and checked the Last Local link. The host form
  offered all seven spaces. Selected Frat House and Ask to join, then cancelled.
  No new production party was opened. No client errors observed. Deployment logs
  from 17:51:03 to 17:57:33 IST showed zero runtime errors and zero 5xx responses.
- No direct owner or QA database snapshots. Native concurrent PostgreSQL tests,
  full automated browser suite, physical devices and live multi-user sessions remain
  unverified. Chrome and the in-app browser could not create WebGL 2. Safari control
  timed out. The 3D changes passed scene tests, but real GPU appearance and performance
  need a separate check. Phone-width checks used keyboard and pointer input.
- The opt-in release runner and its development-only dependency can be removed
  in a future release after retaining this deployment as a recovery point.
