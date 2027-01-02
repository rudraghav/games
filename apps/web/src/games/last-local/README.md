# Last Local practice module

## Start, interrupt and recover

The shooter owns one frame request per playfield. [play-clock.ts](../arcade-kit/play-clock.ts)
checks visibility at start and before stepping, stops on page hide, and keeps
restored pages paused. A resume has a fresh timestamp. Never advance combat
with a background interval. Only an actual LAN human pair can trade keyboard
focus while both windows are visible. Local bot practice pauses like solo.

For Safari diagnostics, run from the repository root on a local test origin.

```sh
mkdir -p .vercel/last-local-clock
node scripts/last-local/build.mjs .vercel/last-local-clock/modern.html modern --check-clock
node scripts/last-local/build.mjs .vercel/last-local-clock/arcade.html arcade --check-clock
python3 -m http.server 8927 --bind 127.0.0.1 --directory .vercel/last-local-clock
```

Open the desired file via localhost on that port. The strip counts independent
browser frames and timer callbacks, plus the renderer, last pause time and ammo.
It runs only in diagnostic exports. Close the server and remove those two
generated pages after testing. Use the [test record](../../../../../docs/evidence/lastlocal-safari-2026-12-29/README.md)
to distinguish rendering availability from game logic.

V29. The fixed 256 × 256 surface atlas in [scenery-surfaces.ts](../arcade-kit/scenery-surfaces.ts) supplies the
lit geometry and fallback bake. Keep its face routes and gutters in sync.
The actor rig still shares seven batches. `fx-threat.ts` prioritizes paths
by predicted contact and leaves committed trajectories in the simulation.
Check the V29 actor, material and warning tests alongside map sweeps.

V28. For repeatable combat captures, use `?three&verify&id=wedding&gun=15&tick=56`
or `?three&verify&id=tokyo&gun=44` with the render check below. This runs the
actual arena in round 15 with a fixed seed and extra player health. The
[probe](../../../../../scripts/last-local/render-scene.ts) sets wave 14 before
starting the next wave. Readback
verifies changing frames. Drop `verify` for 180 timed samples with no readback.

V27. Keep directional light, contact shadows and muzzle reflections aligned using
`district-light.ts`. Check byte counts in `last-local-v27-depth.test.tsx` when
changing scenery. GPU buffer bytes and download size are separate measurements.

V26. Stamp physical events in `event-stages.ts` and animate their lamps in `event-light.ts`. Keep repeated footprints deduplicated, animated marks bounded and reduced motion stable. The set bakes contact shading into its existing geometry. `actor-loot.ts` uses the actor rig only after the combatants. A per-view set suppresses duplicate sprites for modeled drops and clears on camera updates. The 2D and Light paths still render their icons.

Start with [the playbook](PLAYBOOK.md), [routes](MAPS.md), [weapon tuning](WEAPONS.md) or [the product plan](../../../../../docs/LAST_LOCAL.md).

From the Games workspace root, use `pnpm dev` and visit `/games/last-local`. The home catalogue lists this browser-only game in All and Solo. The direct route returns to the games list. Inside a connected Lounge, **Arcade → Play solo or with a bot** opens the same selector and its back arrow returns to the Lounge. The player can select all content immediately. Do not post practice scores to any Games endpoint.

Choose **Classic**, **Swarm** or **Siege** with either renderer. **World Tour** links three destinations across 15 rounds. Turn it off to stay on one map: a score run in Arcade 2D, rounds in Modern 3D. Both editions offer the 28 shared destinations. Arcade adds six straight-down maps under **All maps → Top-down**. Ward Nine, Fort Kestrel, Red Harvest and Black Hollow support single-map survival and World Tour. Signal Yard has barricades, and Open Field runs endless waves without interacting with the environment. The field ignores the tour setting and keeps the previous route choice for other maps.

V25 shares enemy stride profiles in [actor-gait.ts](../arcade-kit/actor-gait.ts) and weapon finishes in `kill-art.ts`. `district-light.ts` supplies both the WebGL rig and the baked Light graphics scene. `label-space.ts` measures control bounds on layout changes. Run the three `last-local-v25` suites and use `scripts/last-local/render-check.mjs` with `?id=wedding&gun=32&three&verify` and `?id=field&gun=0&verify` to check actual changing pixels in each renderer. Remove `verify` to measure frame intervals separately.

V22 adds the solo freeze and shatter mechanic in `ice.ts`. The Armory uses a separate simulation with the same cooldown, swapping and projectile code. Only shots reaching a chilled target can trigger the bonus. Both views consume the same contact events. Keep the model batch count, hit direction, demo pair coverage and flash budget under test with `last-local-v22-*`.

V21 keeps local solo inventory in `inventory.ts`. The sidearm stays separate. Roaming in `field.ts` uses the view radius cap in `sim-geometry.ts` to keep arrivals off screen across aspect ratios. The original partner wire limits stay in force. See `last-local-v21-*` tests for input handoffs, long-distance combat and 3D batch counts.

Build the standalone files from the workspace root.

```sh
node scripts/last-local/build.mjs Last-Local-Arcade.html arcade
node scripts/last-local/build.mjs Last-Local-Modern.html modern
node scripts/last-local/build.mjs Last-Local-Siege.html siege
```

Each includes both renderers, all three horde sizes, both routes, the complete art, CSS and licence notices. The edition argument sets the initial selection. Siege starts in Arcade 2D on a Night Bazaar World Tour. Use a fresh destination for each version you want to keep. All three work offline without a CDN or backend. Use a modern desktop browser with JavaScript enabled. The installed site and exported file have separate device settings.

## Combat and performance checks

The sight and tracer paths live in `combat-vfx.ts`. The bearing in `combat-feedback.ts` and stereo placement in `audio.ts` use the same confirmed hit origin. `atmosphere.ts` reuses the vignette and haze and batches rain. If the display copy of a mob acquires new fields, mirror them in `presentation.ts` and exercise transitions between roles in the pooled projection test.

Run these commands from the root. Give each browser build a new local filename. The optional second path for the render check is a checkout of the revision to compare with the current one.

```sh
pnpm exec vitest run apps/web/src/tests/last-local
node scripts/last-local/benchmark.mjs --profile
node scripts/last-local/render-check.mjs /tmp/last-local-current.html
```

Open the result locally with `?id=field`, `?id=wedding&three` or `?id=tokyo&gun=35`. Use the same viewport and keep the tab in front. Alternate versions at least three times. Each run starts Siege round 15 with seed 224, raises HP to keep the operator alive, simulates 150 steps and discards the first 20 of 200 drawn frames. One 60 Hz step advances on each display frame regardless of wall time. Check live enemies, kills and canvas size before comparing timings.

The output gives mean, median and p95 milliseconds for the scripted step through draw submission, the scene, the effects overlay and the frame interval. It excludes GPU completion, audio, live input and the DOM controls. Repeat separately with `&count` for the mean number of WebGL calls, Canvas paints and radial gradient creations. Instrumentation adds work. Keep these results separate from the Node simulation profile and real-device latency tests.

### Verify actual graphics

Add `&verify` to the local render page, for example `?id=wedding&three&gun=32&verify`, `?id=tokyo&three&gun=30&verify` or `?id=field&verify`. This separate fixed-step check runs 13 draws after the warmup. It counts the requested renderer's calls and compares the scene pixels on draws 1 and 13 before drawing the HUD. Empty, frozen, lost or invalid surfaces must fail. Inspect the result and the image. This mode runs synchronously even when background animation is suspended. Omit `verify` and `count` for timings. Browser frame intervals include scheduling and are separate from the simulation profile.

The pause menu reads the renderer actually in use. Retry rebuilds the view only. When retiring a surface, remove its listener before deliberate loss. Test one loss in play and one while already paused. Confirm restored WebGL graphics, unchanged ammo, round and timer, then resume.

## Module boundaries

- `arcade-entry.ts` loads the game and styles only when the Lounge opens a run. The host can provide a return callback and an optional seeded Open Field challenge to `mount.ts`. A challenge sets Arcade, Swarm and First Light for that run. It leaves the saved loadout alone. `spectator.ts` bounds public radar frames to 125 enemies, 14 pickups and 18 shots. Only the consenting host of a watched challenge sends updates. The viewer does not control the simulation. Circle challenges use a party note without a radar stream.
- `touch-controls.ts` validates saved stick size and position, selects unobstructed on-screen targets for optional auto fire and limits vibration frequency. Touch assistance operates on ordinary aim and fire input. It uses the same collision tests, ammunition and reload timing as manual play.
- `pincer.ts` assigns selected runners an approach from one side and checks the path against cover. The single-map champions replace the first promoted walker every five rounds starting at round three. Their extra attacks share the visible warning and the damage timer. `bosses.ts` uses the same locked directions for all five new phase-two volleys and their warning lines. Open Field and World Tour do not use these single-map additions.
- `armory.ts` handles the rack, comparisons and standard or forged preview. `weapon-stats.ts` supplies the same base calculations to previews and ballistics. `loot.ts` reuses the weapon art for both editions and clears captions out of the way of threats and active thumbs.

- `elites.ts` promotes walkers without changing wave totals. `elites-art.ts` paints the same tactical markers over both renderers.
- `contracts.ts` defines the three tasks per arena. `board.ts` pays out newly completed goals once per visit, including simultaneous completions. The bit masks in local storage serve only as souvenir stars. No stored value grants currency.

- The Next client entry imports `mount.ts` only after the route mounts. It passes the host sound preference. On teardown it cancels animation, releases event listeners, closes the audio context and disposes renderer resources.
- `simulation.ts` and the sim modules own one practice run. No DOM, storage, audio or network calls. `run.ts` advances at 60 simulation steps per second, converts controller input to world space and consumes transient cues. `input.ts` tracks each pointer independently.
- `survival.ts` resolves dodge timing, assisted aim, upgrades and extraction. `bosses.ts` shares each locked attack direction with `combat-vfx.ts`. `run-menu.ts` renders choices and run reports. The loop suspends at a decision, clears input and resumes only after a valid selection.
- `weapon-jobs.ts` holds what each weapon family is for, and `upgrades.ts` the 16 upgrades and the random offer. Both are plain tables read by the simulation and by the Armory and upgrade screens. An upgrade turns shared dials (`tuned`, `added`); add a rule of its own only when no dial fits.
- `street-lens.ts` is the 3D camera: steady, 50 degrees above the ground, never turning. `View.lens` holds it, and every overlay goes through `View.project`, `near` and `covered`, so nothing may assume a fixed scale. Every shared map plays its 3D rounds on a street. `street-push.ts` runs them: when, how many, and what each push leaves behind. `gates.ts` holds the gate rules both views share, `hordes.ts` the plan of each map. `gate-lights.ts` names the gates and points at the ones out of view. `scenery-street.ts` adds the haze and the red light on the paving. The houses are in `street-*.ts`, one builder per map.
- Clarity rules for 3D: a thin dark line of 1.7 pixels goes round every body (`inkOutline` in `world.ts`), each enemy type has one body colour (`actors.ts`), and bodies are drawn over cover so nobody is ever hidden. Bodies also stand further apart in 3D (`separate` in `sim-horde.ts`), so `roundSize` in `pressure.ts` sends fewer of them. Change the two together and run `balance.mjs --style street` against `--style rounds`. The world draws up to 4.1 megapixels before the frame budget lowers it.
- `score-run.ts` owns the solo 2D run on every map: points, multiplier, arrivals, named hordes, and the surprises of Open Field. `field-record.ts` keeps the best score of each map and pace. `headline.ts` keeps the name of a horde on screen until its time is over. `crowd-sense.ts` spreads a crowd round the player in both new modes. `field-marks.ts` paints the ground of Open Field. `createState` takes the style (`street` or `score`) as its last argument. Leave it out and a map keeps its ordinary rounds, which is what challenges, co-op, Arcade tours and replays do.
- `tour.ts` chooses two follow-up destinations with different locations and bosses. Travel carries the weapon, forge result, round upgrades, scrap and run totals into a fresh arena. The local power, shop perk, gate, hazards and pickups reset.
- `sim-horde.ts` runs Classic, Swarm and Siege. `siege.ts` defines 15 repeating formations, opening escape lanes, reinforcement groups and two boss arrivals every fifth round. Swarm and Siege share a spatial grid for neighbour checks. Swarm and shared Siege maps cap at 125 active enemies. On the overhead maps, Siege grows from 125 to 160 active enemies by wave eight. `special.ts` resolves the destination power using the current aim and consumes one charge. `special-art.ts` draws the effect from the original cast position.
- `classic-maps.ts` defines the four additional overhead layouts. The matching terrain, props, event effects and menu covers live in `classic-*.ts`. `pressure.ts` assigns deterministic strains and flanking groups. `actor-paint.ts`, `operator-art.ts`, `carried-art.ts` and `threat-art.ts` build the high-density overhead character layers.
- `combat-motion.ts` uses the simulation timestamp of the last shot. The renderer handles the kick without modifying the bullet or changing aim. `sound-weapons.ts` defines actions and forge signatures.
- `yard.ts` routes attackers through workshop entrances. Planks stop movement while leaving firing lanes open. `yard-terrain.ts`, `yard-doors.ts` and `overhead-actors.ts` draw the Arcade-only arena. Its menu art is a cached view of the opening, created on first use.
- `arcade.ts` combines `arcade-terrain.ts`, cached scenery from the pixel tile modules and layered character illustrations from `arcade-actors.ts` and `angled-art.ts`. The UI stays at screen resolution. `presentation.ts` tracks sustained slow frames and projects motion between fixed simulation steps. `battlefield.ts` bounds impact marks independently of blood settings. `splatter.ts` bounds the lifetime and count of world-space marks and debris. Its private random sequence has no effect on the round or drops.
- `world.ts` owns camera projection, light and station geometry. `actors*.ts` batch animated parts. `scenery*.ts` generate landmarks, cover, pavement and perimeter. `fallback.ts` rasterizes static terrain and shares the articulated angled actors with Arcade. Its pose sheet is limited to 196 slots, 1344 × 1344 pixels. `hud.ts`, `loot.ts` and `radar.ts` share layout data with the simulation. `direction.ts` assigns looks.
- The game keeps preferences, selected equipment, cleared map IDs and a personal Open Field score and kill record per pace in local storage. Reaching a five-round exit marks a map cleared. Never insert arbitrary data into the menu templates. Map and gun names, icons, markup and art come from bundled content. Private Open Field runs do not touch solo records.
- `duo-lobby.ts` owns the choice between offline bot practice and the optional same-origin private server. `duo-sim.ts` steps both players in a single world. `duo-wire.ts` validates bounded messages and `duo-client.ts` handles updates, pause, expiry and disconnects. The server in `scripts/last-local/duo-server.mjs` serves the game independently of Games rooms and the Lounge. See [setup and controls](../../../../../docs/LAST_LOCAL.md).
- `duo-room.ts` is the waiting room for friends at one party, and `duo-crew.ts` runs their shared game: `hostRun` in the first player's browser, `joinRun` in the others. `duo-bytes.ts` holds the binary messages, `duo-seat.ts` each guest's controls, and `duo-foresight.ts` moves your own player before the reply arrives. None of them touch the network; the party passes in a `RunLink`. Raise `BUILD` when rules or messages change. `scripts/last-local/crew-page.mjs` builds a two-tab test page. See [team runs](../../../../../docs/TEAM_RUNS.md).

- `cache.ts` and `cache-art.ts` place one shootable supply each wave. The collision test uses the travelled segment up to the first contact with a wall or enemy. A fresh tour destination has its own supply.
- `input-buffer.ts` accepts an early shot or dodge for five more 60 Hz steps. Pausing and swapping must not release a stray shot. `node scripts/last-local/benchmark.mjs` measures only fixed updates on three late Siege waves, with a large health pool to keep the scenarios running.

## Art and sound

The 28 menu pictures in `atlas.json` follow the order in `maps.ts`. Original generated 2 × 2 landscape sheets were split at their midpoints with a nine-pixel inner crop on each edge, then packed as embedded WebP. See [art notes](ART.md). The playable spaces use a separate mesh and painted floor for each theme. `weapon-art.ts` and `weapon-exotics.ts` draw 80 base weapons, 80 transformations and Keepsake. The in-menu firing range runs a separate simulation against fixed targets and stops on selection change, close, resize or loss of visibility. The audio bank synthesizes weapon, forge, event and boss cues on demand. A twelve-voice limit bounds busy encounters. A separate scene loop stops on pause and mute. The portable builds start with audio and blood enabled, subject to saved preferences. The web entry respects the Games sound setting. [icons.json](../arcade-kit/icons.json) contains bundled Lucide icons. The export includes the installed Three.js and Lucide license texts.

## Reload and input

The live reload timer and its optional second press use one window from `reloadMeter` in `sim-ballistics.ts`. The timer stores its original duration. The meter and ammo button show the same opportunity. A successful press completes the usual ammunition transfer and adds a run-local count. A missed press only consumes that attempt. A timed reload on a forged primary primes one bonus volley on the slot. `forge-volley.ts` defines each family’s effect, spread and description. The next successful shot clears the charge and consumes one ordinary round. The forged range preview starts primed, while the displayed damage figures exclude the bonus. The input buffer captures a dodge heading independently of a pending shot. The pause plan reads the simulation clock and sealed supplies directly.

## Checks

From the workspace root, run the V16–V18 tests and the longer simulation separately.

```sh
pnpm exec vitest run apps/web/src/tests/last-local-v16.test.tsx apps/web/src/tests/last-local-v17.test.tsx apps/web/src/tests/last-local-v18.test.tsx
node scripts/last-local/sweep.mjs --all
```

`sweep.mjs` and `replay.mjs` give the scripted player extra health, because they check counts and a clean finish. `balance.mjs` uses normal health and measures how hard each mode is; add `--check` to fail when Classic, Swarm and Siege are out of order. All mode numbers live in `difficulty.ts`. `weapons.mjs --check` fails when a weapon family is not among the six quickest at a job it claims. These scripts, the co-op server and the portable builds share `scripts/lib/game-bundle.mjs`.

The short matrix fires every standard weapon for 18 ticks on each layout, giving 2,720 starts. It also tests timed reloads across all 16 families. The longer sweep uses First Light, Siege, seed 224 and a scripted 60 Hz player. It expects a five-round extraction with 1,000 kills, two bosses and one champion on each of 33 destinations. Open Field can end in a wipe or at the six-minute limit. Omit `--all` to exercise Open Field, Indian Wedding and Ward Nine, or supply map IDs such as `dubai bali`. Output is one JSON record per map.

Check the cabinet separately with two eligible sessions. Verify that the invitation reaches the intended audience, the challenge has the same initial horde, radar requires opt-in, the avatar stays still while playing and the return button restores the same Lounge. Check party voice with two microphones and permission both granted and denied.

Run `pnpm exec vitest run apps/web/src/tests/last-local` and the repository verification groups described in [the workflow](../../../../../docs/WORKFLOW_VERIFICATION.md). With the development server available on the configured test port, run `python3 -B scripts/verify.py browser --browser-file tests/browser/last-local.spec.ts`. Browser journeys cover edition and pace changes, the blood toggle, the last arena, Fireflies, a dual-pointer or keyboard/mouse firing gesture, a dodge, the backup pistol, pause, resume and exit. A passing simulation test cannot establish smooth frame pacing, real touch behaviour or audio quality.
