# Bay 06 · Rebuilding body shapes from photographs

2 January 2027 · Local experiment on the 1,258-choice garage. The current release is documented in the [earlier comparison](../bay06-fit/README.md). This work has not been pushed or deployed.

**One editable photo fit cleared the initial checks. Six of eight walkarounds yielded a rough surface.** A silhouette helps with the sweep of a roof or the width of a hatch. It cannot identify recessed lamps, panel boundaries, badge details or the hardware behind a bumper. The garage still falls short of the visual benchmark.

## What changed in the editor

The left column shows the previously released source at 00381b3. The right shows the local game with the same paint, camera and garage. These are Chrome captures of game assets, independent of the private photo fits.

![Lada 2111, Volvo 240 and Porsche 911 RWB before and after fitting the optics](body.jpg)

- The Lada's white rectangles now have individual optics. The Volvo gains a divided lamp and amber corner. The RWB gains a measured projector cavity. The sparse bodywork and hard edges of these models are still visible.
- Three reviewed four-door shells use the two sets of side windows, door pull extents and rear axle positions to place paint seams. A first pass crossed the Passat's rear handle. The revised edge clears the pull and turns ahead of the tyre. These are shaded seams on the closed panel. They do not create opening doors.
- The next comparison shows stock and modified versions of the Passat B3, BMW M3 E36, Nissan Sentra B17 and Lamborghini Veneno. The kit uses Circuit front, GT rear and wing, Vented skirts, Matrix LED and Edge line. The Veneno loses the tall stock assembly. The kit still has a generic visual language on several cars.

![Four standard cars and their modified counterparts](parts.jpg)

## Photo experiment

[Reproduction steps](../../../scripts/bay06/photos/README.md) · [Per-model replacement audit](coverage.csv)

The [MAD-Cars index](https://huggingface.co/datasets/yandex/mad-cars) contained 5,884,329 rows. Deduplication and label validation left 69,963 captures and 5,674,316 distinct frame IDs within them. Of 69,826 captures with at least 12 views, 15,959 matched 162 model families. Matching used exact normalised make and family names, with explicit aliases. Candidate coverage was 225 of 549 base bodies plus 454 shared trims, or 679 of 1,258 catalogue choices. The other 324 base bodies need additional sources or verified aliases. A family label is insufficient to identify a generation. The Supra set showed an A90, even though a 1993 Supra also matched the name.

Nine selected captures supplied 144 frames, including a second independent 2111. Images, index, profiles, numerical reports and reconstructed meshes remain local for research under the dataset's noncommercial terms. No photo-derived geometry is present in the ordinary game bundle.

1. Decode the pinned GLB and preserve its submesh labels, full triangle order and wheel frame. Use the [pinned vehicle segmenter](https://huggingface.co/unileon-robotics/YOLO8-ONNX/blob/66e5888954d3454da709847e77b36df31f756aa9/yolov8n-seg.onnx) on CPU. Exclude duplicate images, clipped vehicles and poor masks.
2. Search both orbit directions, allow variable speed, then estimate camera yaw, elevation, scale, offsets, roll and focal length against the original mesh. Frame numbers do not encode angles. Reserve angularly diverse test views while retaining coverage of all four sides.
3. Intersect the training silhouettes on a grid with 144 cells along the longest dimension. Extract a closed surface with marching tetrahedra. The hull uses the original car for scale and camera registration. The surface itself comes from the silhouettes. Concavities invisible in every outline remain filled.
4. Separately solve vertical and lateral displacements at seven longitudinal stations on the labelled model, capped at 60 mm per coefficient. Lock the lower body, test wheel positions, retain UVs and indices and transform normals with the inverse transpose of the deformation. Reduce displacement when triangles fold.
5. Compare the new and existing convex envelopes in 64 screen directions, with each test camera fixed for both projections. Require lower training error, at least 2% lower test error, improvement on a majority of test views, no increase over 0.3 pixels on any one test view and no detected flips. These are engineering screens. Camera fitting used the original shape and the masks, so this is neither a calibrated dimensional survey nor a score for photorealism.

| Reviewed target | Test error before → after in pixels at 640 × 480 | Outcome |
| --- | --- | --- |
| Lada 2111 | 1.574 → 1.343 | Four of four improved. The separate silver wagon improved from 1.465 to 1.285 on average across 16 photos, with 14 improved. All 5,469 fitted vertices matched the editor within 0.00001 m. |
| Hyundai ix35 | 1.238 → 1.231 | Two flipped triangles remained after reducing the deformation. |
| Toyota GR Supra A90 | 0.797 → 0.800 | Worse on test views. |
| Toyota GT86 | 3.045 → 2.991 | Improvement under 2%. The photographed wing also differs. |
| Nissan Sentra B17 | 0.838 → 0.831 | Improvement under 2%. |
| Lada 2106 | 1.265 → 1.251 | Two flipped triangles remained. |
| Lada 2104 and Toyota C-HR | No qualified split | Insufficient independent directions after calibration. |

The difference on the 2111 is small at garage zoom. Some offsets reach the cap. Keep it in review. Next, obtain multi-view landmarks at glass corners, axle centres and lamp edges, check a second example of every candidate generation, and compare donor geometry with depth data where available. [3DRealCar](https://xiaobiaodu.github.io/3drealcar/download.html) and its [toolkit](https://github.com/xiaobiaodu/3DRealCar_Toolkit) provide a possible source of calibrated RGB-D captures. They were not used in this run. For uncommon bodies, the same runner accepts local photo sets with recorded source and usage terms.

## Replacement audit

The fleet check decodes all 549 base rigs, verifies scale inputs for 709 trims, verifies original buffers stay intact, then builds representative parts. A changed buffer means a source was cut, removed or hidden. A measured contour means the cut followed a probed edge. Neither proves a watertight join, a correct OEM shape, or success for every style and combination.

| Slot | Earlier | Current |
| --- | --- | --- |
| Circuit front, measured contours | 522 | 527, with source changes on all 549 |
| GT rear, measured contours | 519 | 522, with source changes on 548. The ZIL-130 has no matching low stock guard. Its new tubes clamp to the frame. |
| Vented skirts, measured contours | 483 | 536, with source changes on all 549 |
| Matrix LED, source changes | 313 | 332, including 280 measured seats |
| Edge line, source changes | 268 | 280, including 209 measured seats |
| GT wing, fully probed or special mounts | 526 | 541, comprising 426 direct pairs and 115 adapters, rails or masts |
| Factory spoiler removal | 59 | 66, including 65 triangle removals and the R34 visibility group |

An additional 31 lamp assemblies across 24 rigs have measured source geometry. Ten rigs gained stock projector banks. The survey left 50 ambiguous meshes unassigned. Do not cut a part based only on a symmetric bounding box. The eight unconfirmed GT mounts are the F-150 Baja, both Model T rigs, Audi R18, Lancia 037, McLaren MCL36 Gulf, Renault RS19 and Ariel Nomad. Further checks must distinguish structural supports from a spare tyre, fabric roof, fender or remaining factory wing.

## Verification scope

The local Chrome check used a fresh profile and synthetic player, exercised selection, editing, version history, reload, responsive headers and account isolation, and exported 2560 × 1457. Separate views compared the base, modified car and review fit. The local HTML inspector allows independent outline toggles over four held-out photos. Public release state remains unchanged.
