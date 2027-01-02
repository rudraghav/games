# Bay 06 in the Games library · 2 January 2027

[Games home](https://games-seven-black.vercel.app/) lists **Bay 06** in All, Solo and matching searches. The tile opens [the garage](https://games-seven-black.vercel.app/games/bay06) via the existing account gate. No separate banner, multiplayer rooms or changes to save storage. The public selection still contains 549 direct model entries and 709 additional trims that share bodies.

## Release verification

| Check | Result |
| --- | --- |
| Application | [ab67fdd](https://github.com/rudraghav/games/commit/ab67fdd1895bc0aec8d82a203d0f94923632fe6e) on main, built from `7c2e1d2`. The studio tree is `b053423ff2515abb0e28a0b86a75f8c2954fb0a0`. |
| Local | 2,558 web tests, 31 garage tests, types, lint, Next and Vite, route budgets, boundaries, five graphics guard tests and 58 tooling tests passed. Report `verify-704c5b5e15674a12899c67d31fac20dc`. |
| Local browser | Desktop and phone discovery checks passed in `verify-e5b70711230045d49e73a1fe09f345ca`. Six further discovery cases passed, including the 320 px controls. The studio fixture exercised player separation, changing cars, editing, saving, reopening, versions and the PNG download. No personal Google login was used. |
| Upload | 7,890 staged files. Both signed voice files matched production. The build confirmed the pinned artwork on `bay06-assets-v1` at `03f127d2f72bd2939f888ce3bc9859aa1b508996`. Private research files and the local account server stayed out of the release. |
| Deployment | One production deployment `dpl_43FC5WERaPHT4SgMDTACTAWpXTK4` in `bom1`. Public alias, READY, project, branch and both source fields verified. The previous deployment was `dpl_2qa2xucj3Qrv1owZzcnus5cYMEQp`. |
| Public files | 123 hosted HTTP checks, both voice files, home and redirect passed. JavaScript, CSS and 19 garage assets matched the local build byte for byte, including seven GLBs, the lighting environment, decoding code, previews and manifests. |
| Live discovery | [Desktop](solo-desktop.jpg) and [phone](solo-phone.jpg) passed All, Solo, search aliases, exclusion from multiplayer filters, keyboard entry and the sign-in return path. No studio or GLB was requested before sign-in. |
| Regression | All 38 server games passed the hosted suite. The one test room closed with zero active memberships. Owner data and 6,990 runtime file fingerprints matched. The database stayed at `c3e7a51d9b46`. The release log check found zero runtime warnings or errors and zero HTTP 5xx responses. |

Temporary Chrome batches used separate profiles. After the local wing capture, the host reported a memory warning while Next was compiling. Chrome had exited. Browser checks resumed only after memory returned to normal. No GPU loss or restart was detected. The studio's signed-in workflow used the local fixture. The production check stopped at sign-in.

## Browser comparisons

Captured in a local production build in a fresh Chrome profile with a test player. Both sides use the same paint, wheels, camera and garage lighting. The Lexus LFA and Skyline R32 show the change from flat facets to continuous reflections. The low-resolution windows, lights and wheel silhouettes remain visible.

![Lexus LFA and Skyline R32 before and after panel shading and chassis shadows](body-comparison.jpg)

The Ford P69's short body-coloured spoiler is easiest to see against the wall at the tail. The centre image shows the deck after removal. The black wing on the right stands on the retained body.

![The Ford P69 in Stock, Delete and GT settings](ford-wing.jpg)

[Skyline R34 photo](skyline.jpg) is a JPEG copy of the downloaded 2560 × 1457 PNG. Export temporarily raised the drawing resolution from 1440 × 820, preserved the camera aspect ratio and restored the editor immediately.

## What the measurements cover

- The contact mask uses the fitted opaque chassis, excluding the wheels, with more light blocked near the floor. Each tyre keeps its own contact patch. This is a bounded CPU calculation on assembly, independent of orbiting. A CPU sweep returned nonempty masks for all 549 source rigs. Median calculation took 2.43 ms on the test Mac after decoding. This measures the mask alone, outside the browser.
- Compared 16 models with matching paint. Kept the existing defaults on the Buick Roadmaster, Volvo 240, Tesla Roadster and Ferrari 812. Selected Crisp for twelve others. Tests on the twelve decoded bodies measure shared edges at least 20 mm long between faces 4–32° apart. In each model the number with a normal discontinuity above 4° at both ends dropped by over 80%, with the original triangle corners preserved. The Corolla needed separate adjacency for inward and outward faces. Saved finish choices stay intact.
- The P69, Buick GSX, Skyline Kenmeri, Fiero GT and Mark II have explicit whole-assembly cuts with mesh signatures. The test changes an index to confirm that a revised mesh cannot be cut accidentally. It also checks 20 GT wing and mounting combinations, probing both supports at the centre and 28 mm fore and aft. All 120 probes met the tolerances of 0.5 mm centrally and 10 mm at the edges. This tests those five cars and four mount designs. The Chaparral 2D and 2H need panels to close slots before their stock assemblies can be removed cleanly.
- Of 549 base entries, 53 expose explicit wing deletion, including two special rigs. An additional CPU check against the other 51 unmodified GLBs found matching cuts for all 51. This establishes that the assemblies can be removed. It does not test the fit of every aftermarket blade or indicate how many cars have a factory spoiler.

## Rendering research and priorities

Keep the browser editor on Three.js. The existing scene uses physical paint, HDR environments, strip lights and floor reflections. The [Three.js car example](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_materials_car.html) is a useful control for tuning clear coat separately from base roughness. The projection and blur in [Three.js contact shadows](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_shadow_contact.html) and [Drei](https://github.com/pmndrs/drei/blob/master/src/core/ContactShadows.tsx) informed the shadow design. The implementation here avoids a second shadow camera and temporary GPU render targets.

1. **Fix silhouettes and attachment points first.** The paint-role index reports 124 bodies below 5,000 painted triangles, with a fleet median of 16,683. Rebuild the worst wheel arches, lamp recesses and window surrounds. For each bumper and skirt, identify the removable faces and the boundary that stays on the car. Fit replacement edges to that boundary, close any new openings and compare stock, removed and fitted views. Test steering and suspension travel at both extremes. [Three Mesh BVH](https://github.com/gkjohnson/three-mesh-bvh) is a candidate for fast intersection checks during import.
2. **Add small shadows in recesses.** All 549 selected rigs have normals, only 229 carry any UV0 coordinates, three have normal textures and three have occlusion textures. Counts are per file and include the alternate Diablo. A [standard ambient occlusion map](https://threejs.org/docs/pages/MeshStandardMaterial.html) needs UVs. Pilot vertex occlusion baked offline for fixed crevices, with denser samples in grilles and arches. Keep removable parts separate to prevent a deleted spoiler leaving a dark imprint. Test under light and dark paint in both studio and outdoor light. [Khronos material reference](https://www.khronos.org/gltf/pbr).
3. **Calibrate paint, glass and lamps together.** Use long reflected strip lights to reveal dents and a neutral environment for colour matching. Compare ACES and [Khronos PBR Neutral](https://github.com/KhronosGroup/ToneMapping) with identical exposure before changing the default. The [automotive lighting chapter list on YouTube](https://www.youtube.com/watch?v=zGCYgZWzArM&t=561s) identifies useful exercises on balancing colour and reflectivity at 9:21 and emissive lights at 14:46. These are research leads. The comparisons above use real Bay 06 renders.

## Image credits

The renders adapt [Lexus LFA by yokatann](https://sketchfab.com/3d-models/low-poly-lexus-lfa-56c3a62e5bb645d8afaf1dcfa4b665ea), [Skyline R32 by W1ZZERZ](https://sketchfab.com/3d-models/low-poly-nissan-skyline-gt-r-viii-r32-f7865db326074f28a9f08e2b0a8b6540), [P69 by Antonio.Landolfi.Petrone](https://sketchfab.com/3d-models/studio-ford-p69-3lt-472c1d7258d845ae8d95213fd88bfae9) and [Skyline R34 by ARjun.JS](https://sketchfab.com/3d-models/gtr-r34-f040d64eefbb41fc9766aef2fd1f0f0a) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adaptations include paint, rigging, shading, parts and garage lighting. See the [studio credits](../../../apps/bay06/README.md#artwork).
