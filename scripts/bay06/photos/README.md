# Bay 06 photo workbench

This offline tool estimates a body shape from a walkaround. It keeps the assembled game model separate from the surface reconstructed from silhouettes. The [results and limitations](../../../docs/evidence/bay06-photos/README.md) explain what each output measures.

## Local setup

Run from the repository root after the regular Bay 06 asset check. The solver needs Python 3.13, CPU only. Keep the inputs and output outside public asset folders. These commands use a fresh research directory.

```sh
pnpm --filter @games/bay06 build
D=.vercel/study
mkdir -p "$D"
python3 -m venv .vercel/vision
P=.vercel/vision/bin/python
"$P" -m pip install numpy==2.3.5 scipy==1.17.0 opencv-python-headless==5.1.0.95 onnxruntime==1.32.0 requests==2.32.5
export OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1
"$P" -B -m unittest discover -s scripts/bay06/photos
node scripts/bay06/photos/rig.mjs "$D" lada2111standard
```

Use the [480 × 640 ONNX segmenter](https://huggingface.co/unileon-robotics/YOLO8-ONNX/blob/66e5888954d3454da709847e77b36df31f756aa9/yolov8n-seg.onnx) as `$D/car.onnx`. The runner checks its SHA-256 against `vision.py` and uses the CPU provider. No model, training image or research profile ships with the app. Review the upstream terms before reuse.

## Research dataset

The [MAD-Cars dataset](https://huggingface.co/datasets/yandex/mad-cars) is CC BY-NC-SA 4.0. Keep inputs and fitted outputs local to noncommercial research. The [pinned CSV](https://huggingface.co/datasets/yandex/mad-cars/resolve/3fa6f91824d0164029908d7953a1b0483adc38ba/mad.csv) is the only fleet-wide download. Verify its digest before indexing.

```sh
echo "7790a61c567d8b807dbd8d0942308db0da47cc39707620d4016a057ac815be39  $D/mad.csv" | shasum -a 256 -c -
"$P" -B scripts/bay06/photos/index.py "$D"
"$P" -B scripts/bay06/photos/frames.py "$D/captures.json" "$D" 233 --count 16
```

`coverage.csv` lists every choice. `queue.json` shortlists three captures per base when available. Frame IDs only indicate order. Evenly spaced IDs can describe one incomplete lap, several laps or a stationary camera. Inspect the images for the body, year range, trim, other cars and missing sides. Match the visible generation before creating a review entry. Never reuse a name match blindly across generations.

## Bring your own views

Skip the dataset steps for locally supplied photos. Use a separate integer capture ID above 10000000 per vehicle. Place 12–48 sequential JPEGs named `00.jpg` through `99.jpg` in `$D/<capture>/`. Each file must be at most 8 MB. Keep the whole car in frame as the camera circles it. Include both ends and both sides. Supply the capture's independent brand, model, source and usage terms in the job's `local` object. This path runs without an external index.

## Run reviewed jobs

Create `$D/selection.json` with one entry per base. This example describes the red 2111 wagon. The last two fields document what was manually matched. `reviewedBody` contains the target name, edition and catalogue year. It does not imply the photographer recorded a VIN or manufacture date.

```json
[
  {
    "id": "lada2111standard",
    "capture": 233,
    "reviewedBody": ["2111", "Standard", 2000],
    "evidence": "Five-door wagon with long side glazing and vertical rear lamps"
  }
]
```

A separate `confirmation` object with the same fields and a different capture checks a fixed fit on a second car. For an ambiguous orbit supply optional `anchors` as four distinct sampled frame numbers in this order — car facing left, front, car facing right, rear. Automatic orientation is the default. Local jobs add a `local` object with nonempty `brand`, `model`, `source` and `license` strings. Run the rig extractor with all selected base IDs before fitting.

```sh
"$P" -B scripts/bay06/photos/intake.py "$D" "$D/selection.json" "$D/review.json"
"$P" -B scripts/bay06/photos/fit.py "$D" "$D/review.json" "$D/run-01" --hull
"$P" -B scripts/bay06/photos/inspect_fit.py "$D/run-01" lada2111standard
node scripts/bay06/photos/review.mjs "$D/run-01/report.json"
```

Start each run in a new directory. The report records skipped, rejected and reviewable fits. Errors in one job leave the rest of the batch available and give a failing exit code. A `.hull.obj` is an untextured reference surface. A `.fit.obj` preserves source groups and triangles for comparison. Only the approved-for-review displacement field is evaluated by the separate Vite build under `.vercel/photo-review-*`. It checks the GLB digest and all fitted vertex positions before building. The regular Vite configuration eliminates this code and ignores the reports. Do not publish the review directory. Use the repo's isolated graphics guard for browser checks.

Treat acceptance as a screening step. Inspect multi-angle overlays, hinge alignment, paint seams, wheel clearance, standard fittings, modified fittings and reversibility. A fit against the convex envelope cannot identify a lamp pocket or door joint. The actual component boundaries must still come from the editable rig or additional measured geometry.

## Depth and automatic part review

The [measured results](../../../docs/evidence/bay06-depth/README.md) separate game changes from experiments. Use Python 3.11 or newer, the packages above, a local C11 compiler and the pinned game assets. Run at the repository root. Keep all data in a private ignored directory outside public asset paths. Allow about 2 GB of scratch space for the decoded fleet. The CPU rasteriser builds in a temporary directory. It uses inverse camera distance to credit only the nearest triangle at a pixel.

After the local setup above, put the pinned [ColCar vehicle parts network](https://huggingface.co/beaunix/colcar-vision/blob/e7339008e63e60891ad7d030735561072439a362/car_parts_model.onnx) at `$W/parts.onnx`. For walkarounds, also put [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small/blob/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/model.onnx) at `$W/depth.onnx` and use the vehicle segmenter in `$D/car.onnx`. The runner checks the model digests before use. It never downloads data or submits an image to a service.

```sh
W=.vercel/depth
mkdir -p "$W"
# With weights in place, run the catalogue only.
"$P" -B scripts/bay06/photos/batch.py "$D" "$W" "$W/catalogue-01"
# Or include the calibrated, reviewed walkarounds prepared in run-01.
"$P" -B scripts/bay06/photos/batch.py "$D" "$W" "$W/combined-01" --report "$D/run-01/report.json"
```

Use a fresh result directory on every run. The shared stock and photo prediction caches are keyed to the image, model digests and pipeline revision. Changed inputs require a fresh work directory. Capture IDs, frames and camera splits must agree with the approved jobs. Only training images can change the shell or face assignments. A calibration from a different mesh revision must be repeated. Trims inherit the base report and still require separate clearance checks when a dimension changes.

| Output in the run directory                | What to inspect                                                                                                                                           |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fleet/coverage.csv`                       | One row per catalogue choice, with source body, alignment and counts by part family.                                                                      |
| `fleet/inventory.json`, `fleet/<id>.npz`   | Camera, source nodes, part support and face labels. Check the geometry digest before interpreting indices.                                                |
| `fleet/lamps.json`                         | Reprojected recovered lenses on the reviewed lamp-source bodies. Poor visibility and missing detections are explicit.                                     |
| `study/inspect.html`                       | Open locally with the source photo directory still in place. Select car, withheld angle, photo overlay and optional neighbouring faces.                   |
| `study/depth.json`, `study/<id>.depth.obj` | Held-out checks, registration failures and the outer reference surface grouped by part. These are coarse, untextured research meshes.                     |
| `study/<id>.labels.npz`                    | `label` is strict consensus in original triangle order. `suggested` adds one adjacent face step. Use `seen`, `votes` and the geometry digest to audit it. |

To inspect the geometry search separately, use `rig.mjs <empty-directory> --all` or `--lamp-sources`. Run `BAY06_LAMP_SCAN=islands pnpm --filter @games/bay06 exec vitest run src/LampSearch.test.ts --maxWorkers=1 --reporter=verbose --silent=false` for the paired lens survey. Validate any new source against independent first-hit rays. A predicted mask may miss a real lamp, include the painted surround, or merge two objects. Never route it directly into the stock removal path.

## From walkarounds to editable meshes

Use the catalogue, indexed captures, vehicle mask and pinned CPU weights above. Keep the study inside the ignored `.vercel` directory. See the [trial results](../../../docs/evidence/bay06-refine/README.md) for what passed and what remains uncertain.

```sh
umask 077
R=.vercel/orbit-study
S=scripts/bay06/photos
# The plan covers the entire catalogue. Download only this bounded batch.
"$P" -B "$S/harvest.py" "$D" "$R/raw" --captures 12 --views 24
# Optional, discover Commons categories and file-page references separately.
"$P" -B "$S/commons.py" "$R/raw/plan.json" "$R/commons" --sample 20
"$P" -B "$S/workbench.py" "$D" "$R" "$R/shortlist.html"
```

With no `--captures`, the harvest only writes the plan. Use `--bases checruze cadxt4 lamburusstandard` to narrow downloads. Each round tries the next ranked candidate per body. Known captures from the archive are excluded by default. A named follow-up such as `--supplement urus --bases lamburusstandard --captures 2` skips previously scheduled captures. Keep names unique. Retry the same command after an interrupted download. An incomplete capture has no published manifest and cannot enter the screen. Use a new study if the catalogue, settings, source bytes or bound rigs change.

The shortlist compares every matching base, including competing generations. The camera pass rejects cropped, small, blurred or heavily clipped views, penalises near duplicates and reserves three or more different directions. Review the actual side windows, doors, rear deck, lights, accessories and roof against the game thumbnail. Skip ambiguous bodies. Preserve the capture ID, body and evidence in the selection format above. For a second independent capture include a complete nested `confirmation` record with the same model ID. Camera scores alone cannot verify the body. Commons file titles are reference leads only.

```sh
"$P" -B "$S/workbench.py" "$D" "$R" "$R/study-01" \
  --reviewed "$R/selection.json" --weights "$W"
BAY06_FIT_REVIEW="$PWD/$R/study-01/fit/report.json" pnpm --filter @games/bay06 \
  exec vitest run src/FleetFit.test.ts --maxWorkers=1
```

Open `study-01/gallery/index.html` locally. The pages reference the original JPEGs and overlay the nearest visible triangles at each camera. Toggle the original and fitted outlines, the game’s tagged lamps and independent photo detections. `sources.csv` maps each catalogue choice to its base and available leads. `lamps.csv` compares projected and detected masks per end using intersection over union. Blank cells mean too few tagged pixels. The detector can miss or merge nearby lights.

The second pass verifies capture and model hashes, estimates depth and parts only for selected frames, fits the existing rig, checks a silhouette-only control and replays accepted results through the actual editor binding. `fit/report.json` explains rejected candidates. Only accepted profiles get an OBJ. Use `review.mjs <report> --check` for a CPU comparison, or omit `--check` for a separate local research build. Never put the photos, weights, profiles or review build in public assets.

For part discovery, run `BAY06_SECTION_SCAN=1 pnpm --filter @games/bay06 exec vitest run src/LampContours.test.ts --maxWorkers=1 --silent=false`. A comma-separated list of IDs also scans untagged glass and trim. It reports visible candidates. Verify both sides and neighbouring geometry before adding a section key. Run `LampSections.test.ts` for the physical contact and restoration checks.

## Surface detail and replacement checks

The reviewed workbench also writes `study-01/boundaries/index.html`. Open this file locally and select a body. Switch between the reserved photographs and flat-shaded geometry under the same cameras. Each layer can be hidden. Dashed proposals are off by default. The [results and limits](../../../docs/evidence/bay06-boundaries/README.md) explain what the colours and counts mean.

To reuse a reviewed batch after changing the garage, run the following from the repo root with the same environment and inputs. Choose an unused output directory. Add `--only` followed by base IDs for a smaller replay. Repeat `--extra RUN POSES` to merge disjoint batches. Each base must appear once, with any independent confirmation inside that job.

```sh
umask 077
"$P" -B "$S/boundaries.py" "$D" "$R" "$R/study-01/poses.json" "$R/check-02"
pnpm --filter @games/bay06 exec vitest run src/LampSections.test.ts src/ReflectorCells.test.ts src/PaneFrame.test.ts src/AeroFit.test.ts --maxWorkers=1
"$P" -B -m unittest discover -s "$S" -p 'test_*.py'
```

Keep all outputs private. The review uses the pinned detections, depth, camera lists and original images in place. It verifies source digests, re-exports the game rigs and accepts a changed partition only if the source hash, height and multiset of oriented triangles are unchanged. Recalibrate after any vertex moves. `queue.csv` maps trim choices to their actual base. Its counters repeat for shared bodies. Count unique bases for fleet coverage.

Each body JSON stores attribution, checks and positions on the current rig. Address a point using the triangle in `faces` and the two stored weights `u,v` as `(1-u-v)A + uB + vC`. The OBJ contains line groups for passing fragments in garage metres, Y up. These remain partial guides. No part is cut from a detector mask. The replay in `report.json` uses Matrix LED or Edge line on one end at a time with Circuit and GT bumpers. The root page lists every checked pair, including misses. Inspect `swaps[body][index].views` for per-camera results and the recorded pair index to locate its original seed faces.

## Native close-ups and assembly checks

Continue from the calibrated batches above. See the [results and limits](../../../docs/evidence/bay06-closeups/README.md). The optional Commons discovery stage must have produced `sources.json` for the catalogue queue. For a study combining camera lists, repeat `--batch RUN POSES` in both commands with the lists used by `boundaries.py`. Use the directory that contains `rigs`, `raw` and `predictions` for RUN.

```sh
umask 077
B="$R/check-02"
C="$R/close-01"
mkdir -p "$C"
"$P" -B "$S/details.py" "$R/commons/sources.json" "$C/commons" \
  --target toyogt86standard kiasportagesl toyc-hr --files 12 --mb 48
"$P" -B "$S/revisit.py" "$D" "$W" "$B" "$C/fresh" \
  --batch "$R" "$R/study-01/poses.json" --views 10
"$P" -B "$S/closeups.py" "$D" "$B" "$C/checked" \
  --batch "$R" "$R/study-01/poses.json" --fresh "$C/fresh"
"$P" -B "$S/bumper_views.py" "$D" "$B" "$C/fresh" "$C/checked" "$C/panels"
"$P" -B "$S/bumper_views.py" "$D" "$B" "$C/fresh" "$C/checked" "$C/trim" --trim
ids=$("$P" -c 'import json,sys; print(*json.load(open(sys.argv[1]))["swaps"])' "$C/checked/report.json")
printf '%s\n' "$ids" | xargs node "$S/rig.mjs" "$B/rigs" --replay > "$C/prior-rays.jsonl"
"$P" -B "$S/inspect_closeups.py" "$B" "$C/checked" "$C/commons" \
  "$C/prior-rays.jsonl" "$C/panels" "$C/trim" "$C/review"
```

- **Photo search.** The index covers all bases. The target list adds deeper searches in known model categories. Titles are leads only. Preserve the source page, photographer and licence when reviewing a file. Omit `--files` for index only. Repeat with `--offline` and the same budget to verify originals after a pause. Respect the server's retry time before any further requests.
- **New angles.** Select unseen frames inside calibrated gaps. Reject repeated file digests and keep new frames out of training. The CLI checks the original camera lists and geometry. Use a new evidence folder when inputs change.
- **Review.** Open `review/index.html` locally. Choose a model for the native crops. Use the checkboxes to isolate earlier curves, adjustments and rejected cues. Click a photo to see the uncropped source. The paint and trim columns show separate sets of bumper rays. A photo label may cover a retained hatch or a grille.
- **Interaction checks.** Run `node "$S/rig.mjs" "$C/checked/rigs" --combined toyogt86standard` for a reviewed model with probes. This builds both custom lamp sets and the Circuit and GT bumper geometry together. Repeat against `"$B/rigs"` for the earlier cameras. Plain `--replay` isolates one lamp end and runs panel preparation without building the bumper meshes. Re-run both after an editor change.
- Keep the original frames, measurements, private HTML, calibration, manifests and OBJ lines in the ignored study directory. The HTML links to the originals in place. Do not publish the study as part of the app.
