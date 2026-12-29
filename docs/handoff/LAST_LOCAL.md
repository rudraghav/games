# Last Local · shooter handover

[Handover index](README.md) · [Release checks and open assignments](VERIFICATION.md)

**Scope** · V29.1, December 2026. [Play the hosted game](https://games-seven-black.vercel.app/games/last-local) · [Module and check commands](../../apps/web/src/games/last-local/README.md) · [Player walkthrough](../../apps/web/src/games/last-local/PLAYBOOK.md) · [Version history](../LAST_LOCAL.md) · [Matched captures and release results](../evidence/lastlocal29-2026-12-28/README.md)

## What the player came for

A player should be able to backpedal through a gap, shoot the front rank in another direction, run over a new weapon and switch to it without stopping. The early iPhone references were *Gun Bros*, *Alive 4-Ever* and *SAS Zombie Assault*. Their useful qualities here are independent movement and aim, an immediately legible overhead view, large crowds, ammunition pressure, impact sounds and splatter. The Town survival map in *Black Ops II Zombies* inspired the risk of leaving a weapon at an upgrade station. The layouts, equipment, enemies and art in Games are original.

Two experiences matter equally. Some people want a destination with a route to learn, temporary powers and a boss. Others want a patch of grass where the only decisions are where to move, what to shoot and what to pick up. **Keep Open Field free of progression.** A crisp high-resolution overhead view is part of that brief. Low resolution and deliberately choppy animation are unnecessary.

## Three ways to enter

1. **Games → All or Solo → Last Local.** Search for zombies or open the route directly. A guest can start without signing in. The [catalogue entry](../../apps/web/src/features/lounge/home-games.ts) and [route client](../../apps/web/src/app/games/last-local/Practice.tsx) open an unranked session. The arrow returns to Games. There is no server match, XP, leaderboard or room to create.
2. **Inside a lounge or private party.** The [arcade host](../../apps/web/src/features/lounge/world/Arcade.tsx) loads the shooter on demand and owns the return path. Try the cabinet, Quick join or the accessible list. A public invitation goes to nearby people. A party invitation stays in a conversation circle. **Try their wave** gives each player a separate seeded Open Field run with First Light and Swarm. A public host can opt into sharing a bounded [radar view](../../apps/web/src/games/last-local/spectator.ts) with nearby spectators. Private circles have no radar.
3. **Open Field → Co-op.** The public game supports a local bot. A separate [LAN server](../../scripts/last-local/duo-server.mjs) exposes host/join only in its own build. See [same-network setup](../LAST_LOCAL.md#play-with-a-friend-on-the-same-wi-fi). It runs a shared simulation at 60 Hz and publishes snapshots at 20 Hz. Players have separate ammunition and share kills, drops and a bounded 40 × 30 arena. Approach a downed partner within 1.8 units for 1.5 seconds to revive them at 45 HP. Both down ends the run. The prototype has no durable results or reconnect. **Internet co-op for friends at one private party** is built on `claude/last-local` and not released ([team runs](../TEAM_RUNS.md)). Co-op with strangers is deferred. A challenge, spectator and teammate each have different permissions and state.

## Choose the renderer, pace and route independently

| Selection | What changes |
| --- | --- |
| Modern 3D | 28 shared districts. Three.js and WebGL 2, angled view, modeled scenery, visible sides, lighting and weapon poses. Classic is the fresh web default. |
| Arcade 2D | The same 28 layouts rendered on Canvas plus six dedicated straight-down arenas. Choose **All maps → Top-down** for those six. Switching from Classic Modern normally selects Swarm. An active Siege selection survives the edition change. |
| Light graphics | Lower-cost Modern path selected manually or after 3D failure. Pause reports the active renderer. Unexpected loss offers a retry that should preserve combat state. |

| Pace | Opening enemies | Round-one total | Maximum enemies alive at once |
| --- | ---: | ---: | --- |
| Classic | 4 | 9 | 65 |
| Swarm | 42 | 72 | 125 |
| Siege | 76 | 144 | 125 on shared maps. Overhead maps gain seven slots per round from round four, reaching 160 in round eight. |

Siege grows by 28 enemies per wave up to 340 total. Reinforcements fill free slots. Compare [wave scheduling](../../apps/web/src/games/last-local/sim-horde.ts), [active limits](../../apps/web/src/games/last-local/pressure.ts) and [Siege formations](../../apps/web/src/games/last-local/siege.ts) before changing crowd size. A larger wave, more simultaneous actors and faster arrivals have very different effects on performance and difficulty.

### Structured survival on 33 destinations

Start with Indian Wedding, Classic, First Light and World Tour off. You have 100 health, a primary and the Keepsake sidearm. Cross the lit dance floor for a temporary movement and fire-rate advantage. Use cover to separate the pack. Charge Dhol blast by killing enemies and use it to escape a ring. Pause to inspect the map, contracts and danger timing.

- Each map has a timed event, three contracts, a local power, a signature elite and a boss. A contract pays 20 scrap once per visit. Saved stars are souvenirs. Shooting the sealed supply gives an extra drop each round, prioritizing missing health, then primary ammunition, then scrap. Powers hold one charge and cost 8 kills in Classic or 22 in Swarm and Siege.
- Budget 50 scrap for a shortcut, 100 for the map perk and ammo, 30 for a refill when offered, or 200 for the forge. The forge holds the selected primary for six seconds. Return for its named upgrade. Preserve this vulnerable interval when tuning pickup convenience.
- Starting in round two, flank Guards, sidestep Mortar marks or interrupt Callers before they accelerate the pack. Single-map champions replace an elite in rounds 3, 8, 13 and so on. Every fifth round brings a boss. Siege adds a second boss on structured maps. Look for the brief gold counter window after a volley or crash.
- Take a run upgrade after the second and fourth round of each five-round set while choices remain. Every fifth clear allows extraction. Staying continues on the same map. A fresh run resets scrap, upgrades and perks.
- **World Tour** connects three destinations over 15 rounds. Travel after rounds 5 and 10 or extract early. Keep collected primaries, upgrades, scrap and forge results. A paid order finishes on arrival. Health and the selected gun refill. Stowed slots retain their own ammunition. The next map resets its shop perk, gate, pickups and power. [The itinerary](../../apps/web/src/games/last-local/tour.ts) chooses follow-up maps from the eight additions starting at Night Bazaar, avoiding repeated bosses and locations.

### Endless Open Field

Select Arcade → Open Field. There are no walls, stations, gates, hazards, contracts, bosses, upgrade choices, extraction or tour. The only drops are standard guns and ammunition. Each cleared wave gives 1.5 seconds to reposition. Solo travel has no outer wall. Grass and soil are visual variation. Approaching enemies spawn beyond the maximum camera radius, with space for escape. A very distant pursuer can re-enter from ahead carrying its existing health and identity. Supply cadence follows distance travelled. A striped brute can lead your movement and commit to a lane from round three. Sidestep or freeze it.

Keep [spawn and supply logic](../../apps/web/src/games/last-local/field.ts), [roaming and view bounds](../../apps/web/src/games/last-local/sim-geometry.ts), [brute tells](../../apps/web/src/games/last-local/field-lunge.ts) and [solo records](../../apps/web/src/games/last-local/field-record.ts) aligned. Regression test a long straight sprint in both orientations. Turning back should reveal a playable horde without a visible spawn ring or a wave stuck behind the player. The bounded teammate mode has different requirements.

## Map index

The order below follows the Arcade selector. The first six are Arcade-only. This index joins [shared and special layouts](../../apps/web/src/games/last-local/maps.ts), [four additional overhead layouts](../../apps/web/src/games/last-local/classic-maps.ts), [powers](../../apps/web/src/games/last-local/special.ts), [elites](../../apps/web/src/games/last-local/elites.ts) and [bosses](../../apps/web/src/games/last-local/bosses.ts). See [arena tactics and gate positions](../../apps/web/src/games/last-local/MAPS.md) for the routes.

| Map and ID | Timed event | Player power | Elite / boss |
| --- | --- | --- | --- |
| Signal Yard · `yard` | Rail surge | Trip coil | Guard / Breaker |
| Open Field · `field` | None | None | None |
| Ward Nine · `ward` | Triage lights | Defibrillator | Caller / Mirage |
| Fort Kestrel · `base` | Mortar strike | Breach round | Mortar / Breaker |
| Red Harvest · `farm` | Stubble fire | Reaper | Guard / Undertow |
| Black Hollow · `hollow` | Grave fog | Last rites | Caller / Bellkeeper |
| Indian Wedding · `wedding` | Dhol beats | Dhol blast | Caller / Headliner |
| Dubai Mall · `dubai` | Aquarium leak | Tank breach | Guard / Mirage |
| Bali Island · `bali` | Tidal pools | Spring tide | Mortar / Undertow |
| Full Moon Party · `moon` | Bass drop | Bass drop | Caller / Headliner |
| Anime Street · `tokyo` | Speed lines | Panel cut | Guard / Mirage |
| Eiffel Tower · `paris` | Light show | Arc lights | Mortar / Bellkeeper |
| Colosseum · `rome` | Falling stone | Arena quake | Guard / Breaker |
| Big Ben · `london` | Thames fog | Rewind | Mortar / Bellkeeper |
| Grand Canal · `venice` | High water | Canal surge | Guard / Undertow |
| Monsoon Market · `depot` | Live rails | Express | Guard / Breaker |
| K-pop Encore · `seoul` | Chorus | Double chorus | Caller / Headliner |
| Ocean Drive · `miami` | Heat wave | Afterburn | Mortar / Undertow |
| Pyramid Bazaar · `cairo` | Sandstorm | Sand veil | Mortar / Breaker |
| Carnival Parade · `rio` | Drum line | Confetti cannon | Caller / Headliner |
| Times Square · `manhattan` | Steam vents | Gridlock | Guard / Mirage |
| Caldera Steps · `santorini` | Aegean winds | Meltemi | Mortar / Undertow |
| Peacock Palace · `jaipur` | Fountain mist | Peacock fan | Caller / Bellkeeper |
| Northern Lights · `reykjavik` | Flash freeze | Polar night | Mortar / Mirage |
| Opera House · `sydney` | Harbour wake | Sound check | Caller / Bellkeeper |
| Day of the Dead · `mexico` | Candle trail | Candle vigil | Caller / Breaker |
| Night Bazaar · `charminar` | Bazaar fireworks | Four minarets | Mortar / Bellkeeper |
| Floating Market · `bangkok` | Longtail wake | Riptide | Guard / Undertow |
| Neon Strip · `vegas` | Red or black | Jackpot | Caller / Mirage |
| Ice Station · `antarctica` | Whiteout | Icebreaker | Mortar / Breaker |
| Film City · `filmcity` | Stunt double | Retake | Guard / Headliner |
| Sky Gardens · `singapore` | Mist cycle | Root network | Caller / Mirage |
| Techno Bunker · `berlin` | Overload | Feedback | Caller / Headliner |
| Lantern Trail · `kyoto` | Foxfire | Lantern relay | Guard / Bellkeeper |

**Layout examples.** Signal Yard’s side boards stop movement while bullets pass through. Stand at a clear door for 1.2 seconds to repair it. Buying the north gate creates another entrance for the horde. Ward Nine rewards moving between alternating triage lights. In Dubai Mall the charged aisles also hurt enemies. Lead them into one, then flank the shielded Guard. In a future art pass, preserve the gate, portal and cover geometry that makes those routes work.

## Controls and inventory

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD | Left stick |
| Aim | Mouse or arrows, including diagonals | Small right-stick drag |
| Manual fire | Hold primary mouse button or Space | Push the right stick farther and hold |
| Automatic fire | Toggle G. Can fire standing still. | Enable under Controls & pickups. Hold the left stick. Right stick takes over. Lift both to stop. |
| Dodge | Shift or secondary mouse button | Dodge or quickly lift and retouch the movement stick |
| Cycle solo primaries | Z / X or wheel | Next or pause → Guns |
| Draw or put away Keepsake | Q | Spare gun |
| Reload or time a quick reload | R | Ammunition counter |
| Gate, station or manual pickup | E when offered | Action prompt |
| Charged power | F | Power button |
| Pause | Esc or P | Pause icon |

Manual fire is the default. Aim assist, automatic fire, haptics, motion and blood are separate settings. Floating sticks start under the thumbs. Low and High are fixed. Check all three sizes in portrait and landscape. [Input](../../apps/web/src/games/last-local/input.ts) tracks pointers independently. [Automatic targeting](../../apps/web/src/games/last-local/touch-controls.ts) checks visibility, range and cover and uses ordinary ammunition. Avoid changes that turn right-stick aim into an unconditional trigger.

Solo gun and ammo pickup start enabled and can be disabled separately. A new primary goes into the pack without interrupting the gun being fired. [Inventory](../../apps/web/src/games/last-local/inventory.ts) owns one slot per weapon ID. Ammo replenishes the selected primary first even with the pistol drawn. Cycling skips completely dry slots. Changing gun cancels a reload. In teammate runs use explicit trades. The blue pickup ring helps distinguish weapons. A forged drop has gold marks. In Open Field low ammo with no reserve brings up a guide to the nearest refill.

### Armory and combinations

[The roster](../../apps/web/src/games/last-local/weapons.ts) contains **80 selectable primaries**, five per family, each with one named forged form. The families are Rifle, SMG, Shotgun, Marksman, LMG, Revolver, Launcher, Arc, Frost, Flame, Rail, Scatter, Pistol, Laser, Ray and Oddity. The separate **Keepsake** pistol has a 12-round magazine and unlimited refills. No progression unlocks are required. See [weapon differences](../../apps/web/src/games/last-local/WEAPONS.md).

On a phone select a family, open details, step through neighbouring weapons and return to the same rack position. Wider layouts keep the list next to the comparison. **Standard** compares against the starter. **Forged** compares against that gun’s base version. Equip always starts standard. [Test fire](../../apps/web/src/games/last-local/armory-range.ts) has its own simulation. Confirm it stops on resize, visibility loss and close.

- Press reload again in the green window to finish early. A miss spends the attempt. A quick reload of a forged weapon primes [one family-specific volley](../../apps/web/src/games/last-local/forge-volley.ts) for the cost of one round.
- In solo play, chill an enemy with Glacier, then switch to a non-freezing heavy shot for [ice shatter](../../apps/web/src/games/last-local/ice.ts). Check that walls stop secondary hits.
- Pull a group with Little Planet, then hit marked enemies with Firecracker within 1.8 seconds for [24 additional damage](../../apps/web/src/games/last-local/blast.ts). Use Try combo to verify the timing.

## Engineering and art boundaries

| Change | Start here | Preserve |
| --- | --- | --- |
| Entry and settings | [mount.ts](../../apps/web/src/games/last-local/mount.ts), [game CSS](../../packages/ui/src/styles/last-local.css) | Lazy loading, host sound preference, pause overlay focus and cleanup. Browser storage keeps preferences, clear marks, contract stars and best field kills per pace. Missing storage must allow play. Challenges override the loadout temporarily. |
| Combat | [run.ts](../../apps/web/src/games/last-local/run.ts), [simulation.ts](../../apps/web/src/games/last-local/simulation.ts), [survival.ts](../../apps/web/src/games/last-local/survival.ts) | Fixed 60 Hz updates independent of drawing. Keep the simulation free of UI and I/O. Input buffering, hit reactions and audio must follow actual simulation events. |
| World and impact feedback | [world.ts](../../apps/web/src/games/last-local/world.ts), [actors.ts](../../apps/web/src/games/last-local/actors.ts), [presentation.ts](../../apps/web/src/games/last-local/presentation.ts), [attack warnings](../../apps/web/src/games/last-local/fx-threat.ts) | Visual smoothing cannot move a hitbox. The two most imminent ordinary attack paths receive priority. Keep boss and brute tells separate and allow players to see pickups under a horde. |
| Materials and illustrations | [Art notes](../../apps/web/src/games/last-local/ART.md), [surface atlas](../../apps/web/src/games/last-local/scenery-surfaces.ts), [Arcade layers](../../apps/web/src/games/last-local/arcade.ts) | The 28 illustrated menu crops follow shared map order. The playable scene has separate meshes, baked shadows and a 256 × 256 material atlas. Keep texture gutters intact. Check Light and overhead paths independently. |
| Audio | [Audio bank](../../apps/web/src/games/last-local/audio.ts), [weapon sounds](../../apps/web/src/games/last-local/sound-weapons.ts), [ambience](../../apps/web/src/games/last-local/sound-scene.ts) | Synthesized cues, bounded voices and scene ambience that follows pause and mute. Listen for distinct weapon mechanisms during crowd noise. |

## What changed and what to check next

The early bright menu studies gave way to darker destination paintings. V21 opened solo field travel and added inventory. V22–24 added shatter, counter windows, the brute and gravity combinations. V25–29 concentrated on readable silhouettes, physically raised props, lighting, recoil, actor poses and visual warnings. See the [V28 graphics comparison](../evidence/lastlocal28-2026-12-28/README.md) and [V29 comparison](../evidence/lastlocal29-2026-12-28/README.md). Current actors use procedural parts. The surface ratio targets up to 2× density within 3.6 million backing pixels. Resolution recovers only after three clean windows of at least 120 frames and 1.92 seconds each. In the V28 to V29.1 synchronous Safari comparison, Tokyo went from 1.90 to 2.23 ms mean at 124 enemies, with 12 minimum draw calls in each case. This excludes frame presentation and the separate HUD. Future authored assets should first prove their value on screen at the actual combat camera distance.

From a prepared Games checkout, run the following checks. Use a fresh output path for the render page.

```sh
pnpm exec vitest run apps/web/src/tests/last-local
node scripts/last-local/sweep.mjs --all
node scripts/last-local/benchmark.mjs
CHECK_DIR="$(mktemp -d)"
node scripts/last-local/render-check.mjs "$CHECK_DIR/scene.html"
```

1. **Rules.** The scripted Siege sweep expects 33 extractions by round five, 1,000 kills, two bosses and a champion on each. A wipe or time limit is valid in Open Field. CPU step time excludes drawing.
2. **Visual correctness.** On the local render page compare `?three&verify&id=tokyo&gun=44&tick=62`, `?three&verify&id=wedding&gun=15&tick=56` and `?verify&id=field`. The probe sets wave 14 before [starting round 15](../../scripts/last-local/render-scene.ts). Thirteen synchronous frames check changing pixels. These captures omit HTML controls.
3. **Real play.** With the app running, follow the [browser spec](../../tests/browser/last-local.spec.ts) on desktop and phone. Check diagonal aim during movement, two simultaneous touches, dash, reload, swapping and a safe return to the catalogue. Force a context loss in play and while paused. Retrying 3D must preserve the round, inventory, health and timer.
4. **Open evidence gaps.** The V29 Safari session reported hidden and did not advance the live clock. Local deterministic controls passed. Measure real foreground input latency, frame intervals, sustained device heat and sound on an actual phone. Verify public radar consent and party circle isolation with two eligible sessions. The owner asked for co-op between friends on 29 December. Check it on the real relay before it is switched on.
