# Bay 06 · Fitting the original body to photographs

2 January 2027 · Local development and private CPU research

Bay 06 still falls short of the Most Wanted garage reference. The shape correction moved the roof and upper sides on three reviewable models. It left the largest visual gap unresolved. Real headlights and tail lights have distinctive recesses, reflectors, lenses and panel gaps. Changing the outline does very little to recover those details.

## What reaches the editor

The [per-body checks](coverage.csv) use the actual game rigs. One row represents a base body. The 709 additional trims use the 549 bases, giving 1,258 choices. Counts below cover one representative setup per part. A cut means the original node disappears or its geometry changes. A measured edge or lens requires a separately fitted surface. These checks cannot establish visual quality, watertight seams or full slider clearance.

| Garage check                                        | [Previous local pass](../bay06-depth/README.md) | Current local pass |
| --------------------------------------------------- | ----------------------------------------------: | -----------------: |
| Circuit front bumper, stock changed / edge measured |                                       549 / 529 |          549 / 529 |
| GT rear bumper, stock changed / edge measured       |                                       548 / 537 |          547 / 541 |
| Vented skirt, stock changed / edge measured         |                                       549 / 549 |          549 / 549 |
| Matrix LED, stock changed / contour measured        |                                       383 / 331 |          386 / 349 |
| Edge line, stock changed / contour measured         |                                       300 / 229 |          312 / 264 |
| Supported GT wing mounts                            |                                             543 |                549 |
| Factory wing Delete available / stock cut           |                                         97 / 96 |            99 / 98 |

- Section fitting follows 53 assemblies on 49 bodies, including wraparounds and separate tailgate lenses. It intersects the factory triangles with section planes, checks the mirrored side, then keeps only reviewed shell pairs. It preserves the rest of shared glass or trim. Fifteen assemblies previously had no detected cut. Older partial replacements account for the other 38.
- The XT4 has one front lens pair and two independent rear pairs inside a shared glass buffer. The source mesh, replacement mesh and first visible surface were checked at 36 locations. The largest sampled difference was 21 mm. The five style checks cover the XT4, 280Z, Cruze, C-HR and Eldorado, including independent controls and restoration. These mounts come from the stock mesh.
- The other five shared-buffer cases caught by the older test now compare the entire original triangle multiset across both lamp ends and the retained glass. The tagged lamp sweep now binds the rig exactly as the editor does. The fleet audit separately recognises identified factory lenses without a conventional tag.
- Four more Formula cars follow paired floor edges. The F2001 fits two webs to the existing plates. The drop in rear cuts corrects a false positive. The M23 has no diffuser there and its mount now preserves 864 engine and suspension triangles. The ZIL-130 also uses an accessory. Neither earns a stock removal.
- GT wing supports use 423 measured footprints and 126 separately checked mounts. The final six supports were tested for contact, obstruction and lost backing. The Audi R18 and Lancia 037 now remove the factory blade or lip. The R34 has a separate removable node.

## Finding photographs

The [offline workbench](../../../scripts/bay06/photos/README.md#from-walkarounds-to-editable-meshes) deduplicates by body, downloads bounded batches, compares candidate generations and exports a private review sheet. This run found possible [MAD-Cars](https://huggingface.co/datasets/yandex/mad-cars) walkarounds for 225 bodies representing 679 choices. The local index holds 69,963 captures. Family names do not establish generation or trim.

The [Commons category API](https://www.mediawiki.org/wiki/API:Categorymembers) returned category leads for 480 bodies. Only 142 had a more specific title than the family. Across the two sources, 496 bases or 1,184 choices have a lead. The remaining 53 bases represent 74 choices. A sample of 20 categories produced 39 distinct large file-page references with angle hints and [image metadata](https://www.mediawiki.org/wiki/API:Imageinfo). Those are leads for reference review. Follow the [individual file terms](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia). The solver never combines unrelated photographers’ cars into an orbit.

We also examined the [3DRealCar toolkit](https://github.com/xiaobiaodu/3DRealCar_Toolkit) and [data access](https://xiaobiaodu.github.io/3drealcar/download.html). Calibrated RGB-D scans are useful for validating how far relative depth drifts. We did not use those archives or count them as matched cars.

The new intake downloaded 648 images from 27 walkarounds. Twenty-four passed camera and image checks on at least one candidate. Review excluded a tall canopy on an open-bed Amarok, an oversized GT86 wing and an older Supra. Even the wrong-generation Supra produced a usable camera score. The final depth study used 18 new and six previously reviewed captures across 15 bodies, representing 68 catalogue choices.

## Fitting and independent checks

We calibrated 413 views. Only the primary training split drives the fit. After registration, 182 training depth maps supplied 43,680 sampled surface constraints. The remaining comparisons include 59 reserved primary frames and 150 frames from nine separate captures. Of these, 55 and 134 respectively passed depth registration.

[Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small/blob/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/model.onnx) estimates relative inverse depth. The source mesh establishes scale and offset. The solver projects visible pixels onto their actual triangles, interpolates motion at the vertices and fits surface-normal offsets alongside the silhouettes. A smooth field moves the upper body, glass and trim together. Wheel points and the lower body are locked. Very narrow faces on the 2111 and ix35 exposed folding and numerical instability. The solver now constrains threatened faces using exact derivatives and checks the final float32 geometry.

For acceptance, training error must fall, no triangle may invert, and held-out silhouette error must drop more than 2% with a majority of views improved and no view more than 0.3 pixels worse. At least three registered held-out depths must remain, with 98% common coverage per view. Their average error must beat both stock and the silhouette-only fit. Repeat those tests on the entire independent capture when available.

| Research profile | Reserved outline error | Reserved depth error | Second capture, outline / depth error | Peak movement |
| ---------------- | ---------------------: | -------------------: | ------------------------------------: | ------------: |
| Chevrolet Cruze  |                  −7.2% |                −2.7% |                         −9.7% / −0.9% |         30 mm |
| Lamborghini Urus |                  −4.2% |                −0.4% |                         −2.9% / −0.6% |         21 mm |
| Cadillac XT4     |                  −3.3% |                −0.3% |                           Unavailable |         19 mm |

Relative changes use the same camera and stock calibration. They do not measure physical accuracy. These three bases underlie 20 choices. Individual trim fidelity remains unverified. The 12 other bodies stayed stock. For example, the 2111 improved on the outline but lost depth agreement. The C-HR improved on its first orbit but missed the second. The Corrado failed to beat the silhouette-only control.

The private gallery contains 209 original photographs with optional stock, candidate, model lamp and detected lamp overlays. The [ColCar detector](https://huggingface.co/beaunix/colcar-vision/blob/e7339008e63e60891ad7d030735561072439a362/car_parts_model.onnx) supplied 177 lamp detections of at least 80 pixels with confidence at least 128/255. Of those, 159 had at least 20 visible tagged pixels at the corresponding end on both meshes. Median intersection over union went from 33.4% to 34.1% across all candidates, including rejections. On Cruze and Urus it fell slightly. Camera error, missing labels and detector errors also affect this score. Local lens outlines and panel seams need direct review.

## Verification and next work

The two-stage run reproduced the camera manifest, fit report, lamp measurements and catalogue queue byte for byte. The real editor binding matched 753,334 vertices within 0.000001 m and every one of the 653,722 ordered triangles for the three accepted shapes. Reapplying representative modifications retained the existing mounts, cuts and measured contours. No research data or profiles are included in the public game.

Browser appearance remains unverified. The previous guarded Chrome session stopped on a graphics failure. Metal reported GPU memory exhaustion. We ran CPU geometry checks only and did not retry or bypass the guard. The previous study’s screenshots show the earlier revision.

Next, compare manually marked lamp corners, beltlines and wheel centres on the same car against each projection. Build local surfaces around those verified anchors. Inspect stock, fitted and restored geometry at identical close-up angles once graphics testing can resume. Collect matched captures for missing bodies, especially the XT4 second car. Keep separate checks for panel identity, replacement contact, material response and visual likeness.
