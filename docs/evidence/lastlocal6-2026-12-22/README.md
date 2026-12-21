# Last Local combat pass · 22 December 2026

Local build based on the [second production release](../lastlocal5-2026-12-22/README.md). The Games route and the portable HTML use the same combat code. Progress belongs to the browser and is separate for the portable game. No backend, lounge or provider edits in this pass.

## Controls and combat

Quick trigger presses, touch flicks and dodges can survive five additional simulation steps. Tests check aim direction, a single discharge, cooldown expiry, cancellation and held input. The sight responds to the weapon while the shot direction stays fixed. Enemy rounds have visible tails. Stereo warnings distinguish elite attacks, with visual cues for muted play. See [references](../../LAST_LOCAL.md#combat-references-and-checks).

A shot can break one local container per wave. The reward is health if hurt, otherwise reserve ammo if depleted, otherwise 20 scrap. It must be collected. All 28 positions are reachable before opening gates. Tests cover walls, enemy fire, wave resets and reward choice.

## Results

- Frontend and tooling passed including lint, types, 1,488 frontend tests, the Next production build and lounge budgets. The dedicated Last Local suite passed 376 tests across 13 files. Reports verify-904410f048f34edaaf2fc5ebe160cb66 and verify-7c7fec48150c4a4e9883f7f8a389e354.
- Connected Chrome at 844 × 390 showed Resume and Map select together. Indian Wedding in WebGL displayed the opened mithai box. Moving onto its drop increased scrap from 10 to 30. Anime Street in Arcade started with 72 enemies, four kills and eight rounds expended in one burst. A system-output recording contained a signal during shooting. No listening quality or audio delay measurement.
- The standalone file served on loopback at 320 × 700 opened Indian Wedding in Arcade Siege with 144 enemies in the first round. Both pause actions stayed visible, all three contracts were readable after scrolling and Map select worked. The desktop Chrome viewport checks do not establish physical two-thumb or iOS behaviour.
- Three seeded Siege tours finished round 15 with 4,316 kills and six bosses each. Reproduce with `node scripts/last-local/replay.mjs charminar 224 0 113530`. The isolated collision optimisation was also checked against 280,000 sight lines and 336 snapshots on all maps and paces before supplies were added.

## Simulation cost

Run `node scripts/last-local/benchmark.mjs` with the same harness and Node version on both trees. The harness uses the first gun, seed 224, a large health pool, 720 fixed steps on each of Night Bazaar, Floating Market and Neon Strip, one warm-up and three timed runs. Each timed run had 1,991 of 2,160 steps with at least 100 enemies. Combat outcomes matched. Median of the three measurements on the development Mac follows.

| Simulation step | 8315c2a | Local combat pass |
| --- | ---: | ---: |
| Median | 0.394 ms | 0.263 ms |
| 95th percentile | 0.718 ms | 0.412 ms |

The measured reduction at the 95th percentile was 42.6%. This excludes rendering, audio, event delivery and display latency. No frame rate or real-device input latency claim follows from this test.
