# V28 · 3D graphics and live verification · 28 December 2026

[Play Last Local](https://games-seven-black.vercel.app/games/last-local) · [Frat House](https://games-seven-black.vercel.app/lounge?zone=frat) · [Dune Palace](https://games-seven-black.vercel.app/lounge?zone=dunes)

Application commit `de462794c95b996d7ea78bf19b3847498f0d9cac` shipped once to personal Games in Mumbai. Vercel deployment `dpl_H7dS5sD9tDif8QFx8zxsVtGUYEce` replaced V27 on the public domain. The signed LiveKit files, project settings and application SHA were verified after release. Both runtime fingerprints matched across 6,845 files. No server or schema changes. The one-time V27 migration path and its build-only dependency were removed.

## Matched Safari captures

These are local WebGL 2 frames exported from the real scene renderers. The shooter includes its canvas effects. The page menus and HTML overlays are outside the capture. Each pair uses the same camera, scene time, dimensions and combat seed. The portraits use 390 × 844 CSS pixels in desktop Safari. The landscape comparisons use 848 × 560. Both use 2× backing pixels. Images are encoded as WebP at the original dimensions and excluded from deployment.

| Scene | V27 | V28 |
| --- | --- | --- |
| Indian Wedding · Skyline · 94 active enemies | ![Wedding before](wedding-v27.webp) | ![Wedding after](wedding-v28.webp) |
| Anime Street · Snow Globe · 94 active enemies | ![Tokyo before](tokyo-v27.webp) | ![Tokyo after](tokyo-v28.webp) |
| DJ booth · side grilles, platters and light tiles | ![Booth before](frat-v27.webp) | ![Booth after](frat-v28.webp) |
| Palace stage · softer beams, floor marker and tufted seats | ![Palace before](palace-v27.webp) | ![Palace after](palace-v28.webp) |

[Tokyo with 97 active enemies](tokyo-horde.webp) · [Frat House overview](frat-house.webp) · [Frat House with 50 simulated occupants](frat-crowd.webp) · [Dune Palace stage](dune-palace.webp)

## Rendering and iteration

The original palace tiles covered the foot marker. The new woven floor uses the room's existing texture, leaving raised lamps, edges and physical seating in the furniture batch. The first WebGL pass also showed beams cutting through lettering and a wire crossing the bonfire sign. The shafts now fade along their length and the wire hangs farther back. The Wedding lotus has separate folded faces. The Full Moon stage no longer has two intersecting centres. Tokyo has lower scanline intensity and surface grain, shop-specific lighting on wet pavement, open carts and distinct vending machines.

Use the renderer checks in the [shooter](../../../apps/web/src/games/last-local/README.md) and [lounge](../../../apps/web/src/features/lounge/README.md) module guides. A render check reads the first and last of 13 frames. The checks inspect the color samples, the actual context type, draw counts and GL errors. They do not measure fps. All 28 modern maps, all six overhead-only maps and all seven lounges rendered. Including repeat views, portrait and motion checks, 64 valid V28 cases passed, 57 WebGL and seven Canvas. The reduced-motion stage had zero changed samples.

Four early crowd captures were discarded. Private rooms filter demo walkers. The corrected harness feeds synthetic positions through the profile and presence APIs and checks the number of people in the scene. Each of the seven spaces passed with 49 synthetic guests and one local person. Dots can overlap or cluster in the distant view. The checks simulate rendering without transports, microphones or other people's accounts.

Minimum draws stayed at 12 for both matched shooter scenes, 20 for each close venue view, 28 for the house overview and 31 for the palace overview. Full-room triangles increased from 19,718 to 20,838 in the house and 34,904 to 39,372 in the palace. Both remain inside the prior geometry budgets. Adaptive resolution now reduces the actual backing pixels on large displays, resets timing when interrupted and waits for sustained headroom before restoring detail.

## Frame intervals on this Mac

Safari animation frame intervals, in milliseconds. Shooter averages and 95th percentiles use 180 samples per build and map at 1148 × 1270 backing pixels, no readbacks or draw wrappers. Both maps finished at 125 active enemies. The local lounge timing variant sampled 140 intervals per venue after warm-up with 50 occupants, 1148 × 1422 and Fit view. These short runs include frame scheduling, exclude live network, audio and the surrounding page, and do not establish physical phone performance.

| Scene | V27 mean / p95 | V28 mean / p95 |
| --- | --- | --- |
| Tokyo | 16.67 / 18 | 16.67 / 17 |
| Wedding | 16.67 / 17 | 16.67 / 17 |
| Frat House | — | 16.66 / 17 |
| Dune Palace | — | 16.68 / 17 |

Tokyo setup took 37 → 40 ms, Wedding 47 → 46 ms. No speedup claim. Lounge lazy JavaScript increased from 217.2 to 217.5 KiB gzip with a 260 KiB limit. Lounge textures remained 665.4 KiB. No new runtime asset loader or graphics dependency. The complete standalone shooter QA bundle increased by 3,358 bytes gzip including the test code.

## Technical references

[Wawa Sensei's light baking walkthrough](https://www.youtube.com/watch?v=YkHqpqJgLKw) and [vertex/texture ambient occlusion](https://github.com/F1shez/geo-ambient-occlusion-three) informed the use of precomputed shadows and light. Also reviewed [Bruno Simon's portfolio](https://github.com/brunosimon/folio-2025) and [meshoptimizer](https://github.com/zeux/meshoptimizer/tree/master/gltf) for future glTF work. No external art or code was imported. X showed profiles and Instagram search did not yield usable public posts. Blender failed during its Metal device check. The final geometry is authored in Three.js, with indexed seams and shared batches.

## Release checks

- Final frontend report `verify-49bb31ce41cb44068f9c9c4a4708bfde` covers types, lint, 2,149 tests, production build and budgets. Repeated after the crowd harness changed mid-run. Contracts and tooling passed in `verify-9a47885cfb2246cfa3f34d96fc30dc9c`. Browser spec TypeScript and the local graphics entry points passed separately. The unchanged backend retains its V27 result of 9,524 passing tests in `verify-3680b5dad3ab43bea088bfa1c096c81b`.
- Simulations covered 34 maps. All 33 finite scenarios extracted at round five. Endless Open Field ended with 609 kills and a peak of 132 live enemies. Siege simulation busy p95 was 245 µs during concurrent verification. This CPU measurement excludes rendering.
- Live Safari opened the catalogue link and played Anime Street in Modern 3D and Open Field in Arcade 2D. Movement, automatic fire, return to selection, pause and resume worked. Restored Modern 3D, Indian Wedding, Classic and manual fire. Walked to the booth from House games, switched through Spaces and walked to Palace stage from Festival map. Confirmed both models and proximity controls. Left without posting to the guestbook.
- All 123 hosted HTTP checks passed including expected access denials. The deployment log query from 15:32:52 to 15:38:33 UTC returned zero warnings, errors, fatal records or HTTP 5xx. No physical-device, live multiplayer, audio playback or sustained thermal test was performed. The lounge still uses initial badges and distant dots. At peak density several enemy attack lines can overlap.
