# Browser verification

## Graphics safety

Run `pnpm test:browser` or the selected-spec verifier. The browser directory's
tsconfig routes Playwright imports through `tests/graphics-test.ts`. Use the
fixture's browser for extra contexts, pages and popups. The runner enforces one
worker, zero retries, and a stop on the first test failure, including non-GPU
failures. Remote connections, reused contexts and a replacement tsconfig are
blocked. On macOS the launcher uses installed Chrome. Elsewhere it uses
Playwright's full Chromium. Playwright owns the new profile and private pipe.
The launcher supplies its own arguments and checks isolation before opening pages.

All ad hoc graphics checks and captures must use `withGraphicsBrowser` from
`scripts/graphics-browser.cjs`. Await the callback, propagate failures and
keep browser operations inside it. If launch fails, stop. Never attach to
another browser or use a personal profile. The guard observes WebGL, canvas and
WebGPU loss in pages and frames, plus page crashes and changes to Chrome's GPU
process. Explicit WebGL release and WebGPU destruction are intentional. After
any unexpected loss record the case and reason, check cleanup and investigate
before another run. Do not retry on another renderer.

For the Last Local and Lounge check generators, pass the generated scene's
file or loopback URL to `node scripts/graphics-browser.cjs`. A Lounge check
needs the public lounge assets on the same local server. Directly opening a
generated check in an ordinary browser leaves the workload blocked.

- `node --test scripts/tests/graphics-browser.test.cjs` exercises simulated losses.
- `python3 -B scripts/verify.py browser --browser-file tests/browser/graphics-guard.spec.ts`
  checks the launch, disposal and secondary contexts without an application server.
- `GAMES_GRAPHICS_FAULT_TEST=1 pnpm exec playwright test tests/browser/graphics-guard.spec.ts --project=desktop --trace=off`
  deliberately reports one failure. Verify the WebGL stop message, nonzero exit,
  one unstarted case and no leftover test browser or profile.

The Last Local spec checks the home link, Solo filter, search, both renderers, controls and return to Games. The 42 home entries are 38 server games and the four in `browser-games.ts`; `home-catalogue.ts` counts them. `first-person-games.spec.ts` opens Cinder Cross and Tanker Yard from the home, fires, pauses, resumes and goes back, with keys on desktop and taps on a phone.

Routine `pnpm test:browser` checks independent sessions and responsive controls.

Gem Market's phone tutorial and two-player walkthrough use the same return
control. It must name a legal gem and show the exact count in the acting
owner’s wallet. The two-player walkthrough forces a return by reserving at
ten gems. It verifies one less gold, ten gems total and one saved move.
This covers the control even when the tutorial can buy before reaching the
limit. The tutorial also uses the table’s **Pass turn** control when the
only available action is a pass.

For House Party 13 the release run starts with the party tables, three-friend
journey, Tarot archive, reading availability and growing progress tests on
desktop and phone. It then runs the remaining tests on both profiles using
the inverse filter. Both stages use the same Playwright configuration.

The archive tests check the real reading status after the third card. With
no provider configured, the table must explain why generation is unavailable
and disable the action. With a ready provider, the action must be enabled.
Both paths reject generation requests and verify stored synthetic readings
through real room and history endpoints. The separate table state test
intercepts status requests before drawing cards to exercise each state
consistently. The progress tests cover both motion preferences and check
that scrolling away stops automatic following.

`chance-sessions.spec.ts` covers Slots and Roulette on a 320px touch screen.
It compares local wager edits with saved versions, settles five spins, checks
every payout, and reopens the original private result after a rematch and room
closure. An independent guest completes two tutorial spins and verifies archive
access boundaries. Hosted execution requires `GAMES_CHANCE_LIVE=1`.


The four `crowded-*.spec.ts` suites cover the 27 original experiences at 320/390/768/1440px
using natural legal midgame projections and separately labelled controlled Deal
density probes. They measure card contents inside player areas, multirow overlap,
expanded collections, final-item reachability, exact action callbacks and relevant
pending/paused gates. Rummy's grouped-hand check samples overflow stability across
animation frames. A source/fixture render is distinct from saved-room acceptance;
per-game counts and limitations are retained in the crowded-actions evidence.
`crowded-actions-saved.spec.ts` separately exercises six affected games through
real rooms: both Deal editions, Blackjack, Sea Salt & Paper, Word Agents and
Boop. Four independent guests reuse one room per device, with exact versioned
UI commits, public-state comparison and reload; two guests leave before Boop.
The test also runs against an explicit hosted origin, closes its own room and
keeps private traces/screenshots off. Natural deals do not guarantee a crowded
production hand; extreme density remains separately labelled fixture evidence.

`board-accessibility.spec.ts` checks the actual accessibility tree of legal
Four/Mancala projections, including every static position, owner labels, keyboard
activation and read-only overview focus. `board-accessibility-saved.spec.ts`
checks real saved-room moves and refresh on desktop/phone; it also runs against
an explicitly selected hosted origin, closes only its own rooms and preserves
history. No native screen-reader study is implied by these browser checks.

The Azul accessibility pair uses the same distinction: legal-projection tests
check draft, lines, wall and floor in the actual accessibility tree;
`azul-accessibility-saved.spec.ts` checks keyboard moves and saved public state
with independent guests. The saved-room test also supports an explicit hosted
origin, closes its own rooms and records no private traces or screenshots.

`trio-accessibility.spec.ts` checks public target names, exact legal actions and
disabled states in three- and six-seat projections. Its saved-room counterpart
checks keyboard requests, public reveal ownership, refresh and all-seat agreement.
`party-recovery.spec.ts` shares a host identity across two tabs and verifies all
three party modes: same-round draft preservation, remote commit locking, clean
next prompts and saved refresh. Both saved-room specs support an explicit hosted
origin, close only their own rooms and disable private traces/screenshots.

`deal-workspace.spec.ts` also checks the local-only `/design/deal` review harness.
Its twelve synthetic scenarios and paired outcomes come from real Deal engine
actions and authorized projections, with conservation/privacy assertions in
`scripts/export_deal_scenarios.py`. Only public views and visible test identifiers
are exported. `--check` participates in the contracts gate. The review page
cannot create rooms, mutate databases or appear in a production build.

The focused phone/desktop checks cover exact existing/new pile destinations,
same-color rearrangement, target resets, banking cancellation, forced swap
give/take labels, counter chains, exact/overpaid/insolvent payments, hidden hands,
named properties, rent, house-deck disclosure and paused controls. Submitted
callbacks are compared with engine-produced actions and known next projections.
This verifies the mounted decision UI; independent real-room HTTP/full-match
tests remain required for persistence, multiplayer and authorization proof.

Run with `pnpm exec playwright test tests/browser/deal-workspace.spec.ts tests/browser/stable-deal.spec.ts
--output=output/playwright/deal-workspace-results`; screenshots are retained in
`output/playwright/deal-workspace/` for visual review. Regenerate fixtures with
`backend/.venv/bin/python scripts/export_deal_scenarios.py` after producer changes.
Long acceptance and cloud checks are explicit opt-ins so normal verification does
not silently consume guest-signup quotas or AI calls. No test persists auth state.

`stable-deal.spec.ts` measures the public table, bank, action bar and hand before
and after selections, target changes, existing/new set choices, banking, payment
toggles, table peeking and public inspection. It checks focus restoration,
unbroken property words, full collection visibility in portalled inspection,
and public Take/Give previews at phone and desktop sizes. The doubled-rent fixture
plays a house, hotel and Double the Rent through the engine, then compares the
18M preview with the committed bill. Captures are in `output/playwright/stable-deal/`.

## Complete matches

```sh
GAMES_FULL_MATCHES=1 GAMES_TEST_AI=1 pnpm exec playwright test tests/browser/fullmatches.spec.ts --project desktop --project phone --output output/playwright/fullmatches
```

The catalogue supplies each game's minimum and maximum seats; an equal limit is
tested once. Ten independent browser contexts are reused, with authorized private
API projections supplying decisions. Matches finish through legal actions rather
than state injection. The browser checks rendered scores, refreshed results,
portrait width, clicked rematch, and the change-game sheet while preserving the
group. Rematches are started, then explicitly ended to move to the next game.
Rummy's browser scenario ends through legal drops; valid declarations and
sequence/scoring rules receive independent controlled-deal engine tests.

`GAMES_FULL_MATCH_GAME=deal,deal-no-mercy` restricts a debugging rerun. Omit the
filter for catalogue-wide acceptance. `GAMES_FULL_MATCH_SEATS=5` can further
restrict a focused retry to one supported seat limit. `GAMES_TEST_AI=1` enables one real Tarot
generation per browser project; without it, Tarot generation is explicitly
omitted. The saved real reading is rendered and reread after refresh. Failure
traces/screenshots are disabled because projections contain private cards.
Metadata-only per-case progress is written to ignored `.vercel/fullmatches-*.json`.

For cloud acceptance, set `GAMES_TEST_URL=https://games-seven-black.vercel.app`.
Do not run multiple cloud suites blindly: anonymous signups and application
actions are rate-limited. The driver paces moves within the production limit;
it does not bypass or weaken authorization, presence or rate limits.
Supabase's default anonymous-signup limiter uses a token bucket with capacity
thirty and a continuous refill of thirty per hour per IP, rather than a hard
rolling-hour reset. Consult the actual project configuration and the
[current Auth limits](https://supabase.com/docs/guides/auth/rate-limits) before
restarting cloud suites; a 429 remains a failure, never a cue to weaken limits.
The driver retries one allowlisted transient transport failure for a snapshot
GET or idempotent presence heartbeat. It records recovery counts and safe reason
codes, never original errors/headers. HTTP errors and other mutations are never
retried, so application/rule failures remain visible.

## Fifty-room hosted load

```sh
GAMES_TEST_URL=https://games-seven-black.vercel.app GAMES_LOAD_ROOMS=50 node scripts/check_hosted_load.mjs
```

This separate tool creates five real anonymous identities, each owning ten rooms
and observing ten others, staying within existing create/join/start limits.
It prepares fifty blackjack rooms, subscribes to fifty private Broadcast channels,
then commits fifty simultaneous bets. Metrics separate submission-to-commit,
Broadcast arrival, and authorized observer snapshot completion. Optional
`GAMES_LOAD_MODE=poll` measures explicit 250ms polling separately; it must not be
reported as Broadcast latency. Tokens, invite codes and card data remain in memory.

The tool preserves database history and closes only its own rooms through abandon
and leave endpoints, reporting cleanup counts. It disconnects its own Realtime
clients and writes only aggregate latency/status metadata to ignored `.vercel`.
It reads the exact personal Games publishable configuration from `.env.cloud.local`
and refuses other deployment origins. It never uses a database/service-role key.

## Audit-fix verification additions

The backend group includes game-specific explanation/privacy tests; multiplayer
includes natural2/6seat Rummy declaration HTTP persistence. `shared-audit-fixes`
covers all four Uno choices, all78Tarot mappings/five corrected frames and one
bounded8room/192request local workload. New casino and modern-board browser specs
cover authoritative explanation/inspection/confirmation, saved Blackjack refresh
and narrow board overview. Tarot retry tests preserve nonempty/edited/cleared
questions and historical-time labeling. `transportTelemetry` now counts HTTP
failures separately and aggregates only normalized endpoint/status/duration.
`eval_astrology.py --system western|vedic|both` and `--ordinary` support a bounded
nonpersonal reading matrix; use a new ignored output path, never overwrite evidence.

Tarot's local-only astrology suite also covers ordinary/chart generation across
reloads, disabled duplicate submission, saved-question/chart retry and recovery
when a synthetic response is lost after saving. These cases intercept provider
endpoints and make no AI calls. `scripts/eval_tarot_matrix.py` separately prepares
eight fixed nonpersonal ordinary/Western/Vedic/Both requests; it is dry-run by
default, requires explicit `--execute --run-id`, caps provider attempts and saves
raw readings only in private ignored files. Its direct provider results do not
establish room persistence or authorization.

The astrology harness records a created room before navigation assertions and
retires it in an `afterEach` hook with a fresh 45-second cleanup budget. Both this
suite and the live-reading suite set each owned context's request timeout to five
seconds during teardown; page action timeouts alone do not bound API cleanup.
Generation and action timeouts remain unchanged. Screenshot
preparation scrolls each required image into view and bounds its load/decode checks
before restoring the original scroll position; offscreen lazy images otherwise
leave WebKit waiting indefinitely. WebKit's iPhone profile is Safari-engine
emulation, not a physical iOS device; it does not establish native picker,
assistive-technology or hardware-haptic behavior.
The revealed-card navigation check uses WebKit's Option-Tab all-controls chord,
since its default Tab policy skips ordinary buttons; the expected next control
and all focus, saved-pick and reduced-motion assertions remain the same.

`tarot-reading-live.spec.ts` is separately gated by both `GAMES_TEST_URL` and
`GAMES_TEST_AI=1`. Its one desktop case uses two independent readers for ordinary
and Both readings, then checks real images, responsive layouts, exact saved
refresh, new-spread separation and private archives after room closure. It makes
two generation submissions (at most six provider attempts across approved
fallbacks), never mocks production responses and uses a fresh teardown budget.
`GAMES_TEST_TAROT_MODE=ordinary` or `both` reruns only that mode with an
independent outsider, preserving earlier accepted evidence and avoiding another
generation for the unselected mode. The Both fixture uses the verified London, UK city result for a
public benchmark date/time; it does not claim observatory coordinates. Private
room/match receipts are written before generation, and cleanup is recorded even
after a failure. Missing birthplace options retain bounded diagnostics.
The exact generated reading and hash are retained before later UI assertions.
Viewport checks save initial and settled geometry and allow up to five seconds
for chart resizing; persistent overflow still fails with a screenshot. An exact
saved-payload replay showed the Western wheel retaining its old width briefly
after390→320, then fitting within300ms, without a runtime CSS change.
Set `GAMES_TEST_TAROT_PROVIDERS` to the exact comma-separated display names of
the deployed providers to verify their disclosure alongside the real reading.
The retained receipt records that disclosure; it does not itself prove which
provider completed a request. Release-scoped server logs establish that separately.

`deal-retry.spec.ts` interrupts one card submission before it reaches the server, reloads the selected move and commits it once in each Deal edition. Use `GAMES_MARKET_DEAL_LIVE=1` with an explicit `GAMES_TEST_URL` for hosted sessions. `deal-payment-panel.spec.ts` covers linked-building payments in public engine replays. The Gem Market case in `expansion.spec.ts` plays a reservation and mandatory token return across two private seats.

Rooms open under their game's named URL (`/games/<game>/rooms/<id>`). A spec
that changes a room's game through the API and then reloads the old link must
wait for the named URL before using the table: the redirect remounts the room,
which closes an open dialog and drops an unsent step such as Azul's queued
placement. `stable-game-tables.spec.ts` also checks that the row reserved for
the blackjack hand arrows arrives in the same frame as the arrows under reduced
motion, by measuring the rail when `data-overflow` changes.

`room-setup-invites.spec.ts` covers room setup and invitations on both device
projects. Two tests use real rooms with independent guests: a mixed table with a
renamed Easy bot, bot level and name changes in the lobby, the invite panel's
grouped code, short link and copy confirmations, a wrong code, joining through
`/r/<code>` and a member landing on the table; then claiming a username, being
found by search, and cancelling, declining and accepting an invitation from the
home page. Each closes its own room and removes its test username from an
`afterEach`. Three local-only tests render a lobby from mocked responses for
states a real run cannot reach on demand: the share sheet payload, the copies
without one, search that is empty, failing or rate-limited, and a non-host's
read-only view. Room codes read from `.room-code` are grouped ("482 913"); the
join field accepts them as they are.

`rooms.ts` has the room steps: `ownRooms()` at the top of a spec closes each test's
room and contexts afterwards, `closeRoom(id, actors)` closes one room, and `joinRoom`
and `seatFriend` bring a friend in by code. `midgame.ts` opens a saved table on the
local review page, `question-table.ts` checks the question tables, and `party.ts`
signs in test players, opens a party and serves the offline previews.

`secret-santa.spec.ts` covers Secret Santa on both device projects. Mocked
tests render states a real run cannot reach on demand: the private link page
(name hidden until tapped, one request with the token only in its path, the
outdated, rate-limited and unreachable messages, 320px) and the organiser page
(a blocked draw, a pasted list sent one name at a time, the share sheet
payload, copy with and without a clipboard, pass the phone, a reload
mid-reveal, 320px and 44px targets). One real test runs the whole flow: six
names including a pasted list, the event details, an individual exclusion, a
group, the draw, a second guest opening two links and checking each recipient
against the rules, Opened on the organiser's page with no giver and recipient
pairing anywhere, pass the phone, redraw (the old link stops working) and
finish. It closes its room from `afterEach`. The catalogue-wide specs know the
organiser family: `Organise a draw` on the game page, `.santa-table` in place
of the turn banner, a tutorial driver in `tutorial-depth.spec.ts`, and a
shortest-event policy in `fullmatch-player.ts`.

`helpers.ts` has `openCreateRoom(page)`: the home page's Create room is in the
header's More menu, so it opens `More`, chooses the `Create room` menu item and
returns the setup dialog. `openGameSetup(page, game)` uses it and then picks
the game. Use one of the two from the home page; the dialog's own submit button
is also named "Create room" and is clicked directly, as before. `Join a room`
is a header button with that name on every screen size.

`home-progress-rewards.spec.ts` covers the home page, progress and rewards on
both device projects. Mocked tests cover a new visitor (one h1 "Choose a game",
no action block and no Play solo, one library with every game once and nothing
repeated, Pop Tarot as the one featured card at the head of the default view
and an ordinary tile under any chip or search, compact tiles, columns, the
page-height limit, a first screen that is almost all games, no server request
while browsing), the header (one row from 1440px to 320px, Join a room opening
the join dialog directly, the More menu's items, keyboard behaviour, closing
and focus return, Create room and Your games from it), the one row of
occasions at 320px and the For teams filters, search by name and by kind of
game, a returning player (the header chip, one slim invitation ticket above
the heading, one Continue line for the game in progress, "and 1 more" opening
Your games), the chip with and without a streak, and `/rewards`
from Redeem to Use to In use with a refused redeem and reduced motion. One real
test plays Four in a Row against a bot and a Slots session, checks XP and the
first badge on `/rewards`, the server's 409 for a locked reward, then redeems
and wears the Gold frame, and a second guest sees it on the host's lobby seat
and sees it go when it is taken off. It closes its three rooms from
`afterEach`.

`would-you-rather.spec.ts` and `two-truths.spec.ts` cover the icebreakers on
both projects. Would you rather: three friends in three browser contexts make
the two-step pick (side, guess, Lock in; one Pass), every room response and the
big screen hold only the viewer's own decision until the last one, the friend's
page shows ✓ "Decided" and nothing else, then the named split and the round
host's Next prompt; one person plays all six rounds against two bots. Two truths
and a lie: three friends write at once; the form shows "Write at least 3
characters", the link rule, the length rule and "Each statement needs to be
different" at the field with no move sent, and "Choose which statement is the
lie" on Lock in; no other player's statements are in any DOM, room JSON or the
screen before their round, and the lie before the reveal; the spotlight sees
"Your round" and no vote buttons; a vote, Reveal now with one seat unvoted, the
reveal in words, Next player; one person writes, votes and finishes against two
bots. Set `ICEBREAKER_SHOTS=<dir>` to keep the craft-check screenshots (320/390
on phone, 1440 on desktop). Catalogue-wide additions: drivers in
`icebreakers-tutorial-player.ts`, terminating policies in `fullmatch-player.ts`
(three valid statements for Two truths), `hosted.spec.ts` secrecy after one
write and one pick, recorded continuations (pick, next prompt, a typed write, a
vote, next) in `midgame-workspaces.spec.ts`, and both big-screen layouts in
`big-screen.spec.ts`.

`twenty-nine.spec.ts` covers 29 on both projects. One person with three bots plays
a short match (first to ±3, ticked in Room options) to the end through the table:
Bid 28 on the stepper (Raise the bid to its limit, the 28 line, the disabled
Raise), a trump tapped then confirmed with only the bidder's "Your trump (hidden)",
a tap on a dimmed card naming its reason without sending a move, one-tap legal
play, an ask for the trump when offered, the deal summary with Deal the next hand,
and the final table. Two friends with two bots play one deal by their own
projections: partners or opponents named in words, the host's trump confirmed on
the page, and at each step neither room response nor page holds the other's hand
or the concealed trump, nor does the big screen (the revealed trump excepted).
`TWENTY_NINE_SHOTS=<dir>` keeps the craft-check screenshots (390 and 320 on phone,
1440 on desktop). Catalogue-wide additions: `twenty-nine-tutorial-player.ts` in
`tutorial-depth.spec.ts`; a terminating policy in `fullmatch-player.ts` (the first
side bids 28 and the other passes, asking for the trump whenever offered, so the
bidders fall to −6 in about six deals); `hosted.spec.ts` passes the auction to a
bidder who sets a trump, then checks every seat's view, page and the big screen;
recorded continuations in `midgame-workspaces.spec.ts` (Bid, Pass, a trump tapped
and confirmed, a one-tap play, Deal the next hand); and 29's carpet on the generic
layout in `big-screen.spec.ts`.

`quiz-night.spec.ts` covers Quiz night on both projects: two friends in two
contexts (setup's length choice and category list, a tick without a pick and
the projection's secrecy before a reveal, the reveal in words, Next question),
a 20-seat room at 320px (19 bots, lobby and table without sideways scroll,
12px text and 44px targets, screenshots at 320, 390 and 1440) and one person
against three bots to the final scores. The quiz is also in
`midgame-workspaces.spec.ts` (an answer and a Next question), `hosted.spec.ts`
(one answered seat, no pick or right option in any projection),
`fullmatch-player.ts` and `tutorial-depth.spec.ts`
(`quiz-night-tutorial-player.ts`).

`housie.spec.ts`, `liars-dice.spec.ts`, `bluff.spec.ts` and
`truth-or-dare.spec.ts` cover the parlour games on both device projects. Each
plays a real two-person room in two browser contexts through a meaningful part
of a match with secrecy checks (the other ticket, the uncalled numbers, the
other player's dice or hand and the face-down pile never appear in the DOM or
the room JSON; Truth or Dare's friendly edition never shows an 18+ prompt or
fate), then one person against bots to the end. Truth or Dare also covers the
18+ gate: the create dialog's required confirmation and the joining player's
one-time "This room uses the 18+ edition. Continue?". Every test closes its
rooms, also from `afterEach`. The catalogue-wide specs know them too: a mobile
tutorial driver per game (`<game>-tutorial-player.ts`, wired in
`tutorial-depth.spec.ts`), short terminating policies in `fullmatch-player.ts`,
34 multiplayer games in `solo-bots.spec.ts`, per-seat secrecy in `hosted.spec.ts`,
recorded continuations (a claim, Call liar, Call bluff and three fates) and Bluff
card selection in `midgame-workspaces.spec.ts`, the 18+ confirmation in
`dashboard-live.spec.ts` and the absence of 18+ text on the public page in
`game-entry.spec.ts`.
