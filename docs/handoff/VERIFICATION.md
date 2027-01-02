# Release evidence, open risks and next assignments

[Handover](README.md) · [Test workflow](../WORKFLOW_VERIFICATION.md) · [Deployment procedure](../DEPLOYMENT.md) · **Snapshot on 29 December 2026, live version updated 2 January 2027**

## What is live

**House party 18**, since 2 January 2027: `dpl_DWHDRCmUrdWDNmTNuQMZcLacsRTw` at `1c31160`, database
`c3e7a51d9b46`. Results and limits are in its
[release record](../evidence/houseparty18-release-2027-01-02/README.md). The way back is in
[Deployment](../DEPLOYMENT.md#house-party-18). It changes one thing since
[house party 17](../evidence/houseparty17-release-2026-12-31/README.md).

One fault is still live: someone who refreshes the page in a lounge can be missing for another person
until they next move. It is fixed on `claude/last-train` since 2 January 2027 and waits for a release.

### The release before house party 17, V29.1

| Item | Result checked on 29 December |
| --- | --- |
| Target | [Personal Games production](https://games-seven-black.vercel.app), Vercel `bom1`, Mumbai |
| Source | [ef4b2aa91dfce5b626f32ef0249ad3c5749ec6c2](https://github.com/rudraghav/games/commit/ef4b2aa91dfce5b626f32ef0249ad3c5749ec6c2), verified on GitHub main before deployment. Runtime is V29.1 from `af408f0`. Subsequent handover Markdown does not change the application. |
| Deployment | `dpl_DBvc1RpvynRatQwaoGrZsFspHt8D`, ready and checked at 05:34:33 UTC / 11:04:33 IST. Previous production deployment was `dpl_HwwaLEucfdHou7ETzNmWNRqaphfG`. |
| Identity checks | 7,419 upload files. All 6,848 runtime files matched before and after. Runtime fingerprint `07a2c76fb23a35dc2eb31a1b7ac9c7969d95c2a219c031f2ab5af8429d8ec427`. Signed LiveKit assets and provider settings matched. |
| HTTP | [Home](https://games-seven-black.vercel.app), [Last Local](https://games-seven-black.vercel.app/games/last-local) and [lounge](https://games-seven-black.vercel.app/lounge) returned 200. All 123 checks in [the hosted verifier](../../scripts/check_hosted_http.mjs) passed, including expected denials. |
| Provider logs | No warning, error, fatal or HTTP 5xx records returned for 05:32:05–05:35:59 UTC. This window covers release checks only. |
| Live interface | Opened the home tile and started Indian Wedding with First Light, Modern 3D, Classic. Toggled auto fire with G, restored manual fire and inspected pause. WebGL 2 was reported. The timer stayed at 0:00 and the remaining-enemy counter stayed at nine. **Unresolved.** |
| Data | No database migration, server edit, credential change, account transfer or provider configuration change in this deployment. |

## Earlier checks that still inform this release

These measurements come from the linked builds. They were not repeated as part of writing this documentation.

| Source | What passed | What it leaves open |
| --- | --- | --- |
| [V27](../evidence/lastlocal27-2026-12-28/README.md) | 9,524 backend tests and production application of `b6f841cd209e` after `a92f6d3b7ce1` | This is the prior backend result. A future change needs its own verification. |
| [V28](../evidence/lastlocal28-2026-12-28/README.md) | Actual WebGL frames exposed marker, lighting and occlusion defects that were corrected | A fixed pose does not test touch, time progression or a whole visit. |
| [V29.1](../evidence/lastlocal29-2026-12-28/README.md) | Types, lint, 2,175 frontend tests across 194 files, production build, size budgets, contracts and tooling. All 33 extraction runs cleared. The endless field player died in round four with 609 kills. | One scripted player and seed cannot establish balance or fun. Dying in Open Field is a valid end state. |
| [V29.1 renderer](../evidence/lastlocal29-2026-12-28/README.md#matched-scenes) | Actual local Safari WebGL 2 and Canvas 2D, 21 retained images, 39 lounge scenes and 39 tap assertions. The deterministic local clock let the player fire, dash, pause, resume, switch and return. | Fixed-time captures omit HTML. The local clock override cannot prove hosted animation or sustained FPS. |
| [Earlier public UI](../evidence/lastlocal29-2026-12-28/README.md) | Entry, weapon list, both editions, Frat House list, bonfire and festival stops were reachable. A plain control page reported hidden with six timer callbacks and zero animation frames. | A blank live lounge canvas and a stopped game clock had a plausible common cause. Only the symptom was observed again on 29 December. A visible retest is needed to establish the cause. |

## Assignments in recommended order

Priorities below are recommendations. Assign each independently. **Start with A** because a live tab that cannot advance would block both gameplay evaluation and further visual work.

### A · Reproduce foreground animation and recovery

**Owner** — browser/runtime. **First files** — [shooter module](../../apps/web/src/games/last-local), [lounge world](../../apps/web/src/features/lounge/world), [existing game journey](../../tests/browser/last-local.spec.ts).

1. Open a normal visible, foreground Safari window. Record the version, OS, device, tab visibility, focus and whether the window is covered. Repeat in Chromium. Keep the window visible while testing. Use the live home tile first, then a direct link as a control.
2. Run an independent frame and timer probe in a disposable local control page under the same browser conditions. Record `document.visibilityState`, `document.hasFocus()`, timer callbacks and `requestAnimationFrame` callbacks over ten real seconds. Observe the app with browser performance tools. Do not inject a replacement clock into the app for this check.
3. Start Indian Wedding, Classic, First Light. Check renderer in pause and resume. Observe ten seconds of normal play. Move and aim in opposite directions, fire, reload and dodge. Record timer, enemy positions, ammunition, player health and a short capture with HUD. Repeat with Arcade Open Field.
4. Visit Frat House or Dune Palace. Compare map and list, walk to an activity, switch tabs, return, then enter and exit an activity. Check animation, route progress and whether the controls respond after focus returns.
5. If the plain page also has no frame callbacks, repeat in a genuinely foreground browser before changing game code. If the control works and the game stalls, inspect visibility listeners, pause state, animation scheduling, lost context, first-frame exceptions and route teardown. If just one renderer fails, compare its boot and recovery path with the other.

**Acceptance** — observed progress and input in each visible view, intentional pause while hidden, clean return without a time jump or duplicate animation loop, and clear evidence per browser. A reproducible failure should include the first differing step and a small regression test. Do not make a background tab simulate continuously just to turn a check green.

### B · Touch, mobile layout and sustained performance

**Owner** — interaction and rendering. Start at [design](DESIGN.md), [combat](LAST_LOCAL.md) and [lounge performance](../../tests/browser/lounge-performance.spec.ts).

- Use 320 px width, 390 × 844, 844 × 390, a tablet and a laptop. Test browser chrome, safe areas, 200% text zoom, reduced motion and a software keyboard. Compare the gun menu, map picker, pause sheet, guest panel and bottom dock. Confirm no accidental page scroll while aiming.
- On a physical iPhone and Android device, move and aim simultaneously, tap dash and cycle, release one finger outside its stick, rotate, background and resume. Play long enough to see sustained heat and battery effects. Record model, browser, starting temperature state and duration.
- Use the same seed, camera, equipment, enemy count, display scale and quality when comparing versions. Report frame time distribution, slow-frame counts and input feel before and after warm-up. Check a full room and overview with 50 simulated people. Keep a separate line for real participants.
- Rehearse graphics loss locally. Verify the fallback, retry, retained inventory and timer, no duplicate input listeners and continued list access if WebGL is unavailable.

**Acceptance** — core actions remain reachable in both orientations, a cancelled touch never sticks, retry preserves the run, and measured regressions are explained with matched screenshots or profiles. Browser presets cover layout only. Physical touch, haptics, native share and thermal behaviour are still unverified here.

### C · Real guest boundaries and voice

**Owner** — social and backend. Use [private parties](../PRIVATE_PARTIES.md), [party recovery](../../tests/browser/party-recovery.spec.ts) and [voice](../PARTY_VOICE.md). Start with isolated test identities and disposable data. Check configured eligibility before attempting audio.

1. Use host A, approved guest B and unapproved C in independent sessions. Exercise code, link, approval, lock, capacity and a rotated invite. Assert that C cannot read the request list, presence, table cards, messages or voice credentials.
2. Start a main and side game. Change place while someone is seated. Refresh, transfer host authority, leave a table and rejoin the floor. Capture who can start, join, view, remove and re-enter.
3. Test blocking and removal while a panel, conversation or game is already open. Check cached content and reconnect. Verify a public link cannot bypass the party door. Compare map and list after each change.
4. With consenting eligible testers, verify listen-only, microphone denial, hold-to-talk, release, mute, moving away, a changed audience and leaving the party. Simulated audio proves state transitions only. Never store conversation audio or live access tokens in evidence.

**Acceptance** — authorised players retain the correct seats, excluded people receive no unauthorised data, old capabilities fail as expected, voice stops on loss of eligibility and a changed audience requires fresh consent. Live multi-user audio and the full authenticated matrix remain open.

### D · One measurable visual improvement at a time

**Owner** — scene design. Use the [V29 pairs](../evidence/lastlocal29-2026-12-28/README.md) and [references](REFERENCES.md).

- For combat, compare an overlapping pickup, muzzle flash, character silhouette and imminent attack in Tokyo, Wedding and Open Field. Choose one visibly weak pose or material. Capture a matching frame at player scale and a full HUD shot before and after.
- For lounges, prototype one distinct route in a destination that currently shares layout logic. Check sightlines, seating heights, stairs, hit areas, conversation distance, far groups and list parity. For the dance floor, test whether a new visitor can find the activity without a rectangular overlay.
- Keep the V29.1 baseline in view. Lazy lounge JS measured 220.6 KiB gzip against 260 KiB and textures 665.4 KiB against 768 KiB. Frat House room geometry increased from 23,298 to 91,102 triangles and Dune Palace from 36,228 to 130,922. Recheck the cost before adding more detail.

**Acceptance** — improved recognition at ordinary zoom without hiding names, attacks or feet. Document a side-by-side, cost delta, mobile fallback and any deliberate trade-off. Co-op for friends is described in [team runs](../TEAM_RUNS.md). Keep co-op with strangers as a separate later project: it needs a server that runs the game.

## Repeatable checks

From a configured local checkout, select the suites relevant to the change. Follow [local setup](ENGINEERING.md) and [browser requirements](../../tests/browser/README.md). These commands target the development environment except for the explicitly labelled hosted check.

```sh
python3 -B scripts/verify.py --plan tooling
python3 -B scripts/verify.py tooling
python3 -B scripts/verify.py frontend contracts
python3 -B scripts/verify.py backend multiplayer migrations
node scripts/last-local/sweep.mjs --all
node scripts/last-local/benchmark.mjs
pnpm exec playwright test tests/browser/last-local.spec.ts --project=desktop --project=phone --workers=1
```

| Change | Browser coverage to add |
| --- | --- |
| Home, invites and solo | [Game entry](../../tests/browser/game-entry.spec.ts), [room setup](../../tests/browser/room-setup-invites.spec.ts), [bots](../../tests/browser/solo-bots.spec.ts) |
| Public world | [Lounge](../../tests/browser/lounge.spec.ts), [destinations](../../tests/browser/destinations.spec.ts), [performance](../../tests/browser/lounge-performance.spec.ts) |
| Private parties | [Access](../../tests/browser/private-party.spec.ts), [social](../../tests/browser/party-social.spec.ts), [integration](../../tests/browser/party-integration.spec.ts), [tables](../../tests/browser/party-tables.spec.ts), [circles](../../tests/browser/party-circles.spec.ts), [voice](../../tests/browser/party-voice.spec.ts) |

For a release, the hosted HTTP check is `GAMES_TEST_URL=https://games-seven-black.vercel.app node scripts/check_hosted_http.mjs`. Review [deployment guidance](../DEPLOYMENT.md) before running hosted journeys. Avoid mass guest creation on production.

## Evidence template

```md
### Date, task and revision
- Target, commit, browser, device, viewport, input and visibility
- Role, place or map, loadout, seed, initial state and renderer
- Exact steps, expected result and actual result
- Matched evidence with synthetic identities and personal data removed
- Commands, pass counts, failures, measurement method and exclusions
- Changed files, migration or configuration impact, fallback and remaining questions
```
