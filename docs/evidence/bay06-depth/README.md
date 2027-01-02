# Bay 06 · Depth, part detection and real replacements

Local study, 2 January 2027. The catalogue has 549 distinct base bodies and 709 shared trims. The garage still falls short of the Most Wanted visual target. The largest remaining problems are missing or simplified body detail, generic hardware and incomplete separation of the original parts. The private [workbench](../../../scripts/bay06/photos/README.md) now runs the full catalogue and reviewed photo sets with one command.

## What changed in the game

These are captures of game geometry in a separate Chrome profile. The left column uses the previous local game at `ed8a5f13`. The right shows this pass with the same cameras, paint and garage. Both use Circuit front, GT rear, Vented skirts, Matrix LED, Edge line and a GT wing. The new captures also select Polished window surrounds. No experimental photo geometry was used.

![DB9, 911 GT3 R, Skyline R33 and Emira with the same kit before and after fitting](lights.jpg)

The LEDs on the DB9, GT3 R and Emira previously sat below the headlight opening. Now the same style follows each lens. The R33 and GT3 R had a second wing visible below the GT blade. The R33 required closing the two lid openings after extracting its painted stays. The DB9's old wing was a complete trim mesh. The GT3 R now keeps just one blade.

![BMW 320i GT, Porsche 911 RWB and Skyline R33 from behind before and after](rear.jpg)

The BMW's new pane follows the original light cavity. Its wider edge exposed a bracket collision. The support solver now includes fitted optical panes when checking for obstructions. Four Formula cars had generic rear lights occupying the mount. Their new sockets use measured rear surfaces, checked with stock and GT wings. The RWB loses the tall factory blade. The R33 keeps its centre brake strip and indicators while the four individual dishes change.

### Stock compared with fitted

![DB9, Audi RS7 and Lotus Emira in stock and modified form](stock.jpg)

On supported front sections the Circuit bumper samples the nose curvature, setback, height and width. It uses these to position the brake ducts, grille, fins and raised ridges on the same perforated surface. The central intake still has a similar design between cars. The RS7's paint surface and simplified interior remain easy to distinguish from real photos.

![Lada 2111 side windows with standard and polished surrounds](trim.jpg)

The surround follows closed boundaries of the actual glass. The solver welds coincident vertices at UV seams, rejects branched or implausible paths, then sweeps a shallow rolled lip. The old glass meshes and build format are unchanged. Deleting the added trim leaves the glass intact. On the 2111 the browser check changed the left windows, confirmed persistence, deleted the surround and restored factory settings.

## Fleet checks

The [per-body worksheet](coverage.csv) comes from the game audit alone. Each column records a boolean on an actual decoded rig. A source change means removal, hiding or replacement of the original buffer. A measured rim follows a probed edge. A confirmed mount uses the contact footprint or a separately checked fixture. These checks leave visual, clearance and watertightness review open, especially at slider extremes. The audit exercises one representative configuration for each part and checks scale values for all 709 trims.

| Test on 549 bodies               | Previous study | This pass |
| -------------------------------- | -------------: | --------: |
| Circuit front with measured edge |            527 |       529 |
| GT rear with measured edge       |            522 |       537 |
| Vented skirt with measured edge  |            536 |       549 |
| Matrix LED source changed        |            332 |       383 |
| Matrix LED measured contour      |            280 |       331 |
| Edge line source changed         |            280 |       300 |
| Edge line measured contour       |            209 |       229 |
| Stock wing removable             |             66 |        97 |
| GT wing with confirmed footing   |            541 |       543 |
| Window surround available        |              4 |       395 |

- Front and skirt edits changed the stock source on all 549 bodies. The rear changed 548. The ZIL-130 has no low factory guard in the replacement zone. Six Formula diffuser inlets still rely on existing mounts without continuous shelves. The outer front wings of open-wheel cars use separate post contacts.
- Matching paired islands recovered 70 additional lamp assemblies across 60 bodies. Of these, 51 shared a buffer with other parts. Projector banks or fluted reflectors use the recovered apertures. Tests send 840 first-hit rays at originals and 840 at replacements. The separate R33 rear cut removes 192 faces and keeps 22 centre-strip triangles.
- A search of disconnected rear geometry and manual seam review added 31 removable wings. Of 97 current removals, 96 cut triangles and the R34 switches a separate visibility group. The GT mount test confirmed 423 pairs of footprints and 120 special fixtures. Six bodies need more work — Ford F-150 Baja, Model T, Model T Speedster, Audi R18, Lancia Rally 037 and Ariel Nomad.
- Of 491 bodies with measured glazing, 395 have at least one usable surround region and 279 support every region the window solver identified. Individual regions can contain several separate panes.

## What automatic detection can support

A single transparent catalogue preview is available for each base. The CPU pipeline projects the original triangles through a fitted camera. It rejects masks with silhouette intersection over union below 0.94 or support error over 2.5 pixels. An accepted part needs at least 65 detected pixels and two supported visible triangles. Face support needs at least two pixels and a majority over 60% at confidence 128/255 or higher. Trim entries inherit their base evidence.

| Review state                            | Bodies | Choices including trims |
| --------------------------------------- | -----: | ----------------------: |
| At least one candidate                  |    510 |                   1,176 |
| Four or more candidates, included above |    357 |                     968 |
| Too few votes                           |     26 |                      26 |
| Camera disagreement                     |     13 |                      56 |

The pinned [ColCar network](https://huggingface.co/beaunix/colcar-vision/blob/e7339008e63e60891ad7d030735561072439a362/car_parts_model.onnx) exposes 23 classes. The decoder merges left and right into 13 part families, ignoring the generic object class. It found wheels on 451 bodies, front glass on 427, front doors on 407, hoods on 319 and front bumpers on 122. It found just 11 rear bumpers. A single preview often hides the rear.

On the 60 newly surveyed lamp-source cars, 75 lens pairs including older splits could be reprojected. Nine met the two-way overlap threshold. Seven disagreed enough to need review, 49 lacked a usable detector mask, seven lacked enough visible lens pixels and three failed alignment. A mask can cover the whole painted pocket. The game uses verified paired surfaces, mesh signatures and contact probes for the actual cuts. No neural weights run in the browser.

## Multi-view test

The [previous study](../bay06-photos/README.md) found possible walkarounds for 225 model families. The other 324 need additional photography or another matching source. The [MAD-Cars dataset](https://huggingface.co/datasets/yandex/mad-cars) and fitted results stay in local noncommercial research. We processed 144 images from eight reviewed cars plus a second 2111. Of those, 139 returned vehicle masks and depth. The second walkaround did not contribute to the first 2111 reconstruction. The 2104 and C-HR lacked sufficient calibrated directions.

[Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small/blob/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/model.onnx) supplies relative inverse depth. We fit its scale and offset to visible source triangles on eroded foreground and reject weak or noisy estimates. Of 71 training cameras, 61 passed registration. The surface starts from a mask hull. A recess needs depth support from at least two training cameras and can remove at most 1.8 cells. The six OBJ references have 1,431,648 triangles in total. Their rounded panels and noisy edges make them unsuitable for direct replacement of editable models.

| Body         | Registered training views | Withheld depth checks | Hull error, cm | Refined error, cm | Strict labels by original surface area |
| ------------ | ------------------------: | --------------------: | -------------: | ----------------: | -------------------------------------: |
| Lada 2111    |                        10 |                     3 |           15.5 |              13.3 |                                  20.1% |
| Hyundai ix35 |                        10 |                     4 |           18.2 |              14.1 |                                  14.4% |
| GR Supra A90 |                        11 |                     4 |           10.7 |               7.0 |                                  13.4% |
| GT86         |                        10 |                     3 |           15.9 |              14.4 |                                  20.2% |
| Sentra B17   |                        11 |                     3 |           16.6 |              14.2 |                                   8.7% |
| Lada 2106    |                         9 |                     3 |           17.0 |              14.0 |                                   6.0% |

The average per-view mismatch dropped from 15.53 to 12.61 cm. Eighteen of 20 views improved. Each held-out monocular estimate was calibrated against the original rig, so the errors measure consistency with the predictor. Actual dimensional accuracy requires an independent scan or measured landmarks.

The strict map asks at least two training images to support a label with at least 60% of all visible votes. Against withheld detections, 169,069 of 177,417 overlapping pixels matched (95.3%). Only 45.5% of the 389,817 eligible pixels overlapped. The optional neighbour pass extends just one shared edge across similar normals where an actual vote agrees. Overlap rose to 48.8% with 181,080 of 190,264 matching (95.2%). These comparisons reuse the same predictor. They cannot certify part identity. The local viewer keeps this extra layer optional.

## Verification boundaries

The single-command run reproduced the individual inventory, lamp report and depth statistics. The private viewer passed checks for 20 held-out angles, both overlays and mobile width. The garage captures cover nine road cars plus four Formula cars. Earlier road-car frames include the Emira before its final rear aperture adjustment. The R33 rear comparison uses the later capture with four fitted lamps. The Emira's final rear replacement passed geometric checks on all 15 styles. Its last visual check did not complete. A separate guarded editor check exported a 2560 × 1457 PNG and restored 1440 × 820 before the guard reported a lost Chrome GPU process. Browser work stopped. The remaining end-to-end steps and the final Emira rear view are open.

## Next work

Prioritise matched side and rear photography, another independent car per generation and annotated lights, window corners, wheel centres and bumper edges. Rank disagreement by visible area and review the worst matches first. Transfer only small supported changes to the existing editable shell, retest cuts against the updated triangle signatures and compare stock, changed and restored states from identical cameras. Keep separate photography, game and installation evidence until these checks agree.
