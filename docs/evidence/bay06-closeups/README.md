# Bay 06 · Close-ups and part replacement

2 January 2027 · Local editor and private CPU study

**The Most Wanted visual benchmark remains open.** The catalogue has 1,258 choices on 549 different bodies. Of those, 17 bodies shared by 85 choices have calibrated photos in this study. No trim inherits a separate verification from a shared body.

## What changed in the editor

- The C-HR retains its separate wing accents and chrome liners when the primary cover and bulbs come out. The Sportage SL removes the red surrounds and clear inserts together. Four replacement sections follow the joints between hatch and quarter panels. Both designs check the source before cutting.
- The GT86 and Giulietta had passed the previous sightlines. Five new oblique rays missed the 30 mm tolerance. Moving the GT86 cover flush and narrowing the Giulietta housing brought both sets of 54 rays within 20 mm. Tests also cover a separate set of 120 oblique rays constructed directly on the two bodies.
- The Urus bumper scan, cut and replacement use the same height along the width of the fascia. The front follows the top of the grille under the badge. The rear clears the tailgate and low reflectors. The measured contour uses 81 stations.
- The paint shader now follows measured door paths on **49 bodies**, up from six. The 43 additions have 29 single-door and 14 two-door layouts per side. The fit uses handle geometry, the window sill and direct surface checks on both flanks. Single-door sides omit the middle crease. These are visual seams. This change adds no door hinges or removable panels.

The [fleet audit](coverage.csv) uses one representative configuration per body. A cut records a change to stock geometry. A measured seat or rim records a fit to geometry. Both can coexist with missing detail, as the Urus showed.

| Selection            | Stock changed | Measured fit |
| -------------------- | ------------: | -----------: |
| Matrix LED front     |           386 |          350 |
| Edge line rear       |           314 |          266 |
| Circuit front bumper |           549 |          529 |
| GT rear bumper       |           547 |          542 |
| Vented skirt         |           549 |          549 |

## How the photos were used

The [workbench](../../../scripts/bay06/photos/README.md#native-close-ups-and-assembly-checks) keeps all study data outside the application. We used two different sources.

1. Searching [Wikimedia Commons categories](https://www.mediawiki.org/wiki/API:Categorymembers) and filtering [file metadata](https://www.mediawiki.org/wiki/API:Imageinfo) yielded 379 unique photo leads for 191 bodies shared by 544 choices. We verified 11 original files before pausing the slow download. A matching title can describe the wrong generation. For example, the Sportage rear photo showed a later car. None of these unregistered images drove a fit.
2. The [previous study](../bay06-boundaries/README.md) used 449 calibrated frames from 26 walkarounds in [Yandex MAD-Cars](https://huggingface.co/datasets/yandex/mad-cars) under CC BY-NC-SA 4.0. We downloaded 166 previously unused frames from those cars. Of these, 164 passed calibration, bringing the total to 613. Only the original 232 training photos guided the new curves. The 67 earlier reserve angles, 150 photos from separate walkarounds and 164 new angles serve as separate checks when available.

The detector located 1,511 candidate regions. Ranking by native area, clipping, sharpness, depth support and camera diversity selected 275 crops. These include 46 front lamps, 42 rear lamps, 91 door regions and 96 bumpers. Some lenses occupy only about 120 pixels across. Enlarging them cannot reveal the construction behind the cover.

For each partial curve the fitter tries nine positions across a 24 mm strip. A continuous path must stay on visible triangles, with separate support at angles at least 12 degrees apart. An adjusted path must improve native pixel contrast over the previous line and pass the independent part-specific checks on each available reserve. The original lines were also tested unchanged against the new views.

| Feature       | Earlier lines supported again | Adjustments passing all checks |
| ------------- | ----------------------------: | -----------------------------: |
| Lamp edge     |                       21 / 33 |                         2 / 72 |
| Reflector cue |                         0 / 1 |                         0 / 46 |
| Door seam     |                         2 / 7 |                          0 / 9 |
| Bumper join   |                       20 / 27 |                         3 / 65 |

The five adjusted fragments are two front lamp edges on the GT86 and XC90 and three front bumper joins on the Sportage, Corrado and XC90. They contain 776 points. All 24,175 proposed point addresses reconstructed on their original triangles. The two columns count different tests and can overlap. Missing views also cause a failure to qualify.

**Reflectors remain unresolved.** Nine of 32 circular hypotheses passed the first contrast test. Overlaying them on real photographs revealed rings crossing chrome, fluting and the lens perimeter. We added nine-sector support and compared each circle with eight displaced centres. None passed all the controls. A lamp can still use the game's procedural optics. The study supplies no exact reflector geometry.

## Which surface does the player see?

The lamp test casts rays through the same cameras at the original game rig and the edited rig. It first checks the original island within 3 mm and then requires the measured replacement within 30 mm along the ray. We also built both lamp sets and both bumpers together. Across nine bodies and 14 lamp pairs the combined build reached 690/690 earlier and 603/603 new samples. Each set covered both sides on 13 pairs. The earlier angles missed one side on the Sportage, the newer angles on the Corrado. These are development checks after corrections. A blinded test needs more captures.

The bumper test samples five width bands on depth-supported surfaces. It distinguishes a visible replacement from a second surface that still occupies the original depth. Retained stock means a surface with the original node name remains within 2 mm. This can be intentional trim or a neighbouring panel. Model labels and camera alignment can also be wrong.

| Original surface        | Bodies sampled | New bumper first with no matching stock at depth | Original depth retained | Other surface | Possible overlap |
| ----------------------- | -------------: | -----------------------------------------------: | ----------------------: | ------------: | ---------------: |
| Painted body            |             16 |                                              708 |                     461 |           121 |               12 |
| Trim, chrome and grille |             15 |                                              638 |                     144 |           220 |                5 |

The Urus front improved from 1/50 to 44/50 painted samples. The rear went from 0/39 to 1/39. The photo overlay shows that many rear paint samples fall on the tailgate. Sampling the lower trim separately found the new rear bumper at 41/42 locations and the front at 16/46. Future work needs reviewed masks that distinguish bumper skin from boots, grilles, plates, lighting and guards. The 17 possible overlaps need individual inspection before more geometry is removed.

## What remains open

Expand the reviewed camera sets, especially genuine close-ups matched to a generation and trim. Verify the glass boundary and inner reflector separately. Inspect the replacement rim and restored stock under moving light in the browser. The earlier guarded graphics session stopped on a Metal memory failure. This pass used CPU geometry checks only. No public assets, deployed service or saved builds changed.
