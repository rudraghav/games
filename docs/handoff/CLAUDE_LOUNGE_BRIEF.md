# Claude assignment · Make the lounges feel like different places

Work on the **Games lounge experience only**. Codex is working on Last Local, its game clock, Safari, sound and shooter tests in a separate checkout. You own an independent lounge branch. Do the implementation, playtest it, iterate on the result and return your evidence and commit IDs. I will handle integration separately.

## 1. Start from the current game without touching the other checkout

The old top-level Games folder contains other work. Do not work directly there. The newer personal Games clone at `/Users/rudraghav/games/output/last-local` has a separate active branch. Use that clone to create your own linked checkout from the latest `origin/main`. Never switch its branch, stash, reset, sync, delete, clean or edit its files.

Run this in a new shell. Choose a new branch and sibling directory if either name already exists. Do not reuse another person's working tree.

```sh
set -e
repo=/Users/rudraghav/games/output/last-local
work=/Users/rudraghav/games/output/claude-lounge-spaces
git -C "$repo" remote get-url origin
git -C "$repo" worktree list
git -C "$repo" fetch origin main
git -C "$repo" log -1 --oneline origin/main
test ! -e "$work"
git -C "$repo" worktree add -b claude/lounge-spaces "$work" origin/main
cd "$work"
git status --short --branch
git merge-base --is-ancestor 9dc43de HEAD
python3 -B scripts/task.py list
```

Verify the remote is the personal `rudraghav/games` repository. If the last ancestry check fails, investigate which clone and main you have before editing. Record the starting SHA. Read AGENTS.md, the latest progress entry, docs/process/feature-kickoff.md and docs/WORKFLOW_VERIFICATION.md. Claim only the exact lounge paths below using your own stable owner ID. Use your own checkout's progress.txt for a short dated entry. Place detailed results in a standalone evidence folder. Keep any journal conflict separate for integration.

Read docs/handoff/README.md, LOUNGES.md, DESIGN.md, DECISIONS.md, REFERENCES.md and VERIFICATION.md in that directory, then docs/PRD.md, docs/APP_FLOW.md, docs/LOUNGE.md, docs/UI_UX_SYSTEM.md, docs/UI_CRAFT.md, docs/PRIVATE_PARTIES.md and apps/web/src/features/lounge/README.md. Review the actual V28 and V29 matched pictures in docs/evidence. Treat five-space previews and older migration instructions as historical. Resolve inconsistencies against the code and record what you find.

## 2. Keep the work independent

**Your editable area** is the lounge world under `apps/web/src/features/lounge/world/`. Limit the change to venue-specific modelling, materials, floor plans, navigation data, visitor guidance, styles and associated tests. Start with these files.

- `model/destinations.ts`, a new garden-specific layout module, `model/house.ts` and `model/venues.ts` only where needed.
- `destination-furniture.ts`, `house-furniture.ts`, `landmarks.ts`, `scenery.ts`, `venue-architecture.ts`, `venue-models.ts` and `venue-motion.ts`.
- `VenueGuide.tsx`, `VenuePlan.tsx`, `venue.css` and `house-activities.css`. Scope styles to these screens.
- Focused tests alongside these files or dedicated lounge-only browser specs, the lounge README, docs/LOUNGE.md and a new dated folder under docs/evidence. Put any approved original art in a dedicated venue subdirectory with a source and licence ledger.

**Keep these boundaries.**

- No edits to Last Local, the game route, shooter assets, shooter CSS, shooter tests or scripts/last-local. You can run the existing lounge-check.mjs there read-only. Leave Arcade.tsx, arcade-cabinet.ts, arcade-relay.ts, arcade.css, challenge and radar behaviour untouched. Verify the cabinet remains reachable and returns correctly.
- Preserve the shared renderer lifecycle, focus handling and network plumbing. Leave LoungeApp, PartyFloor, PartyStage, SalonScene, transport, layout.ts, presence and frame-governor code unchanged in this branch. If an essential improvement needs an excluded file, isolate the dependency in a note with a proposed interface and continue the independent work.
- No global theme, shared components, sign-in, accounts, server/API, database, migrations, Realtime, LiveKit, deployment configuration, dependency lockfile or release changes. Keep guest permissions, access flags and membership unchanged.
- Work with local synthetic guests. Pick unused loopback ports and an isolated test environment. Never stop another session, restart the user's browsers, close Codex's windows, point a test at production data or reuse an active .next directory. Do not copy credentials into Git or evidence.
- Commit only your reviewed changes on the feature branch. No merge into main, production push, deployment, migration or alias change. Leave the branch available for review.

## 3. Product brief

I want places people can recognise and enjoy even before they start a game. Aim for tactile, stylised, believable spaces with convincing elevation, grounded furniture, expressive characters, varied light and clear social activities. Avoid fluorescent rectangles, interchangeable cushion layouts, generic floating labels, decorative panels and heavy postprocessing. Make a person able to point to the stage, seat, drink, table or fire that they want to approach.

**Audit all seven first.** Visit Persian salon, Monsoon terrace, Moonlit garden, Coral club, Starlight observatory, Dune Palace and Frat House. For each, record the first thing you see, a natural meeting point, a secondary activity, a confusing interaction and a repeated element. Choose matched baseline camera views before coding. The first five currently share much of their circulation. Recolouring the same table arrangement will not solve that.

Implement the following in priority order. Make each section independently reviewable. Finish one playable, measured space before multiplying changes.

### A. Moonlit garden · prove a distinct plan

Design an asymmetrical route around a koi pond. Create a low bridge or stepping-stone crossing, a planted edge, one stronger visual landmark and two quieter conversation spots away from through traffic. Give visitors a clear path back to the arrival point. Make pond feeding understandable from the scene. Keep the environment subdued, with reflected moonlight and lanterns helping people find entrances and paths.

Inspect model/destinations.ts and model/layout.ts before moving anything. Derive props, collision, approaches, seats, camera bounds, hit targets and floor plan from the same data. Preserve the six directory spots in order **t3, t6, t2, t5, t1, t4** and their **6, 4, 6, 5, 6, 4** table seats. The earlier handover sentence omitted t4. Keep all 31 table seats and existing identities. Conversation nooks must not create new game tables or imply privacy. Preserve walkable spawns, cabinet access, landmark reach and meeting behaviour for both public and private visitors. If coordinates are enforced server-side, leave the incompatible portions out and report the exact boundary.

### B. Frat House · make the rooms work as a house

Preserve both stair routes, the gallery, ground floor and backyard. Keep Beer pong, Flip cup, Pool and Darts in their existing station order and retain gameplay rules. Give each table its own silhouette and working surface. Check cup rims and racks, table rails, balls, pockets, dartboard height, footing, hand placement and sightlines at normal zoom.

- Downstairs, make the drinks area readable through a counter edge, bottles, cups and warm local light. At the DJ booth add physical decks, speaker cones, cables or trim where visible. Integrate the dance floor into the room through raised borders, floor materials, light spill, rhythmic movement and a steady reduced-motion state.
- Upstairs, separate the vinyl corner, chapter library and darts by function, furniture and materials. Make railings and stair openings communicate elevation without hiding faces or taps. The current height model is split-level. Do not promise a walkable basement directly underneath another room without a separate floor model.
- Outside, arrange seating around a believable firepit with restrained ember and contact light. Check the s'more activity in timed and untimed modes. Keep routes clear and make the way back inside visible.

### C. Dune Palace · make it feel like a festival

Use the Rajasthan desert festival inspiration to create original spaces. Separate the Palace stage under warm arches from the cooler, more intimate Afterglow tent using different proportions, materials, silhouettes and lighting. Compose a woven procession route, tent poles and fabric tension, small pools of lantern light, a quieter camp and a recognisable chai stop. Inspect stage edges from both directions. Keep beams away from text, shadows attached and markers above walkable surfaces.

Preserve the existing spatial mix and each listener's music choice. Walk between stages with sound on and muted, test the camp and chai interactions, then check the route in List view. Use existing authorised audio. Do not import recordings from reference videos or recreate festival branding.

### D. Other destinations and navigation

For the salon, terrace, reef and observatory, propose a different spatial idea for each. Implement low-risk improvements you can measure within the existing frame and download budgets. Consider intimate hearth seating and carved joinery, sheltered rain-side social areas, shell alcoves around a reef spine, or a radial brass observatory under an orrery. Report honestly which are implemented, prototyped or deferred.

In the venue guide and map, distinguish where I am, what I am previewing, where I can walk and which action will actually start an activity. Browsing must never silently move me or join a game. Make focus return predictable after closing a panel. Check keyboard, touch, rotated view, zoom, crowded person selection, reduced motion, list-only mode and operation without WebGL.

## 4. Visual and performance method

Use the existing Three.js batching, shared materials and local assets first. Research references for the specific problem. Start with docs/handoff/REFERENCES.md, [Ocupus’s festival stage work](https://ocupus.in/work/magnetic-fields-festival-2024), Bruno Simon's portfolio, Three.js instancing, baked lighting and the earlier social-design review. Cite direct sources and record the specific lesson and whether it shipped. If using an offline model tool or original texture generation, pilot one prop. Verify scale, pivot, silhouette, UVs, alpha, mesh cost, licence, transfer size, hit area and fallback before adding more. Blender previously failed a Metal check. Keep a code-defined alternative. No runtime asset downloads from arbitrary external servers.

Photograph the same angle, zoom, viewport, device scale, time, pose and guest count before and after. Include a full interface screenshot and a scene-only view. Use ordinary play distance first. Test 320 px width, 390 × 844, 844 × 390 and desktop. Try 0, 5 and 49 simulated peers in addition to the local visitor. Check overlap, blocked routes, avatar feet, table prompts and group labels. Never label emulation as a physical phone result.

Use the existing read-only renderer harness from your own worktree. Write only into your own ignored scratch folder. Verify the example views below against scripts/last-local/lounge-scene.ts before comparing them.

```sh
mkdir -p .vercel/claude-lounge-qa
node scripts/last-local/lounge-check.mjs .vercel/claude-lounge-qa/scene.html
```

- `?zone=garden&view=fit`
- `?zone=frat&view=dj&zoom=84&pose=sway&cast&guests=5`
- `?zone=dunes&view=palace&zoom=48&guests=49`

Repeat with reduced motion and timed mode separately. Use an independent foreground control to check natural animation frames. Record visibility, browser, renderer and hardware for each run. A static WebGL readback establishes what drew. It cannot establish sustained frame rate. If WebGL is unavailable, say so and continue the layout, interaction, accessibility and fallback checks. Do not alter the shared clock to make a hidden browser pass.

## 5. Acceptance and return

- Run the affected world tests and add assertions for routing, reachability, table/seat parity, placement and station picking. Check keyboard/list parity, two separate guests, public and private visits, and leaving an activity without losing the visit. Smoke-test the existing arcade entry and return without editing it.
- Use `python3 -B scripts/verify.py --list` and `python3 -B scripts/verify.py --plan frontend tooling`, then run `python3 -B scripts/verify.py frontend tooling` from the isolated checkout. Run targeted destinations, lounge, performance and party-integration browser specs against your own local test server. Identify skipped or unavailable checks. Run node scripts/check_lounge_budget.mjs against the finished build.
- Prior V29.1 measured 220.6 KiB compressed lounge JS and 665.4 KiB textures. Remain under the 260 KiB and 768 KiB limits. Compare draw calls, triangles, p95 frame cost, loading, repeated entry and exit and any texture growth with matched workloads. Explain any trade-off. Salon-only performance data does not establish crowd performance at the festival.
- Find and fix at least one problem seen in your first rendered result. Show the iteration. Keep selected evidence and reproducible commands. Remove only your own disposable captures, test data and processes.

Return your branch and commit IDs, a short tour of what changed per destination, before/after images, measurements, exact checks and failures, remaining risks, changed paths and suggested integration order. Confirm the protected paths and production were untouched. Keep an unfinished prototype clearly separate from finished work.
