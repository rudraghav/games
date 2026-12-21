# Lounge response and spatial audio

21 December 2026 • Local branch `lounge-motion` based on `1a75c56`

## What is live

The verified production deployment `dpl_3zobXx1cHGBeQLrN4khba1iqtUff`
uses the earlier source with public guest access and opt-in, distance-based
LiveKit voice in invited parties. Its generated-tone relay check passed.
The new movement client and backend remain local. The separate database
check below used two disposable accounts on production. All rendering
measurements used local simulations. No personal microphone or production
load test was involved.

### Production delivery on 21 December

The owner-approved check applied Games revision `a92f6d3b7ce1` and verified
recipient privileges at 16:11 IST. The real relay denied the wrong recipient,
wrong lounge and nonmember. Two authorized guests both received the private
notification in 447 ms on the first write and 297 ms on the second, measured
from the Mac through receipt by both listeners. A blocked and then a removed
guest received no further updates during the respective checks. The control
listener continued receiving updates. Rejoining after removal was denied.
The operator removed the marked Games records and verified cleanup. Logged-out
anonymous identities may remain in Supabase Auth.

These two timings include the database write and relay. They omit the browser's
initial send, the observer's authorized fetch and the next rendered frame.
They cannot establish typical end-to-end latency or microphone performance.
The deployment stayed unchanged. No repeat migration is needed.

## Two views of the Moonlit garden

The browser rendered two copies of the party floor, with four simulated
guests. Each run used six alternating keyboard starts, 350 ms of movement
and 3,450 ms of rest. The client measured when the projected avatar moved
one CSS pixel from the starting point. Times exclude input hardware and
screen scanout. Both players used the same machine. Six samples distinguish
polling delay from immediate updates but cannot establish real-world p95.

| Build and simulated delivery | Local median | Observer median | Frame interval p95 | Intervals over 50 ms |
| --- | ---: | ---: | ---: | ---: |
| Earlier release, in memory | 47 ms | 1,297.5 ms | 10.1 ms | 0 of 2,280 |
| Updated client, in memory | 38.5 ms | 118 ms | 10.5 ms | 0 of 2,280 |
| Updated, 80 ms round trip, run 1 | 37 ms | 277 ms | 10.6 ms | 0 of 2,280 |
| Updated, 80 ms round trip, run 2 | 34.5 ms | 274.5 ms | 10.1 ms | 0 of 2,280 |

The local samples were 48, 47, 44, 41, 48, 47 ms before and 39, 35, 31, 39,
38, 41 ms after. The observer samples in milliseconds were 1438, 1046, 644, 1951, 1548,
1157 for the earlier release and 118, 115, 112, 120, 118, 119 after the
change. At 80 ms they were 271, 288, 276, 273, 280, 278 and 289, 273, 271,
277, 276, 273. Each direction of a simulated request takes 40 ms. A
separate 40 ms signal asks the listener to request a fresh snapshot. This
adds about 160 ms for a sender upload, signal delivery and listener fetch.
It does not model database contention, cold starts, loss or jitter.

Changing just the sender’s schedule gave 1,508.5 ms at the observer. The
large gain came from waking the observer. An earlier wake sent a subpixel
change and one trial took 608 ms. The client now waits for 0.06 world units
or a settled step. Local input remains independent of the network. A guest
already walking, a busy request, an exhausted budget or a missing channel
can defer the next response. The test covers movement onset, not all turns
or the entire duration of a walk. Frame pacing was similar in both builds.

Reproduce from the motion checkout with `node docs/evidence/lounge-motion/compare.cjs --baseline ../house-party-destinations`.
Visit each printed URL in a foreground tab. The `?rtt=80` option uses
the delayed path. Stop the loopback server with Ctrl+C. Compare builds
at the same display settings.

## Interaction and audio

- The garden showed matching local and remote messages for feeding the koi
  and waving. Gather everyone produced a host confirmation. A short local
  cue appears immediately. A rejected cue is cleared. Actual game results
  remain server decisions.
- The voice rehearsal had device permissions disabled. The stereo option
  started off. Checking it alone left Join disabled. A simulated listener
  could mute Mira, walk to Dev and see the hearing list change. Leaving
  cleared both confirmation and the headphone choice.
- `node docs/evidence/lounge-motion/stereo.cjs` routes a generated signal
  through the real playback code with a simulated relay and silent output.
  Open its URL and select Run. Two final probes passed. Left/right RMS pairs
  were 0.697/0.110 and 0.111/0.699, then 0.028/0.175 at quarter gain and
  0/0 after mute. The probe checks disconnection and one playback path.
  An early 420 ms warmup read silence. The final probe warms for 1.2 s,
  checks input and output separately and folds dual-mono sources to mono.
- Nearby playback follows the listener and camera. The Web Audio gain and
  pan time constant is 25 ms when headphones are selected. Speaker playback
  stays on the ordinary media element. Circles stay centered. Muting and
  losing permission cut the output directly. A fresh server roster alone
  can add a speaker. A remote move still has to reach the listener.
- Rehearse on two physical devices using separate linked adult accounts.
  Check distance, crossing left/right with headphones, speaker echo,
  permission denial, release, mute, removal, backgrounding and reconnect.
  Repeat across Wi-Fi and mobile data. Do not record speech or invitations.

## Traffic and remaining limits

`pnpm exec vitest run broadcast-motion.test.tsx party-pacing.test.tsx`
runs the deterministic clocks. Ten continuous public walkers take four
laps of a square with staggered turns, offering positions every 50 ms for a
minute. Counting sender plus nine receivers, the earlier algorithm produced
30,000 modeled events and the revised one 4,200. An early burst allowance
peaked at 200 per second. The revised run averaged 70 with a peak of 100 in
fixed one-second bins. This is an 86% reduction for this motion trace only.
Stops, joins, prop changes, other instances, chat and presence add traffic.
Larger groups can exceed the target because corrections are capped at a
two-second interval. A project-wide quota cannot be inferred from one room.
No concurrency guarantee follows from these numbers.

Private positions still travel through FastAPI and PostgreSQL. Idle,
walking and voice schedules target 30, 50 and 56 starts per minute in
steady state. Queued changes share the same budget. Movement-only hints
apply to at most six visible guests. Seven or more rely on polling for
walking, while arrivals and actions still trigger recipient-specific
notifications. The empty signal discloses no pose, name or capability.
The migration now precedes the new backend on Games production. Measure
input through the first visible change on a second device after rollout.

## Local verification

The final build, lint, type checks, 1,077 frontend tests, 9,485 backend
tests, contracts and tooling passed. The test output included existing
SQLAlchemy warnings about `Result.tuples()`. The lazy lounge chunk measured
207.9 KB gzip against 260 KB and textures 1,001.3 KB against 1,024 KB. The
party page, local proxy and offline migration SQL passed the preview check.

### Completed local run on 21 December

The run from 15:29 to 15:53 IST passed on a disposable PostgreSQL 17 container.
Report `verify-3939daeb78bf40e48d906f64d7edd02b` covered migrations,
policy helpers and multiplayer. Its source fingerprint was complete and stable.
Browser types and the measurement build passed. Playwright ran the seven
selected lounge and party files in 12 minutes. Of 62 entries, 60 passed.
Two entries in `lounge.spec.ts` skip the phone project because they run
explicit phone sizes within the desktop project. Both performance cases ran.

| Local test | First scene p95 | First pixel p95 | Median and p5 FPS | Frame gap p95 | Gaps over 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop keyboard | 18.1 ms | 51.8 ms | 60 / 60 | 16.8 ms | 0 / 1,200 |
| Emulated touch, CPU slowed 4× | 50.8 ms | 82.7 ms | 60 / 60 | 16.7 ms | 0 / 1,200 |

Input timing covers 20 starts per profile on an empty map. Touch joystick
response measured 50.8 ms at p95. A separate 20-second walk with 49 simulated
neighbours measured frame pacing. These figures cannot establish concurrent
player capacity, typical network latency, microphone latency or real phone FPS.

### Remaining browser checks on 21 December

The 16:11–17:24 IST run selected 744 entries in 84 files on `0051d5a`.

| Profile | Passed | Skipped | Failed | Did not run |
| --- | ---: | ---: | ---: | ---: |
| Desktop | 294 | 63 | 3 | 12 |
| Emulated phone | 334 | 22 | 4 | 12 |

The shared preview builder looked for esbuild and assets relative to the
temporary runner. Each of the three setup failures per profile prevented four
more widths from running. The builder now resolves inputs from its own path.
Each rebuilt page matched its checkout-root output byte for byte in the
isolated runner. Chromium still needs to exercise those pages. The remaining
phone failure pointed to a shared declaration for all 38 tutorials. The
original log cannot identify which game failed.

With Docker Desktop running, open `check-party-repairs.command` for a local
rerun. It checks all five widths of circles, dance and tables on both profiles
and all 38 phone tutorials. It requires 15 desktop passes and 53 phone passes
with zero skips. After the browser services stop it verifies the new
`party-rls` group on its own temporary local cluster. The launcher preserves
the full browser run and saves counts, source locations
and recognized game IDs or widths in `.git/codex-workflow/party-repairs.log`.
Keep the checkout unchanged during the test. Running
`remaining_games.py --repair` without `--run` only validates selection and
builds the previews.

### Recheck and release status on 22 December

The focused run on `fc420a6` finished on 21 December at 23:59 IST with
15 desktop and 53 emulated phone passes, including every phone tutorial.
No cases were skipped in this run. The original tutorial failure did not
recur. Its cause remains unknown.

After the browsers closed, the separate local policy runner failed before
PostgreSQL started. The Docker daemon reported an occupied loopback port.
The runner now lets Docker choose the port, verifies a single loopback
binding by container ID and checks the database identity before running
any tests. Only an explicit bind collision can trigger one fresh attempt.
The policy itself had passed earlier during the 16:11 IST check. Its code
and migration are unchanged.

Use `check-party-policy.command` to run only the isolated policy check.
The owner-approved `ship-lounge-motion.command` includes that check and
requires a fresh pass before contacting GitHub or Vercel. Use the release
command alone for the rollout. It requires the private commit pin, prior
Games receipts and existing personal sessions on the release Mac. Running
`ship_motion.py` without arguments is offline.

The release uses a clean checkout. It checks the installed revision and
the existing voice settings, verifies the signed client and license,
fast-forwards the personal Games repository and requests one deployment.
It checks both directions of the domain assignment, Mumbai region, source
metadata, public assets, all five guest visits, hosted gameplay, room
cleanup, owner fingerprints and logs. The release leaves schema and
production settings unchanged. If the deployment request is recorded,
inspect the private Games records before taking further action. The launcher
will block a second deployment. No real microphone is used.

## Run the checks on the Mac

Open Docker Desktop, wait for its engine and double-click `check-lounge-motion.command`.
The command uses the local Desktop socket when present. It downloads the official
PostgreSQL 17 Alpine image if neither supported PostgreSQL 17 tag is cached.
The single-use database has a random password, a loopback port and memory-backed
storage. Before migration the launcher verifies the database, login, unique
cluster marker and server major version. Only the run’s own container is stopped
and removed. The image stays cached. Without Desktop, the command uses Homebrew
PostgreSQL 17. On this Mac initdb failed at shmget with a 56-byte request and
ENOSPC, even with file-backed dynamic memory. Docker avoids the host IPC limit.

The command discovers browser tests, verifies migrations and multiplayer on
separate disposable databases, checks browser types, builds from apps/web and
runs desktop and emulated-phone tests with a single worker. Keep this checkout
unchanged during verification. The build may fetch Google Fonts. No deployment,
account, hosted database or microphone is used. The latest stage, test locations
and measurements are saved in the private Git directory under
`codex-workflow/motion-check.log`. Raw credentials and browser dumps are excluded.
After completion you can quit Docker Desktop if you do not use it elsewhere.

The launcher's offline guards, measurement build, asset checks, type checks,
browser test discovery, compiled Next proxy and offline migration SQL passed.
The full run used Mac Terminal and Docker Desktop.
Every browser service is loopback-only and transient. Simulated phones and a 50-avatar
rendering scene do not prove 50 concurrent network users. Hosted delivery, aggregate traffic and physical microphones are separate checks.

## Separate release checks

- `python3 -B scripts/verify.py party-rls` runs the restricted role test
  independently against a fresh local cluster. It needs no cloud credentials.
- `check-party-realtime.command` is the owner-approved **production database**
  test. It requires the personal Games configuration. After offline operator
  tests and an isolated local role test, it applies only the reviewed
  `a92f6d3b7ce1` revision from `7c93f0b21e46`. The additive revision stays in
  place. It uses an unlisted synthetic room and two fresh anonymous Auth
  sessions, checks topic access and measures delivery from the repository
  through the real relay. It checks block, removal and denied resubscription
  with a positive control, then clears only the marked Games fixtures.
  Signed-out anonymous users can remain in Supabase Auth. The command cannot
  publish a new app version. Run the Python file without its opt-in flag for
  offline tests only. An interrupted fixture leaves a private recovery marker.
  In that case the next invocation performs cleanup only.
- `check-remaining-games.command` is local only. It starts disposable services
  and one worker to cover the other 84 browser files in both profiles.
  Discovery counted 744 more entries. The local config preserves the skips
  for hosted-only tests. Do not edit this checkout while the tests run.
  Inspect the private Git workflow logs for each step. No real microphone
  is involved in either check.
