# Last Local and lounges · V29.1

[Play Last Local](https://games-seven-black.vercel.app/games/last-local) · [Frat House](https://games-seven-black.vercel.app/lounge?zone=frat) · [Dune Palace](https://games-seven-black.vercel.app/lounge?zone=dunes)

V29.1 is live on the personal Games production domain in Mumbai. Application commit `af408f0c01f1aa774a34b7663125df4afeb447cb` deployed as `dpl_HwwaLEucfdHou7ETzNmWNRqaphfG`. No migrations, environment edits or new runtime dependencies. The shooter code is identical in V29 and V29.1.

## Matched scenes

Captures use the actual local Safari WebGL 2 renderer and the shooter's effects canvas, with the same camera, seed, weapon and simulation time in each pair. These omit HTML controls and labels. Landscape captures use 848 × 560 CSS pixels, portrait captures use 390 × 844, both at 2× backing resolution. Open Field uses Canvas 2D. Images were converted to WebP at the original dimensions and excluded from deployment.

| Scene | V28 | V29.1 |
| --- | --- | --- |
| Anime Street · Snow Globe · 97 enemies | ![Tokyo before](tokyo-v28.webp) | ![Tokyo after](tokyo-v29.webp) |
| Indian Wedding · Skyline · 104 enemies | ![Wedding before](wedding-v28.webp) | ![Wedding after](wedding-v29.webp) |
| Dubai · Three Wishes · 95 enemies | ![Dubai before](dubai-v28.webp) | ![Dubai after](dubai-v29.webp) |
| Bali · Red Carpet · 97 enemies | ![Bali before](bali-v28.webp) | ![Bali after](bali-v29.webp) |
| Frat House · DJ booth | ![Booth before](dj-v28.webp) | ![Booth after](dj-v29.webp) |
| Dune Palace · stage | ![Stage before](palace-v28.webp) | ![Stage after](palace-v29.webp) |

### People in the lounges

| Six guests on the dance floor | Palace stage with a simulated crowd |
| --- | --- |
| ![Dance floor](dance-floor.webp) | ![Palace crowd](palace-crowd.webp) |
| [Upstairs seating](frat-loft.webp) | [Salon bench](salon-bench.webp) |

[Open Field with 143 enemies](open-field.webp) · [Open Field portrait](open-field-portrait.webp) · [Anime Street portrait](tokyo-portrait.webp) · [Dance floor portrait](dance-floor-portrait.webp) · [Dune Palace seating portrait](dunes-portrait.webp)

## Changes and independent review

- Modern 3D adds a shared material atlas, lighting and contact detail on props, closer attack poses and weapon-specific grip and reload positioning. The two most imminent regular threats get stronger cues. Boss patterns remain separate. Open Field still offers endless movement and guns and ammo only.
- All seven lounges use a single instanced body batch. Distant groups use dots and counts. Chairs, cushions, benches and the Frat House loft use their own heights. The seat offset is visual and leaves proximity, collision and presence intact.
- Claude reviewed the lounge code independently. The first pass addressed tap-through on crowd labels, distant group framing, seat heights and the detached sofa shadow and ring. V29.1 consumes taps on your own seated figure, updates the appearance when a display name or avatar changes and lets an existing walk finish during crowd inspection. New steering, a new route, Fit or the overview returns the camera. Existing IDs remain present in the same client data. A name change does not provide account anonymity.
- The final 39-scene lounge check included 39 tap assertions. It exercised distant groups, a walk already in progress, steering by keys and joystick, reduced motion, self-taps, other guests' heads and badges, room-specific seats and packed rooms. No external art was imported. The [Three.js instancing reference](https://threejs.org/docs/pages/InstancedMesh.html) and [draw call example](https://www.youtube.com/watch?v=NGMXRNxV9Yo) address the approach used here. [Bruno Simon's project](https://github.com/brunosimon/folio-2025) is a useful art and lighting reference. The X and Instagram search results did not supply reliable additional implementation details.

## Rendering cost

These are local synchronous frame costs in milliseconds. Each pair used the same five workloads in succession, after the build had stopped. Each run used 70 frames and discarded the first ten. A one-pixel WebGL readback forces the work to complete. The shooter includes the simulation through the world draw, before drawing HUD effects. Lounge runs include the scene frame. Timings exclude presentation and network latency. A count of 50 includes the local guest and 49 simulated guests, with normal culling and clustering.

| Workload at 1696 × 1120 | V28 mean | V29.1 mean | V28 p95 | V29.1 p95 | Minimum draw calls in both |
| --- | ---: | ---: | ---: | ---: | ---: |
| Anime Street, 124 enemies | 1.90 | 2.23 | 3 | 4 | 12 |
| Indian Wedding, 122 enemies | 1.68 | 1.70 | 3 | 3 | 12 |
| Frat House, 50 people | 0.92 | 1.15 | 2 | 2 | 23 |
| Dune Palace, 50 people | 0.93 | 0.95 | 2 | 2 | 21 |
| Frat House overview, 50 people | 0.95 | 0.95 | 2 | 2 | 28 |

The Frat House room frame grew from 23,298 to 91,102 triangles. Dune Palace grew from 36,228 to 130,922. The overview stayed at 22,896. The largest mean increase was 0.33 ms in Tokyo. Short samples vary under load. These measurements cannot establish delivered FPS on a phone. Lounge JavaScript loaded on demand rose from 217.5 to 220.6 KiB gzip against a 260 KiB budget. Textures remained 665.4 KiB. The Siege simulation benchmark measured 98.04 µs median and 175.38 µs p95 per busy tick.

## Verification

- Safari checks read scene pixels for all 28 WebGL districts, six overhead maps and seven lounges. An additional 19 portrait cases checked narrow layouts. See the [shooter](../../../apps/web/src/games/last-local/README.md) and [lounge](../../../apps/web/src/features/lounge/README.md) for the renderer checks. Simulations on all 33 extraction maps reached round five and extracted. Open Field remained endless and the simulated player died in round four with 609 kills.
- The local full game ran with a deterministic animation clock in Safari. In Anime Street and Open Field, firing took the rifle from 30 to 26 rounds. Dash entered cooldown, pause and resume worked, Q equipped Keepsake at 12 rounds, automatic fire reduced the remaining enemies to 5 and 61 respectively, and both games returned to map select. The clock override was confined to the disposable local test page.
- Final types, lint, 2,175 tests in 194 files, production build and size budgets passed in `verify-173887eb3d7544be9975bc2ffcd64415`. Contracts and tooling passed in `verify-3ac1a93c20c24c5b83a915aec8a951ef`. Browser test and scene harness TypeScript passed separately. No backend changes or fresh backend suite were needed for this frontend patch.
- V29 shipped as `2e78f5b` in `dpl_AW7iAoKRq4yjLbWnBxaK9b99Y4y4`. Its early local fingerprint predated the seat and targeting fixes in two files. All 6,848 final runtime files matched the V29 upload checkout. For V29.1, the before and after fingerprints matched directly across all 6,848 files. Both deployments’ source identities, Vercel settings, signed LiveKit files and production routes were checked. All 123 hosted HTTP checks passed on each deployment, including expected denials. The final Vercel query from 18:36:10 to 18:40:24 UTC on 28 December returned zero warnings, errors, fatal records or HTTP 5xx responses.
- The public guest session opened Last Local through the catalogue, started Anime Street in WebGL 2, switched auto/manual fire, paused, resumed and started Open Field in Arcade. It opened House games, switched to Dune Palace, and opened the Festival map and Palace stage list entry. On V29.1 it also checked the 80-gun armory, Indian Wedding WebGL 2, the Frat House list and the backyard bonfire entry. The test ended with Modern 3D, Indian Wedding, Classic and manual fire.
- The Mac browser reported the page hidden even when focused. A plain control page showed six timer callbacks and zero animation frames. The live game clock stayed at zero and the live lounge canvas stayed blank. The UI and initial game frame were inspectable, but real-time combat, walking, sustained FPS and authenticated multiplayer remain unverified on the hosted site. A separate headless Chromium launch failed at macOS process registration. Physical phones were not tested. Next check foreground animation and thermal performance with a visible browser and real touch input.
