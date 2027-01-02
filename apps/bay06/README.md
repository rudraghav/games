# Bay 06

See [the visual target and research findings](BENCHMARK.md) for the Skyline comparison, current coverage, unresolved fit problems and the next visual checks.

Open [the garage](https://games-seven-black.vercel.app/bay06) from **All** or **Solo** on Games home, or search for “Bay 06”, “cars” or “garage”. A connected Games account opens a solo 3D editor. Choose **Cars**, pick a model or engine trim, change the car, then choose **Save**. Use **My builds** to reopen a car, open a copy or inspect earlier versions. **Garage** edits the room. Save cars individually before assigning them to parking spots.

**Photo mode → Export PNG** renders a fresh frame with the current framing and exposure. The export can raise the resolution up to 2,560 pixels on the long edge and four megapixels, or 1,920 pixels and 2.1 megapixels on touch devices. It preserves larger native frames. The interactive canvas returns to its original size immediately.

## Body and part detail

For the [local close-up review](../../docs/evidence/bay06-closeups/README.md), try **Matrix LED** on the C-HR, GT86 and Giulietta. Look along both front corners for a clear cover with the new lights behind it. On the Sportage SL change the rear lamps to **Edge line**. Check that the tailgate and quarter sections stay separate and that Stock restores the original inserts.

On the Urus select **Circuit** at the front and **GT** at the rear. The cut follows the upper grille under the badge and drops below the rear reflectors. On the GT86 and S2000 look for one continuous door outline on each side. On the Lancer Evolution X check the divider between the two doors. These seams are shaded into the paint.

For the [earlier surface checks](../../docs/evidence/bay06-boundaries/README.md), open the Sentra B17, choose **Matrix LED** and **Edge line**, then look across the car from each front corner. The lamp pockets sit at different offsets. The rear lamps split at the trunk gap. Change the rear bumper to **GT** and restore the lights independently. On the GT86, compare the new headlight with Stock and check the window surrounds. The glass, mirrors and black strip at the base of the windscreen should remain separate.

The [earlier fit review](../../docs/evidence/bay06-refine/README.md) covers the XT4, Cruze and C-HR. Compare the separate rear sections on each side, then restore each end independently. On the R18 and 037, compare the original spoiler with Delete and GT. The M23 undertray attaches to the gearbox without cutting the suspension.

The [offline photo workbench](../../scripts/bay06/photos/README.md) compares the original and candidate bodies against the same cameras. The catalogue and public build keep the original shapes. The new lamp, bumper and wing fittings use the decoded game geometry.

See the [depth study and garage comparisons](../../docs/evidence/bay06-depth/README.md) for the local replacement audit. It follows the [first multi-angle study](../../docs/evidence/bay06-photos/README.md). The [photo workbench](../../scripts/bay06/photos/README.md) runs separately on CPU. Production builds exclude the neural networks, fitted profiles and research photos.

In the local editor, try the DB9, R33 or 911 GT3 R. Compare Stock, Delete and GT for the wing, then try Matrix LED. Circuit intake openings follow the measured front section on supported noses. On the Lada 2111, choose **Paint → Window area → Left windows**, then choose **Polished** under **Window surround**. Delete hides that moulding. Factory glass resets the window edits. The surround control appears only where a fitted frame exists. Previously saved settings remain valid.

See [photo comparisons and the per-model fit report](../../docs/evidence/bay06-fit/README.md). The target is a browser garage where a new part follows the car's original seams and replaces the visible factory part. The editor uses Three.js and loads the selected models on demand. Attachment methods vary with the source.

Try the LFA, R32 or GR Supra. Compare the standard lights with Matrix LED and check the rear with Edge line. With the R32, change the wing between Stock, Delete and GT. Refined wheels rebuild the rubber and castings on these three, the RWB 911, Ranger and Lada 2111. Original returns to the imported wheel geometry. A saved aftermarket wheel or lamp stays selected.

In **Photo mode → Camera**, choose **Neutral** to inspect colour under the same exposure and lights. **Filmic** remains the default and returns on reset. The setting applies to the live photo and the PNG. Closing Photo mode returns the editor to Filmic.

The soft chassis shadow follows the fitted body, ride height and open panels. The tyres retain separate contact patches. New builds of twelve more models, including the Corolla E90, Skyline R32 and Lexus LFA, use Crisp body shading. Original remains selectable. The smoother surface keeps the source panel corners and treats reversed copies of two-sided panels independently.

The Ford P69, Buick GSX, Skyline Kenmeri, Fiero GT and Toyota Mark II have reviewed factory wing meshes. Delete or replace removes that assembly before mounting the new part. Stock restores the source assembly. Check the topology and mount tests against the pinned models before adjusting the cut list.

## Privacy and limits

The Next route verifies the existing Games user and skips anonymous guests. A same-origin frame receives a player ID and display name from its parent. No Bay 06 server, moderator enrolment or public posting is enabled here. IndexedDB stores private builds and version history on this browser profile, scoped to the player. The current draft also uses session storage. Clearing site data removes those copies. Device storage does not protect against another person with access to the browser profile.

There are 549 direct model records, including two pairs grouped by the body filter. The 709 additional trim configurations share those models. Artist detail varies. Opening panels, cabin access and some replacements depend on the source geometry. Neither visual fidelity nor fit on every vehicle follows from the automated kit checks.

## Build and check

Run from the repository root after installing the workspace dependencies.

```sh
pnpm --filter @games/bay06 build
python3 -B scripts/bay06/prepare_catalogue.py --check
pnpm --filter @games/bay06 test
BAY06_FLEET=1 pnpm --filter @games/bay06 exec vitest run src/FleetFit.test.ts --maxWorkers=1
node scripts/bay06/check-studio.mjs
```

The fleet audit writes per-body results to `.vercel/fleet-fit.json` at the repository root. Inspect cuts, surviving stock material and the support method independently. The final check needs the managed graphics test launcher. It opens a fresh Chrome profile against a local fixture, checks account isolation and saves, and writes temporary captures under the ignored release directory. The Games production build runs the studio build automatically. Run it once before starting the Next development server and after changing studio source. A real account requires the usual Games auth configuration.

## Artwork

The checked-in credits and catalogue define the public selection. The [artwork revision](https://github.com/rudraghav/games/tree/03f127d2f72bd2939f888ce3bc9859aa1b508996) contains only its models, preview images and credits. The build restores missing files from that immutable revision, checks the combined SHA-256 including the alternate Diablo rig, and emits a self-contained studio to the web public directory. The site serves car files on demand. Keep the review library and any unreviewed exports outside the release checkout. A lean checkout can run the catalogue checker with `--check --metadata-only`.

The cover and home thumbnail are in-game renders of [GTR-r34 by ARjun.JS](https://sketchfab.com/3d-models/gtr-r34-f040d64eefbb41fc9766aef2fd1f0f0a), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), reworked with hinged panels, materials, wheels and lighting. See [model credits](public/cars/models.json), [fleet](public/cars/fleet.json), [scans](public/cars/scans.json), [studies](public/cars/studies.json), [scene](public/scene/SOURCES.txt), [data and adaptations](public/specs/notice.json), and [software notices](public/NOTICES.txt). In the garage use **Account → Model credits & licences**.
