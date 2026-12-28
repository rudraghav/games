# Last Local V23 · 28 December 2026

[Play Last Local](https://games-seven-black.vercel.app/games/last-local)

GitHub main advanced from 4a2aa982946f130878b51c5a732bc1e9df422615 to 49b5c45fc1a896521b9f14bf4bf18e8bf7cb3d07. Vercel production deployment `dpl_BmzhQF6Uaef7gTaDiDNBzJ33bL62` matched the public Games alias, source, bom1 region, configuration digest and signed LiveKit files. The release tree matches 8af6314. No backend or schema changes. Previous production deployment `dpl_HLisJk4SijsRZ6wcn5Nf7PjMNcey` remains the rollback reference.

## Verification

- Local report verify-e7f363542c3b4e788a98c0f6966bc729 passed 2,036 frontend tests, 58 tooling tests, lint, types, the production build and budgets. Browser spec types also passed. Backend and generated contracts are unchanged from the V22 report. No direct production database inspection or migration.
- Hosted home, shooter and Lounge routes returned 200. All 123 HTTP probes matched expected responses, including 118 successes, four 404s and one 401. No runtime warnings, errors or 5xx responses returned for 10:00:30–10:23:45 UTC, including the later guest visit. The final alias check still matched the release.
- Production Chrome ran an Open Field swarm, toggled auto and manual fire, used keyboard controls, paused with 22 kills, opened the Armory and tested Firecracker. Tested the list fallback in both venues, held chai, opened the cabinet and returned to all four house tables.
- Production Safari on the Mac rendered Modern 3D at Indian Wedding and Anime Street. Confirmed the meshes and pause status visually and cleared the first Tokyo wave with nine kills. Entered Dune Palace using the public guest flow, moved, changed spaces, zoomed the Frat House map, played a Flip Cup turn against the house and returned to the 3D floor. No voice, remote players, or physical phones tested.
- In a separate local check of the V23 renderer, WebGL 2 readback after 13 fixed frames had 9,077 sampled colours at Indian Wedding and 9,776 in Tokyo. Both returned zero GL errors. Those samples are separate from the production UI checks.

## Scope

The existing photo booth, guestbook and hearth effects remain in place. The separate private-party branch diverged from V15. Its admission controls and migration are absent from this release. Port useful features onto current main before considering publication of that work.
