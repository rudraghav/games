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
"$P" -m pip install numpy==2.3.5 scipy==1.17.0 opencv-python-headless==5.1.0.95 onnxruntime==1.32.0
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
