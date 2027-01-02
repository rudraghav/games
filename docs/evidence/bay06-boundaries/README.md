# Bay 06 · Where the replacement meets the car

2 January 2027 · Local editor and private geometry review

The garage still falls short of the Most Wanted visual target. The richest evidence is on the Sentra B17. A straight-on measurement missed a left-to-right offset in the front openings. The first angled check reached the replacement close to the stock surface on 52 of 90 rays. Independent sections and a recessed insert brought that to 90 of 90. The same process caught a gap around the GT86 light at oblique angles.

## Changes to the garage

The [fleet audit](coverage.csv) covers the 549 distinct bodies used by 1,258 catalogue choices. The remaining 709 choices share geometry. Counts use one representative configuration. A cut means that stock geometry was hidden, detached or changed. A measured rim or seat means the editor used actual geometry for the fit. Neither establishes complete visual coverage.

| Local test                                         | [Prior pass](../bay06-refine/README.md) | This pass |
| -------------------------------------------------- | --------------------------------------: | --------: |
| Bodies with at least one measured window frame     |                                     395 |       450 |
| Frames on every detected glass area                |                                     279 |       326 |
| Windscreen / rear glass                            |                               340 / 290 | 393 / 329 |
| Left / right windows                               |                               357 / 352 | 410 / 409 |
| Matrix LED front, stock changed / measured seat    |                               386 / 349 | 386 / 350 |
| Edge line rear, stock changed / measured seat      |                               312 / 264 | 313 / 265 |
| Circuit front bumper, stock changed / measured rim |                               549 / 529 | 549 / 529 |
| GT rear bumper, stock changed / measured rim       |                               547 / 541 | 547 / 542 |
| Vented skirt, stock changed / measured rim         |                               549 / 549 | 549 / 549 |

- **Glass and door seams.** Extract the exterior edge of a thick pane only when the surfaces have compatible areas, spacing and coverage. Use the recovered GT86 glass separately from the mirrors, seals and 48 triangles of folded cowl trim. The six panes contain 800 triangles. The Duster, Tucson and Countryman now follow measured glass and handle positions with clearance for the rear wheel. These are model-specific door outlines. They do not turn the doors into moving panels.
- **Lights.** The section fitter now covers 54 bodies. Match a translated pair using its topology, size, relative shape and independently measured centres. Split the exposed cover off shared glass. Retire the GT86 projector assembly only if its topology and transform still match. Keep the Sentra and Giulietta tailgate lenses separate from the wing lenses. Restore each end independently. Tangents in 3D keep round projectors defined on nearly vertical sections.
- **Reflectors.** Matrix LED, Edge line and Pixel array use a shaped bed with emitters, sloped reflective cells, a sealing strip and clear cover on compatible section fits. Facets share indexed vertices by material. On the XT4 the six Pixel array sections dropped from 152,496 to 63,392 triangles during implementation. This measures triangle count only. The insert is procedural. Photographs through a cover cannot establish the optical design behind it.
- **Bumpers.** The 930 and Diablo SV measure the surviving ledge above or behind the original guards and apron. The Ranger XP and EV carriers sit against the chassis clear of the drivetrain. The M23 and ZIL-130 still have no stock rear bumper cut in this configuration.

## From photographs to 3D

The [workbench](../../../scripts/bay06/photos/README.md#surface-detail-and-replacement-checks) keeps the original images and derived files inside the ignored study directory. The game uses its own mesh measurements. The study uses [Yandex MAD-Cars](https://huggingface.co/datasets/yandex/mad-cars) under CC BY-NC-SA 4.0. No photographs, calibration files, depth maps, fitted curves or photo-derived mesh assets are in the deployable content.

We screened 240 more frames from 12 walkarounds. Two matched well enough for this batch, a Kia Sportage SL and a first-generation Volvo XC90. We kept 18 cameras from each. A plausible silhouette alone would also have admitted a Mazda3 sedan against a hatchback, and a newer Countryman against the earlier body. Generation, body style and trim review remains necessary.

The combined private run covers **17 distinct bodies associated with 85 choices**. It uses 449 calibrated photographs from 26 walkarounds. The 232 training views alone contribute to the curves. We reserved 67 angles of those cars and all 150 images from nine additional walkarounds. A second walkaround must pass separately when available. Sharing a base does not independently verify a trim.

1. Verify image, camera-list and rig identity. Rasterise the first visible triangle at each pixel. Reject occluded samples and inconsistent relative depth. Where a new binding only reordered faces, verify every ordered triangle corner including duplicate faces.
2. Accumulate segmentation, contrast, crease and bright-patch evidence on front, rear and side views of the mesh. Require distinct directions at least 12 degrees apart. Exclude tyre arcs from door searches and keep partial door labels from drawing through the middle of a pane.
3. Refine boundaries along local gradients. Split lines at unseen areas or depth jumps. Save triangle indices and barycentric coordinates. Re-evaluate them before exporting the checked line groups in metres.
4. Reproject into the reserved cameras. A usable view must expose at least 35% of the samples and six distinct pixels. Image support requires a nearby edge, with class-specific checks for masks, brightness and dark creases. Each set needs at least 60% weighted support and a strict majority of supporting views. Reflector cues need two positive views per set. Hand-labelled examples are still needed to measure the precision of these automated checks.

| Curve type      | Proposed fragments | Passed primary reserve | Passed all available sets | Bodies with a passing fragment |
| --------------- | -----------------: | ---------------------: | ------------------------: | -----------------------------: |
| Lamp boundaries |                 83 |                     44 |                        33 |                             12 |
| Reflector cues  |                 62 |                      3 |                         1 |                              1 |
| Window edges    |                275 |                    186 |                       167 |                             17 |
| Door seams      |                 60 |                     10 |                         7 |                              3 |
| Bumper joins    |                 81 |                     36 |                        27 |                              9 |

All 60,664 sample addresses round-tripped on the current geometry. The 235 passing fragments contain 26,659 points. The gallery switches between the original photograph and a flat-shaded view of the actual triangles through the same camera. It makes missing geometry, alignment drift, reflections and rejected fragments inspectable.

## Does the new part occupy the opening?

The shell search groups connected surfaces across coincident UV seams, requires a unique reciprocal partner and looks for photo evidence on both sides. Of 25 proposed lamp pairs, 14 passed the photo checks on nine bodies. The next test casts rays from those cameras into the actual stock and customised editor rigs, with the Circuit front and GT rear bumper selected. It checks one end at a time.

A ray must first reach the expected stock island within 3 mm of its back-projection. The replacement must be the first visible measured assembly within 30 mm along the same ray. A complete sample requires that the stock geometry disappear, every sampled ray pass and at least three rays land per side in each capture. The 30 mm bound allows oblique views. A visual review must still check alignment around the entire rim.

| Body                 | Rays on replacement / stock | Complete pairs / checked |
| -------------------- | --------------------------: | -----------------------: |
| Nissan Sentra B17    |                   198 / 198 |                    2 / 2 |
| Toyota GT86          |                     18 / 18 |                    1 / 1 |
| Chevrolet Cruze      |                   216 / 216 |                    3 / 3 |
| Alfa Romeo Giulietta |                     30 / 30 |                    2 / 2 |
| Honda S2000          |                     12 / 12 |                    1 / 1 |
| Volkswagen Corrado   |                     12 / 12 |                    1 / 1 |
| Volvo XC90           |                     18 / 18 |                    1 / 1 |
| Toyota C-HR          |                   147 / 180 |                    0 / 2 |
| Kia Sportage SL      |                       0 / 6 |                    0 / 1 |
| **Total**            |               **651 / 690** |              **11 / 14** |

The first GT86 trial passed 10 of 18, and the Sentra rear passed 95 of 108. A 9 mm recess everywhere then interfered with chrome and trim in several housings. A shallower bed on backed sections and a flush fit only in tested cavities preserved both the emitters and the seating. These camera samples guided development. They are regression cases. A fresh capture is still needed for independent evaluation.

## Remaining work

The C-HR lost 32 front rays and one rear ray. The Sportage's outer red shell and inner clear pieces overlap. The editor leaves that original shell present. Do not promote it from one photographed side. Measure separate aperture and insert surfaces, then rerun the reserved cameras. Door seams and reflectors especially need closer, less reflective views and independently marked examples before any automatic cut is credible.

This was a CPU check. The last guarded browser session reported Metal GPU memory exhaustion and stopped. There was no browser retry. The visual target still requires stock, change and restore comparisons in the running garage, including grazing reflections, panel gaps, wheel arches and lighting under multiple angles.
