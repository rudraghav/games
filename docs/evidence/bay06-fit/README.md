# Bay 06 · Photo and part fit review · 2 January 2027

[Open the garage](https://games-seven-black.vercel.app/bay06) · [Per-model results](coverage.csv) · [First rendering study](../bay06-catalog/README.md)

We are building a browser garage for customising and saving real-car builds. At normal garage zoom a player should recognise the car by the lamps, windows, panel breaks, wheels and stance. A replacement should displace the old part, follow the original opening and come off cleanly when the player selects Stock. Most Wanted is the minimum visual reference. The catalogue still falls short of that goal.

## What we saw

These are crops of the running production build in a separate Chrome profile with a local test player. The paired columns keep paint, camera, room, lamp choice, wheel setting and finish fixed across revisions. The left column uses the previous deployed code. The LFA, R32 and A90 are in that order. The cars use controlled settings, including Stock wheels. The previous A90 new-build preset used aftermarket wheels.

![LFA, R32 and A90 seen from the same angle before and after](before-after.jpg)

- **Lexus LFA**. [White LFA photograph](https://commons.wikimedia.org/wiki/File:Lexus_LFA_001.JPG) and [rear view gallery](https://rmsothebys.com/auctions/pa23/lots/r0021-2011-lexus-lfa/). We saw a black triangle instead of the projector and reflector, an absent mirror, a crease without a dark intake, and no distinct rear outlets. The revision adds paired optics, amber markers, door and hood lines, mirrors, a fitted intake, vent mesh and three stock exhaust bores. The original arch and roof contours are still angular.
- **Skyline GT-R R32**. [Front, side and rear photographs](https://rmsothebys.com/auctions/az17/lots/r241-1989-nissan-skyline-gtr/). The windows and mirror inserts shared an opaque trim mesh. Splitting them restored glass, tint and print controls. New cabin volumes, wheel well liners, door seams, sill trim and paired optics give the side more depth. The pillars, nose, grille and painted shoulders still need more accurate curves.
- **GR Supra A90**. [Red GR Supra studio references](https://www.motortrend.com/features/1901-2020-toyota-supra-the-wait-is-over) and [road photographs](https://www.motorauthority.com/news/1123043_first-drive-review-2020-toyota-supra-is-fast-and-frenetic). The white headlamp slab and solid-looking wheels dominated the old render. Three projector modules now sit in each lens and the faces have swept branches with separate machined strips. The front fender and door reflections still show the shape of the coarse source mesh.

[Photo-matched paint studies](studio.jpg) use the new wheel finishes, factory lighting choices and approximate reference paint colours. They show the three live 3D models. No reference photographs were composited into the renders.

## Replacements and the failures that informed them

![Same Circuit front bumper, GT rear and wing, Vented skirts and Matrix LED lights in both builds](custom-parts.jpg)

1. A universal box left much of the original Supra headlight visible. The fitter traces the stock aperture and clips even triangles with all corners outside it. Nine front styles can use a measured contour. The three featured cars also recognise their actual lens assemblies by geometry signature. Switching on the lamps keeps indicators separate.
2. We found duplicate red discs on the R32 only after turning the camera around. The LFA lights sat down inside the air outlet. Both meshes were labelled as trim. Rear replacements now retire the original assemblies and occupy four R32 sockets or the LFA's swept pair. All 15 custom styles were exercised on each. The R32's separate factory spoiler loses 100 triangles before fitting a GT wing. The horizontal window frame in the workshop remains visible behind it.
3. Flat bumper returns could leave a gap even where the outer shape looked plausible. The fitter samples retained bodywork and seats the upper return on it. The skirt cut follows the sill, with unreferenced vertices removed from clipped buffers. Independent rays on the R32, LFA, RWB 911 and Corolla E90 check actual bumper contact to 0.1 mm at sampled stations and inspect both sill cuts.
4. A wing foot could touch centrally and hang off an edge. The solver searches the deck in 16 mm increments. Each candidate must support 21 locations per tilted plate within 6 mm. Six additional stock assemblies have explicit removal rules, including the Gallardo and Civic EG6. Topology checks stop cuts if the source changes.
5. Six selected wheel rigs now use measured casts with responsive tyre, spoke and brake controls. On the Lada, 1,352 wheel triangles lived in the paint mesh and remained over the new rims. They now belong to their respective hubs. Colour, steering, camber and wheel swaps follow the hub. Tests measure floor contact at all 24 corners. This does not establish arch clearance through full suspension travel.
6. Screening vehicles with no identified glass for bilateral trim at window height exposed six more separate sheets on the BMW B10 E39, Ranger, Lada 2111, RWB 911, Passat B3 and Volvo 240. Each signature must match. Each has four verified print regions. The Volvo sunroof stays outside those regions.

![Factory rear, previous kit with residual lamps, then refitted kit, LFA and R32](rear-lamps.jpg)

## Why a browser can do this

[Three.js's car demo](https://threejs.org/examples/webgl_materials_car.html), [its source](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_materials_car.html) and the [PlayCanvas Polaris configurator](https://playcanvas.com/industries/configurators) demonstrate real-time vehicle rendering on the web. Keep Three.js. A different renderer will still draw a missing reflector as a blank panel. [Turn 10's account of making Forza vehicles](https://www.thedrive.com/features/what-happens-when-forza-wants-to-put-your-car-in-an-iconic-racing-game) describes scanning or fitting geometry to photographs from many angles.

We inspected the [Most Wanted 2005 garage Supra](https://needforspeed.sk/gameinfo.php?id=64), [additional in-game captures](https://www.team-bhp.com/forum/shifting-gears/15618-nfs-most-wanted-cars.html) and [Heat's Skyline garage](https://www.actugaming.net/need-for-speed-heat-vendre-ses-voitures-282204/). The 2005 car already separates reflector circles, black window trim, wheel lips and sculpted openings at small screen sizes. Heat makes panel curvature visible with long light strips and contact shadows. Those are different generations from our A90 and R32. We used them to compare legibility, materials and garage lighting, never as geometry donors. The [automotive lighting video](https://www.youtube.com/watch?v=zGCYgZWzArM&t=561s) supplied chapter leads on reflections and emissive lights. We checked its chapter list only.

- [Physical paint](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) already has separate clearcoat and base roughness. Our earlier survey found UVs in just 229 of 549 assets. Five orthographic depth projections read from both ends now estimate occlusion per painted vertex without requiring texture coordinates. The shader attenuates indirect diffuse and glossy reflections inside recesses. It preserves direct light and the selected pigment. Results are cached per geometry. A newly cut panel gets a fresh bake. Separate parts cannot leave a baked shadow behind after removal.
- The [Khronos PBR Neutral curve](https://github.com/KhronosGroup/ToneMapping) is now available in Photo mode under Camera. At the same exposure, Neutral gives the Skyline a deeper blue. Filmic remains the default for existing framing and finishes. Neither solves missing contours.

![Same R34, exposure, angle and studio under Filmic and Neutral](tone.jpg)

## What the automated sweep proves

The [CSV](coverage.csv) records one row per decoded model. A 1 means the named criterion passed. All 709 additional trims returned finite positive scale values on their corresponding base. They share geometry. This covers 1,258 selectable records, 549 direct rigs and one representative part choice per category. No claim of 1,258 independently rebuilt cars or exhaustive permutations.

| Check | Observed out of 549 | What was measured |
| --- | --- | --- |
| Paint | 549 | Finite shade values and at least one occluded sample |
| Circuit front | 549 built, 549 changed, 522 with a cut contour | Includes 19 open-wheel nose assemblies detached before fitting |
| GT rear | 549 built, 548 changed, 519 with a cut contour | No original panel change measured on the ZIL-130. Inspect its high bed and separate light support before cutting anything |
| Vented skirts | 549 built, 549 changed, 483 with measured contours | Other bodies use the conservative cut |
| Matrix LED | 325 with identifiable front lenses, 313 changed, 261 with a measured seat | A changed source can retain an outer border |
| Edge line | 312 with identifiable rears, 268 changed, 197 with a measured seat | Separately mounted hardware and round cups have their own methods |
| GT wing | 425 fully probed pairs, 101 special mounts, 23 unresolved | Special mounts use adapters, rails or masts. The last 23 lack full confirmation, including the GT-One and 919 |
| Factory spoiler | 59 support Delete | 58 triangle cuts and one R34 visibility group. Many sources lack a separate stock wing |

Built means a valid indexed replacement mesh was generated. Changed means at least one original buffer was cut, removed or hidden. A bumper or skirt change is tested in isolation. Lamps and the wing share a separate setup. These checks cannot prove the entire original assembly disappeared or that a part fits at every angle. Run the [documented fleet check](../../../apps/bay06/README.md#build-and-check) to reproduce the table. An earlier wing-only scan found 528 supported, while the combined setup found 526. Use the combined result for planning.

## Next work

Start with sources that have no distinct lamp geometry or only a few thousand painted triangles. Capture matched front, side, rear and grazing views with lights on and off. Replace coarse shells from better multi-view material where outlines disagree, then split the fascia, glass, marker and mounting parts before export. Keep wheel pivots, stock restoration, paint regions and saved recipe IDs stable. Inspect the 23 unresolved wing supports and the ZIL rear. Measure full tyre travel, mobile frame time and memory before increasing mesh density. The [collision and raycast library](https://github.com/gkjohnson/three-mesh-bvh) is a candidate for those offline clearance checks.

## Credits

All screenshots are local Bay 06 browser captures. Adapted rigs, geometry, lighting and material studies use [LFA by yokatann](https://sketchfab.com/3d-models/low-poly-lexus-lfa-56c3a62e5bb645d8afaf1dcfa4b665ea), [R32 by W1ZZERZ](https://sketchfab.com/3d-models/low-poly-nissan-skyline-gt-r-viii-r32-f7865db326074f28a9f08e2b0a8b6540), [A90 by BedoyaCamilo](https://sketchfab.com/3d-models/toyota-gr-supra-low-poly-dde99250ad09409499862d4436523fcf) and [R34 by ARjun.JS](https://sketchfab.com/3d-models/gtr-r34-f040d64eefbb41fc9766aef2fd1f0f0a) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Release verification

The [application commit](https://github.com/rudraghav/games/commit/d1ed3d146d9fb78f043346ee89421d5f665d67bf) was built from main at `2038337`. Its garage source tree is `0f05fef14102f23810176559a91a57ad4e5b174e`.

| Check | Result |
| --- | --- |
| Local | 79 garage tests with the optional raw lamp survey enabled, the separate 549-model audit, formatting and catalogue checks passed. The frontend and tooling report `verify-261389b64292471eb3f9022ee4e95dcc` passed 2,558 web tests, types, lint, builds, size budgets, module boundaries, five graphics guard cases and 58 tooling tests. |
| Local browser | `verify-b66ad83337b94a9a8b0f8cdd0dd6a144` passed desktop and phone discovery and account return. Six additional home and search checks passed. A prior run was stopped during browser type-checking when the host reported memory pressure. It had yet to launch Chrome. We resumed after normal readings with a fresh temporary profile. |
| Studio | Local controlled player, account isolation, edits, version saves, reopen and photo export passed. Reset restored Filmic at desktop and 320 px. Neutral produced a 2560 × 1457 PNG and restored the 1440 × 820 canvas. Hosted checks stop at sign-in. No personal session was used. |
| Production | One 7,909-file upload, deployment `dpl_6wZ4s41QhARdvA7Fua7fS2C5XYn6`. Alias, READY, both source fields, main branch, production project and bom1 verified. Prior deployment `dpl_43FC5WERaPHT4SgMDTACTAWpXTK4` remains the rollback reference. No database change. |
| Live assets | Home, short route, redirect, 123 HTTP checks including expected denials, JavaScript, CSS, both voice files and 23 byte-matched garage assets passed. The hosted build verified all 549 pinned models and previews. |
| Hosted suite | Desktop and phone discovery and sign-in checks passed, as did all 38 server games. The test room was closed with no active membership. All 6,990 runtime fingerprints and owner data matched, migration head `c3e7a51d9b46`. No runtime warnings, errors or HTTP 5xx responses appeared in the checked release window. |
