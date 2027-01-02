# Bay 06 · What a finished car should look like

2 January 2027 · Engineering and art review · [How to play and run the garage](README.md) · [Latest per-model audit](../../docs/evidence/bay06-closeups/coverage.csv)

**The goal is a browser garage where players recognise a car up close, replace individual parts, save different builds and display them in a room they design.** The minimum visual reference is the 2005 Most Wanted garage. The blue Skyline concept sets a more ambitious close-up target. Both still need a visual pass on the running game.

## The Skyline question

The project brief shows an illustrated R34 with the bonnet and door open under three lighting setups. It also zooms in on a bolt-on fender, headlight and wheel. Those are generated design studies. Small details change between views. Treat the controls, dimensions and lighting as design proposals. Verify a specific year, trim and factory assembly against photographs before modelling it.

Below is an earlier **actual browser export** of the R34. It shows the overall proportions, separate glazing, lamp openings and wheel geometry. Follow the white highlight along the front fender. It spreads into a wide patch near the wheel arch. The lamps read as small rings surrounded by dark material. The lower grille has little visible depth and the tyre sidewall has few surface cues. These are useful places to compare revisions.

[![Earlier Bay 06 Photo mode export of a blue Skyline GT-R R34](../../docs/evidence/bay06-catalog/skyline.jpg)](../../docs/evidence/bay06-catalog/skyline.jpg)

[Capture method and artwork credits](../../docs/evidence/bay06-catalog/README.md) · [Same car in Filmic and Neutral](../../docs/evidence/bay06-fit/tone.jpg) · [Source model by ARjun.JS](https://sketchfab.com/3d-models/gtr-r34-f040d64eefbb41fc9766aef2fd1f0f0a) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

The game lists the car as a 2002 R34 V-Spec II. The concept screen says 1999. The [game asset](https://github.com/rudraghav/games/blob/03f127d2f72bd2939f888ce3bc9859aa1b508996/r34.glb) already contains 145 meshes, 511,248 indexed triangles, 52 materials and three embedded images. Its materials declare no glTF normal or occlusion textures. These figures describe the file before the editor adds its own shading and hardware. More polygons alone would leave many of the differences visible.

| Inspect at the same camera distance | Next change to test                                                                                                                                                                  | What a convincing result looks like                                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Front corner                        | Match the clear cover, reflector bowls, patterned indicator, gasket and grille depth to the correct R34. Check the [lamp hardware](src/SkylineLights.ts) against the actual opening. | The two inner reflectors remain distinct with the lamps off. Reflections move across the cover as the camera turns.      |
| Blue fender and door                | Check panel curvature, edge radii and normals under long strip lights. Tune the clear coat and base roughness separately.                                                            | Narrow highlights travel smoothly over the arch, break at the panel gap and continue on the next panel.                  |
| Wheel and sill                      | Inspect the rim lip, hub hardware, disc, calliper, tyre relief, arch lining and ground contact. Bake fine relief into surface maps where it survives camera motion.                  | The tread, rubber, metal and painted brake parts remain distinct at wheel zoom. The tyre clears the arch under steering. |
| Open panels and room                | Inspect the hinge, inner door, bonnet liner, engine bay and seals. Compare studio, workshop and night lighting without moving the car.                                               | Opening a panel reveals credible structure. The car reflects its surroundings and stays grounded in each room.           |

## What the research changed

- **Editing.** The [Most Wanted tuning guide](https://www.gamepressure.com/needforspeedmostwanted/visual-and-mechanical-tuning/z2200) describes model-dependent body kits. Bay 06 aims for finer control over bumpers, skirts, lamps, wings, wheels, paint and decals. The [game comparison](../../docs/evidence/bay06-fit/README.md#why-a-browser-can-do-this) also examines Heat. Preserve each car's identifying features when fitting a new part.
- **Browser graphics.** [Blank Studio's Polestar 3 study](https://www.blankstudio.it/en/research/polestar/) used Three.js, optimised geometry and baked textures. The [Three.js car example](https://threejs.org/examples/webgl_materials_car.html) is a useful material reference. Keep the current browser renderer while testing a detailed car. [Physical materials](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) need suitable lighting and carry a rendering cost. Switching engines would still leave the car-specific artwork to build.
- **Shape from photographs.** The [first walkarounds](../../docs/evidence/bay06-photos/README.md), [depth study](../../docs/evidence/bay06-depth/README.md) and [shape refinement](../../docs/evidence/bay06-refine/README.md) improved alignment on selected bodies. The wrong generation can match a silhouette. A detector can merge a bumper with its grille or tailgate. Confirm identity, visible surfaces and depth before proposing a cut.
- **Detail recovery.** The [boundary study](../../docs/evidence/bay06-boundaries/README.md) and [close-up checks](../../docs/evidence/bay06-closeups/README.md) exposed false matches on chrome. Nine circular candidates passed the first screen. None survived the stricter controls. Photographing a lamp through its cover leaves the reflector depth uncertain. Use a measured or artist-built housing until independent images support a replacement.
- **Source separation.** The [private workbench](../../scripts/bay06/photos/README.md) stores images, depth estimates and fitted curves outside the game. The editor measures its own geometry. Preserve the source, attribution and permitted use for any replacement art.

## Current coverage and gaps

The catalogue offers **1,258 choices** through 549 base records and 709 shared trims. The body filter groups two pairs of records. A shared trim does not count as another independently reconstructed shell. Builds remain private to the signed-in player's browser profile. Cross-device saves and visitor sharing remain future work.

| Evidence at the close-up checkpoint                                                                                                                  | Remaining question                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 613 calibrated photographs on 17 bodies shared by 85 choices. 275 native close-up crops.                                                             | Can another generation or trim be verified from independent angles? The study does not include an R34 photo reconstruction. |
| 49 bodies have fitted door lines. The shader can show a crease on a closed shell.                                                                    | Does the car also have separate opening panels, jambs and hinges? Check the source model.                                   |
| 350 measured front lamp fits and 266 rear fits in representative configurations. All 1,293 sampled lamp rays reached the replacement on nine bodies. | Is the entire rim seated, is the original gone and does the assembly look right from an untested angle?                     |
| 529 measured front bumper rims and 542 rear rims. The Urus improved from 1 to 44 of 50 painted front samples.                                        | Inspect 17 possible overlaps among 2,309 paint and trim samples. Some retained surfaces belong to adjacent panels.          |

## What earns a visual pass

1. Start with the R34. Capture stock, customised and restored versions from the same front three-quarter, side, rear and wheel cameras. Keep exposure, paint and lens fixed. Include the game build, device and resolution with the results.
2. Compare those frames with photographs of the correct vehicle. Inspect the same features while orbiting. Check that the original pieces disappear, adjoining trim survives and Stock restores the opening. Save and reopen the build.
3. Measure frame time, memory and edit response with panels open. The proposed targets are 60 fps on a laptop and 30 fps on a midrange phone. Neither target is established by the geometry tests.
4. Repeat the process on a second body with different proportions before extending the tooling across the catalogue. Record what required hand fitting and what generalised.

The [guarded graphics checks](../../tests/browser/README.md#graphics-safety) stopped on a Metal memory failure during earlier work. The latest improvements have CPU and build evidence. The export above predates them. A new visual comparison is still due.
