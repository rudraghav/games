# Bay 06

Open [the garage](https://games-seven-black.vercel.app/bay06) from the Games home page. A connected Games account opens a solo 3D editor. Choose **Cars**, pick a model or engine trim, change the car, then choose **Save**. Use **My builds** to reopen a car, open a copy or inspect earlier versions. **Garage** edits the room. Save cars individually before assigning them to parking spots. Photo mode exports a PNG.

## Privacy and limits

The Next route verifies the existing Games user and skips anonymous guests. A same-origin frame receives a player ID and display name from its parent. No Bay 06 server, moderator enrolment or public posting is enabled here. IndexedDB stores private builds and version history on this browser profile, scoped to the player. The current draft also uses session storage. Clearing site data removes those copies. Device storage does not protect against another person with access to the browser profile.

There are 549 direct model records, including two pairs grouped by the body filter. The 709 additional trim configurations share those models. Artist detail varies. Opening panels, cabin access and some replacements depend on the source geometry. Neither visual fidelity nor fit on every vehicle follows from the automated kit checks.

## Build and check

Run from the repository root after installing the workspace dependencies.

```sh
pnpm --filter @games/bay06 build
python3 -B scripts/bay06/prepare_catalogue.py --check
pnpm --filter @games/bay06 test
node scripts/bay06/check-studio.mjs
```

The final check needs the managed graphics test launcher. It opens a fresh Chrome profile against a local fixture, checks account isolation and saves, and writes temporary captures under the ignored release directory. The Games production build runs the studio build automatically. Run it once before starting the Next development server and after changing studio source. A real account requires the usual Games auth configuration.

## Artwork

The checked-in credits and catalogue define the public selection. The [artwork revision](https://github.com/rudraghav/games/tree/03f127d2f72bd2939f888ce3bc9859aa1b508996) contains only its models, preview images and credits. The build restores missing files from that immutable revision, checks the combined SHA-256 including the alternate Diablo rig, and emits a self-contained studio to the web public directory. The site serves car files on demand. Keep the review library and any unreviewed exports outside the release checkout. A lean checkout can run the catalogue checker with `--check --metadata-only`.

The cover and home thumbnail are in-game renders of [GTR-r34 by ARjun.JS](https://sketchfab.com/3d-models/gtr-r34-f040d64eefbb41fc9766aef2fd1f0f0a), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), reworked with hinged panels, materials, wheels and lighting. See [model credits](public/cars/models.json), [fleet](public/cars/fleet.json), [scans](public/cars/scans.json), [studies](public/cars/studies.json), [scene](public/scene/SOURCES.txt), [data and adaptations](public/specs/notice.json), and [software notices](public/NOTICES.txt). In the garage use **Account → Model credits & licences**.
