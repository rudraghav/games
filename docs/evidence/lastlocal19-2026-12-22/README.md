# Last Local V16–V19 production verification

On 22 December 2026, Games main advanced from 83284a8 to [1c800d4](https://github.com/rudraghav/games/commit/1c800d4c239b9b19b8d299eff2493e38369b1ceb). The single Vercel production deployment dpl_EzLFbUH2Rt9fJtbqbuyYc3hgQMry serves [Last Local](https://games-seven-black.vercel.app/games/last-local) and the [Lounge](https://games-seven-black.vercel.app/lounge) in Mumbai. The verification branch is local.

## What passed

- All 1,881 frontend tests across 150 files, app and browser-spec TypeScript, ESLint, 54 Next pages, tooling checks and Lounge budgets. The lazy Lounge JavaScript measured 216.4 KB gzip against 260 KB. The Lounge texture budget stayed at 1,001.3 KB out of 1,024 KB.
- The simulation fired all 80 guns on all 34 maps for 18 steps per combination. The longer First Light Siege sweep cleared all 33 structured maps. Open Field reached 137 active infected and 945 kills before a round five defeat. The three World Tour replays matched V15 byte for byte. The busy simulation benchmark recorded a median p95 of 448.46 microseconds per step. These figures exclude rendering and phone input.
- Two local socket clients passed independent movement, pause, third-seat rejection, origin, disconnect and bot checks. All 12 cabinet and 6 spectator tests passed. A local two-view simulation showed real frames via BroadcastChannel, with the radar following HP through game over. The invitation was simulated. The 62 map audio mixes and 240 weapon mixes passed finite sample and level checks. No real speaker or haptic measurement.
- In the isolated browser fixture, simultaneous frames caused a background pause. Focused 360 × 670 and 844 × 390 synthetic pointer runs both fired, stopped on release, then fired using just the movement stick with auto fire on. The synthetic test stubbed capture because browser hardware capture requires a physical pointer. The 350px party view displayed all touch settings. A local fixture logged an unattributed MutationObserver exception. No corresponding error in the direct production build or live gameplay. Standalone browser launches were unavailable so interactive tests used the in-app browser.
- The local production build at 375 × 667 showed two Armory columns. Selected Ray guns, Mind Melt, Forged and Test fire. Equipped the base gun, started Open Field, rotated mid-run, resumed in 844 × 390 and registered kills.
- Verified 7,313 upload files, 6,792 identical before/after runtime inputs, production alias, Git commit, region, signed voice distribution and unchanged provider settings. No backend, database schema, policy or voice permission changes. Three-way merge rehearsal against party-social 7131f7a passed for the overlapping files. That checkout was left untouched.
- All 123 hosted responses matched expectations, including 118 HTTP 200, one 401 and four 404. Vercel reported zero runtime warnings, errors or fatal events and zero HTTP 5xx responses between 17:14:13 and 17:20:10 IST.
- Live Games card opened the shooter. Open Field Swarm with a bot reached 42 team kills, then paused both players. Indian Wedding solo fired and showed the Dhol event countdown. The game returned to the Games library.
- One live guest entered the Persian salon. Quick join → Last Local arcade → Walk to the cabinet moved the avatar. Tapping the cabinet launched the menu. Indian Wedding accepted movement, firing, pause, map select and Back to lounge. The avatar and camera returned to the same position. At 390 × 844 both cabinet tap after the camera settled and list entry opened the arcade. No invitations were sent to real guests.

## Limits and follow-up

- Zoom and minimap overlays can overlap the cabinet edge. The first tap during camera movement after rotation missed. The central screen remained tappable once settled. Keep Quick join and list entry available.
- The first catalogue API response took 14.81 s. A separate client measured 5.28 s, then 86 ms for the same endpoint and 52 ms for the game route. These are individual observations from the test network. Investigate cold loads separately from combat latency.
- The owner database comparison could not connect to the Games database pooler. No physical phone, microphone, authenticated private party, cross-account hosted radar or inter-network co-op test. Live public challenges are separate runs. Shared human play is still a private LAN feature.

## Cleanup

Retired the verified disposable upload clone (394,100 KiB), build (240,648 KiB), browser fixture (6,064 KiB) and six scripts or PID files (24 KiB). Both task servers exited and the temporary backend environment symlink was removed. Kept the isolated development repository, branches, dependencies, private release receipts, pinned operator, attempt record and concise test logs. No other project or checkout was cleaned.
