# Last Local V22 release · 27 December 2026

Games main advanced from c8cced6 to 4a2aa982946f130878b51c5a732bc1e9df422615. The release marker and effeaab share tree 9269266b559a51df96c65b582130825132d5c23c. Vercel production dpl_HLisJk4SijsRZ6wcn5Nf7PjMNcey reached READY, bom1. Verified the public [Last Local entry](https://games-seven-black.vercel.app/games/last-local) and release identity. This release excludes the independent house-party-social branch.

## Evidence

- Frontend and tooling report verify-248787e8b9f04dda8be2e9162924ac5f covers 2,010 tests, type and lint checks, production pages and bundle limits. Rebuilt all 54 pages and checked browser spec types for release. Backend and contract report verify-8d07811d1405454889a4dde5da91435f covers 9,489 tests, types, lint and generated contracts. No migration or production configuration change. Alembic head remains a92f6d3b7ce1. Direct database comparison was unavailable due to DNS.
- Verified 6,816 runtime hashes before upload. Verified the production domain, settings and commit after deployment. The hosted probe returned 118 expected 200s, four expected 404s and one expected 401. Both venue audio files matched. The development session route returned 404. The runtime log check for 17:34–17:40 UTC returned zero warnings, errors and 5xx responses.
- Chrome production tested Solo search and launch, 390 × 844 Armory / Glacier / Try combo with Shattered +32, automatic shooting, Open Field movement, pickup, cycling and end screen. Also tested manual arrows and Space on Indian Wedding and pause. Modern used the light renderer. Chrome rejected WebGL context creation on this site and a second browser had WebGL disabled. True hosted 3D remains unverified.
- Opened Dune Palace and Frat House, held chai, opened all four tables, played a two-player darts turn, launched Last Local at the arcade, fired, paused and returned to Frat House. No remote guests, live voice or physical mobile devices tested.
- Local PostgreSQL IPC and headless Chromium launch were blocked. Used the production build with an isolated in-memory SQLite fixture and interactive Chrome for additional phone-width checks, table switches and the arcade round trip. This does not establish production database write or realtime behavior.

The temporary local servers were stopped and the clean verified upload clone was removed. Small deployment receipts and test logs remain in ignored local storage.
