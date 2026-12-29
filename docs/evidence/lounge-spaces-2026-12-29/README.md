# Seven lounges as seven places

**29 December 2026** · Branch `claude/lounge-spaces`, from `9dc43de`. Local only: not pushed, merged or deployed.

Four of the seven lounges used to be one room in different colours. Six of the seven now have a layout of their own. The Persian salon keeps its layout, because its layout file belongs to Codex in this round.

## What each lounge was and is

| Lounge                | First thing you see now                      | Where a group gathers                             | Something else to do                                | What was wrong before                                                   |
| --------------------- | -------------------------------------------- | ------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------- |
| Moonlit garden        | A koi pond under a paper moon                | The round deck over the water                     | Feed the koi, or sit by the plum tree or the bamboo | The salon's grid on a chequered floor. The pond was a small object.     |
| Frat House            | The trophy, with a cup game on each side     | Four seats round the backyard fire                | Bar, DJ, pool, darts, records                       | Every room had the same floor and chairs. Nobody could sit by the fire. |
| Dune Palace           | The stage at the end of a woven cloth        | Cushions round the camp fire, between two tents   | Chai cart, Afterglow tent                           | One dark carpet from wall to wall. The tent looked like a box.          |
| Monsoon terrace       | Lanterns on wet stone                        | Three benches round a brazier under the shelter   | Release lanterns                                    | The same six circles, strip and benches as the salon.                   |
| Coral club            | A pearl with six sandy paths leading out     | Six alcoves, each held by coral of its own colour | Blow bubbles                                        | As above.                                                               |
| Starlight observatory | The brass orrery at the centre of its orbits | Tables that stand on the orbits, like planets     | Align the planets, private Tarot                    | As above.                                                               |
| Persian salon         | The red runner to the hearth                 | The hearth cushions                               | The cat, the fire                                   | Not changed. See "Not done".                                            |

## Before and after

| Lounge                | Before                                          | After                                         |
| --------------------- | ----------------------------------------------- | --------------------------------------------- |
| Moonlit garden        | ![Garden before](images/garden-before.webp)     | ![Garden after](images/garden-after.webp)     |
| Frat House            | ![Frat House before](images/frat-before.webp)   | ![Frat House after](images/frat-after.webp)   |
| Dune Palace           | ![Dune Palace before](images/dunes-before.webp) | ![Dune Palace after](images/dunes-after.webp) |
| Monsoon terrace       | ![Terrace before](images/terrace-before.webp)   | ![Terrace after](images/terrace-after.webp)   |
| Coral club            | ![Coral club before](images/reef-before.webp)   | ![Coral club after](images/reef-after.webp)   |
| Starlight observatory | ![Observatory before](images/stars-before.webp) | ![Observatory after](images/stars-after.webp) |

Each pair uses the same view, hour and window size. The folder also holds close views, phone-sized views and the first renders that were corrected (`garden-first-render`, `frat-first-render`, `dunes-first-render`).

## People are pictures

The owner asked for real pictures or live video, never cartoon figures. Everyone is a round picture again ([before and after](people-before-after.jpg)). The two cartoon DJs in Dune Palace are gone too. A picture is still a colour with initials: the app stores no photo, and a party call may send a microphone only. Both need server work, which this branch does not include.

## The guide and the maps

- Looking at a place never moves you. The guide says where you are and that you stay there.
- **Walk** only walks. A button that also starts something says so: **Go and play**. Where you already stand it is **Play**.
- The small map marks you, and says what a tap does. Its shapes follow each new layout.
- Closing the guide puts the keyboard focus back on the button that opened it.

## Checks

Run on 29 December 2026 on an Apple M3 Pro Mac.

| Check                                  | Result                                                                                                                                                                                                                                                                                             |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/verify.py frontend tooling`   | Passed. Types, lint, 2,200 tests in 195 files, the production build, size limits, import and workflow rules.                                                                                                                                                                                       |
| `destinations.spec.ts`                 | 14 of 14 passed, desktop and phone size. Includes a new test: looking at a place never moves you or starts anything.                                                                                                                                                                               |
| `lounge.spec.ts`                       | 38 passed, 2 skipped by design at phone size. The crowd test fails on a normal build; it passes on a build with `NEXT_PUBLIC_LOUNGE_DEMO=1`, which it needs.                                                                                                                                       |
| `lounge-performance.spec.ts`           | 2 of 2 passed on that same build.                                                                                                                                                                                                                                                                  |
| `party-integration.spec.ts`            | Three friends moving a private party: passed, both sizes. **"Shared preview": failed, both sizes, and it fails the same way on the untouched starting commit.** Its page builder cannot find `/game-art/last-local.webp`, named in `arcade.css`. That file belongs to Codex, so it was left alone. |
| Two public guests in each changed room | Each saw the other arrive and walk, in all six rooms. No page errors.                                                                                                                                                                                                                              |
| Arcade cabinet, six changed rooms      | Opened from the list, closed with Escape, and the visit continued. A match was not played.                                                                                                                                                                                                         |
| Guide and maps                         | No sideways scroll and no button under 44 pixels at 320 by 640, 390 by 844 and 844 by 390. Focus returned to the opener.                                                                                                                                                                           |

Browsers: Google Chrome 159 on this Mac with a clean temporary profile, and Playwright's Chromium. Voice was switched off on the test server.

### Speed and size

| Measure                                                                             | Result                                                                                               |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Frame time in all seven rooms, real app in Chrome, 1280 by 800 at double resolution | 16.67 ms on average, 95th percentile 16.8 ms or less, worst 16.8 ms: a steady 60 frames a second     |
| Time to the room's canvas, local server                                             | 0.83 to 0.95 seconds                                                                                 |
| 50 people in the salon                                                              | Median 60 frames a second, on desktop and at phone size with the processor slowed four times         |
| Three laps in and out of all seven rooms                                            | 25.3, 26.6 and 27.1 MB of page memory, one canvas, no errors                                         |
| Lounge code                                                                         | 225.6 KiB of 260 (220.6 before). Counting two parts that load only in their own rooms: about 241 KiB |
| Lounge pictures                                                                     | 665.6 KiB of 768. Counting the garden's light picture: 684 KiB                                       |

Drawing work per frame, before (V29.1) and after, in the overview:

| Lounge                | Draw calls  | Triangles           |
| --------------------- | ----------- | ------------------- |
| Moonlit garden        | 30, then 28 | 28,670, then 56,834 |
| Frat House            | 28, then 28 | 20,838, then 24,856 |
| Dune Palace           | 31, then 31 | 39,372, then 36,664 |
| Monsoon terrace       | 30, then 31 | 26,986, then 29,584 |
| Coral club            | 28, then 29 | 34,992, then 54,334 |
| Starlight observatory | 30, then 31 | 28,870, then 30,676 |

The garden now draws about twice as many triangles, for its pond and plants, and the Coral club about half as many again, for its coral. Both still hold 60 frames a second here. A crowd costs far less than before: the garden with 50 people draws 58,920 triangles as round pictures, and 194,918 with the cartoon figures.

## Limits and risks

- **During a rollout**, someone on the old version draws seated people at the old table positions until they reload. The server stores table and seat names, not positions.
- **Frat House geometry** may now use 560 KiB in the test (456 before). It uses 541.8 KiB.
- **`SalonScene.tsx`** was on the list of files to leave alone. It changed only for the owner's own request about people.
- **`model/party-visit.ts`** changed: the old formula placed 8 of 50 private guests on the Frat House entrance. Arrival points are now checked against each room's plan.
- `docs/handoff/DESIGN.md` and `docs/handoff/LOUNGES.md` still describe the cartoon figures.

## Not done

- **Persian salon:** carved hearth seating is deferred, because `layout.ts` was excluded.
- **Real photos and live camera:** need stored photos, a camera permission in the call pass, and decisions on consent, moderation and cost.
- **The owner's own Chrome profile on the Mac** was not connected to Claude, so nothing was tested there. No Windows browser was used.
- **Real phones, touch, heat and battery:** not tested. Phone results are a phone-sized window on the Mac.

## For Codex: how to integrate

1. Take the commits on `claude/lounge-spaces` in order. They touch the lounge world, its styles, tests, art folder and notes, plus `tests/browser/destinations.spec.ts`. No server, database, dependency, arcade or Last Local file changed.
2. Expect overlap in `progress.txt`, `docs/LOUNGE.md` and `SalonScene.tsx`. In `SalonScene.tsx`, keep the round pictures: that is the owner's decision.
3. `guest-figures.ts` and its test are deleted. Git keeps them.
4. Run `scripts/verify.py frontend tooling`, then the browser tests above.
5. Update the two handoff pages that still describe cartoon figures.

## Run it again

```bash
node node_modules/vitest/vitest.mjs run apps/web/src/features/lounge
```

```bash
backend/.venv/bin/python -I -B scripts/party_preview.py --browser-tests
```

The second command prints a local address. Pass it as `GAMES_TEST_URL` to `playwright test tests/browser/destinations.spec.ts`. The pictures come from Codex's `scripts/last-local/lounge-check.mjs`, for example `?zone=reef&view=fit&hour=21`.

## Sources

Ideas only. No code, picture, recording or brand was copied.

- [Bruno Simon, folio-2025](https://github.com/brunosimon/folio-2025): one mask that drives the shoreline.
- [Belle Oaks](https://discourse.threejs.org/t/belle-oaks-an-8-gb-district-rebuilt-as-a-13-mb-3d-map-with-baked-light/97586): light baked in Blender onto unlit surfaces. The garden does this ([how](bake/README.md)).
- [Codrops Water Shader Lab](https://tympanus.net/codrops/discover/water-shader-lab/): the order of water layers.
- [Social VR spatial study](https://arxiv.org/html/2408.09280v1): a fire draws groups together. Small study, 13 people.
- [Miegakure](https://muza-chan.net/japan/index.php/blog/japanese-garden-aesthetic-principles-miegakure): a garden shows itself in parts.
- [Ocupus festival work](https://ocupus.in/work/magnetic-fields-festival-2024): stages with characters of their own.
