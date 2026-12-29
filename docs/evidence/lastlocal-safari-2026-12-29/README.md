# Last Local · browser interruption checks · 29 December 2026

**Local changes from Games main 9dc43de.** [Prior public release](../../handoff/VERIFICATION.md) · [Clock implementation](../../../apps/web/src/games/last-local/play-clock.ts) · [Test page instructions](../../../apps/web/src/games/last-local/README.md) · [Browser tests](../../../tests/browser/last-local.spec.ts)

## What failed

The existing public build opened Indian Wedding in Safari and reported WebGL 2. After holding Space and opening Pause several seconds later, Time still read 0:00. The round count of nine includes enemies yet to appear. It can stay unchanged until a kill and is insufficient evidence of a stalled simulation.

A previous independent Safari page counted timers but no animation callbacks while hidden. This time Safari stopped responding to UI automation after a request to close the isolated test window. Another private party window existed in the same application. Safari was left running to preserve it. No post-fix Safari pass is claimed.

## What changed

Starting solo, a challenge or a team run now checks visibility immediately. A hidden document opens Pause and cannot play by tapping Resume while still hidden. Page hiding and restored-page events also interrupt an active run. A visible startup that receives no first callback for two seconds offers a retry if the browser is delivering timers. There is no replacement simulation timer. A fully frozen browser cannot run a timeout until its event loop resumes.

Each resume resets time accumulation, inputs and the performance sampling window. Late callbacks from a retired request cannot start a second loop. Visible local bot practice now pauses on blur. Real LAN companions can still use two visible windows. An explicit sound unlock handles an interrupted audio context. No server, schema, social room, game balance or shared UI changes.

## Evidence from this checkout

| Surface | Observed result | Limit |
| --- | --- | --- |
| Plain Chrome control | Visible and focused, 530 animation callbacks and 20 quarter-second timer callbacks in about five seconds | Independent scheduling control, no gameplay or GPU claim |
| Baseline vs updated package | On simulated visible-window blur, bot practice used to continue. The updated game opened Pause and resumed. At 320 × 700 it advanced from 0:01 to 0:03. | Local browser, synthetic blur |
| Hidden first start | Temporarily set the test document's hidden flag before startup. The baseline lacked a pause path. With the fix, initial launch and hidden retry both paused at 0:00. Restore visibility and choose Resume, then 27 / 150 and 0:01. | Controlled reproduction in Chrome. No fake simulation steps. |
| First callback withheld | Withheld the initial frame callback on a disposable page. A visible recovery message appeared. Restored native callbacks and chose Resume. The rifle fell to 27 / 150 and Time reached 0:01. | Fault injection limited to this test page |
| Modern Indian Wedding | On the full local Next production build, the Light fallback reported 3D unavailable. Retry 3D preserved the pause. Resume retained 28 / 150 and the clock advanced. The separate clock export advanced from 0:01 to 0:02 with a swap to Keepsake. | Chrome and the in-app browser lacked WebGL 2. A failed retry is different from successful GPU restoration. |
| Arcade Open Field | Clock export showed 25 / 150 and 0:01, then 0:03 after resuming. Two synthetic pointers at 390 × 844 and 844 × 390 fired, cancelled, dodged and swapped. Paused ammo stayed 25 / 150 through resume before switching to 12 / ∞. | Inspected both screenshots. Synthetic input bypassed OS pointer capture. No physical phone test. |
| Local provisional page events | Simulated pagehide and persisted pageshow kept controls paused until explicit resume in both views. | Opening a separate automated Chrome tab left the first running. It did not demonstrate an actual hidden-document transition. |
| Deterministic combat | All 33 structured maps extracted at round five. Open Field reached round four, 609 kills and 132 peak enemies before death. World Tour seeds 224, 253 and 888 each completed round 15 with six bosses. | Fixed simulation, gameplay balance still needs observation |
| Two loopback clients | Shared pause, separate controls, third-seat and invalid origin rejection, disconnect and bot wipe passed. | Local sockets, no public internet co-op |
| Simulation benchmark | 1,967 busy steps, median 95.42 µs and p95 180.13 µs | One run on this Mac. No display, audio, input latency or thermal measurement. |

## Verification summary

The final local run passed type checks, lint, 2,182 tests in 195 frontend files, 54 built pages, the import checks and 58 workflow and release tests. The compressed lazy lounge bundle was 220.6 KiB against 260 KiB. Textures were 665.4 KiB against 768 KiB. Report ID `verify-c7689ccaaf484a268aa1beed9b10317f`. The optional clock strip is absent from the ordinary export. A byte comparison confirmed the default export was unchanged by adding the diagnostic flag.

The first frontend attempt lacked the Python environment needed by unrelated three-game policy tests. A temporary link to the existing Games environment let those tests run. The next pass was marked inconclusive because the browser spec changed during verification. The clean final rerun supersedes both attempts.

## Repeat the checks

Use the existing project setup with a working backend Python environment for the cross-game policy tests. Run from the repository root.

```sh
python3 -B scripts/verify.py frontend tooling
pnpm exec tsc -p tests/tsconfig.json
pnpm exec playwright test tests/browser/last-local.spec.ts --list
node scripts/last-local/sweep.mjs --all
node scripts/last-local/replay.mjs charminar 224 253 888
node scripts/last-local/duo-test.mjs
node scripts/last-local/benchmark.mjs
```

The dedicated browser spec now discovers eight cases each on desktop and phone. Both configured projects use Chromium. The installed headless Chromium failed macOS process registration. The separate Playwright WebKit process aborted during launch. Type checking and discovery passed. The 16 cases were not executed to completion. Use a configured local Games server with a functioning test browser for the full suite.

```sh
pnpm exec playwright test tests/browser/last-local.spec.ts --project=desktop --project=phone --workers=1
```

## Next foreground check

1. In a visible native Safari window, run the two local diagnostic exports. Confirm visible status and increasing counters before starting. Compare Indian Wedding in WebGL 2 and Open Field in Arcade. If 3D is unavailable record the fallback explicitly.
2. Move, fire, pause and note ammo and time. Switch to another tab, return after ten seconds and check that the same run is paused. Resume once. Confirm advancing time, no catch-up, no duplicate shots and no audio burst. Repeat with Back then Forward where the browser restores the page.
3. Check real WebGL loss while playing and while paused, followed by successful Retry 3D. Match HP, ammo, weapon, wave and time. The browser spec explicitly skips this part without the extension.
4. Repeat on iPhone and Android with real thumb input, rotation, interruption, audio and warm-device performance. Keep phone, desktop and viewport evidence separate.
