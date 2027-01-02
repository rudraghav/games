# Last Local

[Cinder Cross and Tanker Yard](FIRST_PERSON_GAMES.md) are separate first-person games with their own pages.

## Every map in the approved look · 30 December 2026

Local only, on branch `claude/last-train`. The owner approved two sample maps on 30 December and asked for the rest, with sharper characters and enemies in 3D. A side-by-side comparison with the version Codex handed over (`9dc43de`) then decided what to keep from each.

| Aspect | Better before | What every map has now |
| --- | --- | --- |
| Overview in 3D | Codex: a calm, square picture | A steady camera 50 degrees above the ground. It never turns |
| Seeing who attacks | Codex: nobody is hidden behind cover | The same: bodies are drawn over cover |
| Sense of place in 3D | The sample: a real street and gates | A street of its own for each of the 28 shared maps |
| Pace in 2D | The sample: no dead pauses | A score run on all 34 maps, alone and with World Tour off |
| Telling enemies apart | Neither | One body colour for each enemy type, clean edges, a thin dark line, and room between bodies in 3D |
| Mess on the ground | Neither | Less blood, fewer bodies, dimmer props and fewer drops |

Share of monsters in the picture at 4, 6 and 8 steps from the player:

| Screen | Codex | Sample | Now |
| --- | --- | --- | --- |
| Desktop | 100 / 100 / 90 % | 100 / 90 / 72 % | 100 / 100 / 89 % |
| Upright phone | 100 / 93 / 57 % | 75 / 43 / 26 % | 100 / 100 / 54 % |
| Sideways phone | 100 / 86 / 70 % | 97 / 82 / 72 % | 100 / 88 / 60 % |

- **2D, alone.** An endless score run with a best score for each map and horde size. The crowd grows every minute. From 0:40 a horde with a name comes every 32 seconds, and every third one is the boss.
- **3D.** Rounds on a real street. Each map sends its own named hordes in its own ways: a column, a pincer, a flood, a tide, fast, heavy or from behind.
- **Unchanged on purpose.** Enemy, player, gun and landmark art. World Tour, lounge challenges, co-op and bot practice keep their rounds in 2D.

How long a scripted player lasts, middle of 18 to 48 runs on six maps (24 runs on eight maps for 2D):

| Horde size | Codex's rounds | 3D now | 2D score run | 2D points |
| --- | --- | --- | --- | --- |
| Classic | 549 s | 478 s | 234 s | 12,470 |
| Swarm | 161 s | 143 s | 127 s | 48,070 |
| Siege | 154 s | 150 s | 137 s | 96,920 |

A 3D body takes more of the screen, so a 3D round brings fewer (70% in Swarm, 80% in Classic and Siege) and each keeps 1.45 body widths from the next. Each kill pays a little more, so the forge opens as early as before. In Siege the next push waits until half of the last one is down. Swarm and Siege drop half the ammo boxes in 3D; 48 runs each showed no change in difficulty.

Drawing 110 monsters on this Mac takes 3.3 ms on a desktop screen and 2.2 ms at phone size. Codex's version took 1.4 and 1.2 ms with fewer pixels. A frame has 16.7 ms.

Scripts are not people. Nobody has played these maps yet, and no physical phone was used.

## Browser interruption follow-up · 29 December 2026

[Checks and remaining hardware work](evidence/lastlocal-safari-2026-12-29/README.md).
Solo, lounge challenges and bot practice should pause on a hidden start.
If a visible run gets no first frame within two seconds, the pause panel
explains how to retry. Returning to a page keeps the player in control of
when to resume. Do not advance combat while hidden. The local build checks
below are separate from the V29.1 production record.

[Shooter handover](handoff/LAST_LOCAL.md) · [Controls, tests and open issues](handoff/VERIFICATION.md) · [Research and art sources](handoff/REFERENCES.md)

## V29 · Combat readability and materials

In Modern 3D, the visor and shoulder trim follow aim. Reload hand placement
follows the weapon. Nearby enemies reach and bite, with less detail at distance.
Wood grain, woven fabric, glass and metal follow model faces across the 28 districts.
Dubai displays faceted gems, Bali has folded palms and bound skiffs, Paris has
iron ribs and wicker seats, and Tokyo serves bowls with noodles and eggs.

The two ordinary attack paths with the shortest predicted time to contact get
the strongest warnings. Boss patterns and field lunges keep dedicated cues.
Labels avoid the player, the reload meter and thumb areas. No changes to
damage, weapons, movement, progression or the endless Open Field.

## V28 · Combat and scene clarity

The Wedding dance floor uses carved flowers, marigold garlands and wood panels.
Tokyo has open counters and drinks and capsule machines. Static lanterns illuminate
the ground after the shadow bake. Compact mobile and desktop views share the same
collision footprints and attack timings. Gun kick follows weapon load. Mechanism
sounds follow bolt travel. A maximum of eight ejected cases share existing batches.
Reduced motion and low detail skip the brass. Heavy uneven stalls can drop detail
early. Recovery requires three clean windows of at least 120 frames and 1.92 seconds each.

## V27 · Lighting and memory

In 3D, muzzle flashes throw a short reflection onto nearby cover and ground. Character
poses shift on planted feet. Shadows follow the district light. Static scenery uses
packed colour and normal attributes. Moving scenery shares the same lighting direction.
Check reflections near an obstacle, behind it and on a clear lane. Preserve the
overhead renderer, Open Field spawn rules, weapon stats and collision footprints.

## V26 · Scene depth

In Modern 3D, inspect the wedding parquet, brass lamps and central medallion during a dance pulse. Compare the spray at the mall, Tokyo's runway lights and the grates in Manhattan. Follow the corner markers to read effect boundaries. The same collision rectangles and pulse timers drive every graphics setting.

- At a forge, look for a working press, a counter and the matching gate. Suppliers, cover and dropped items cast contact shadows. Dropped guns use their weapon models and saved loadout. A displaced badge identifies stacked supplies.
- Repeat with reduced motion, Light graphics and Arcade 2D. Keep labels readable above a crowd, and check that the plain Open Field still has no stage, shop, forge or gates.

[Last Local](https://games-seven-black.vercel.app/games/last-local) offers solo survival on every map and bot co-op on Open Field. Pick a destination and a primary gun, move and aim independently, and survive the waves. On every map except Open Field, risk six seconds with a pistol to forge your gun. Extract after a boss round or stay for another five.

All 80 standard guns are available from the start. Pick **All** or **Solo** in Games, search for **shooter**, or open the arcade cabinet in a Lounge. V14 progression remains a proposal.

## V25 · Local playtest

- Try Indian Wedding in Modern 3D and Open Field in Arcade 2D. Watch for the operator’s visor, fins on runners, horns on chargers and the spitter’s glowing sacs. The gait changes with the enemy’s role and attack.
- Compare a shotgun with a laser or frost gun. The last damaging shot determines the finish, including a delayed hit after switching weapons. Falls stop at solid cover. Reduced motion suppresses extra fragments.
- Look for reflected light on the dance floor before and during the event. The same district colours reach Modern and Light graphics. In Modern the strongest nearby event also tints the operator’s lamp. Muzzle flashes still follow the weapon.
- Rotate to landscape, finish a run and try again without scrolling. With a message on screen, the map should keep the Forge and Shop labels clear of it. The hazard outline stays visible when there is no room for a label.
- The new party admission migration is separate. The shooter itself keeps its earlier save format, controls, weapon damage and solo rules.

## V24 · Local playtest

- In **Armory → Launchers → Little Planet**, tap **Try combo**. The purple orbit marks a pulled target. Switch to **Firecracker** and blast the group within 1.8 seconds. The gold centre tells you the current gun can finish the combo. Each marked enemy in the blast takes 24 extra damage once. Walls block both effects. With **Forged** on, two separate shots from **Supernova** can trigger the same bonus. The drill performs the switch for you.
- In solo **Open Field**, start with Little Planet or Firecracker. The first supply group offers a compatible weapon. Collect it and use **Z / X**, the wheel or **Next** to switch. Supplies near a dropped gun move below its silhouette. Pickup positions stay the same.
- Pause to see **3D · WebGL 2**, **Light graphics** or **Arcade 2D**. An unexpected loss pauses action. Choose **Retry 3D** to rebuild the graphics and **Resume** when ready. The run stays intact if the browser still needs Light graphics.
- The Lounge no longer changes the shooter's colour settings. List visits skip GPU allocation and leaving the map releases its own WebGL surface.

## V23 · [Production release](evidence/lastlocal23-2026-12-28/README.md)

- On **Indian Wedding**, watch the boss at the end of a round-five attack sequence. A shrinking gold ring offers one direct hit worth **45 extra damage**. On **Rome**, step behind cover as the boss rushes. A wall collision opens a longer window for **75 extra damage**. Burn, chain and area damage leave that opportunity intact.
- In solo **Open Field**, start moving before round three. An amber-striped brute can aim ahead of you, mark a lane for 0.6 seconds and commit to it. Step sideways or freeze it. There is room for only one such charge at a time. Tire tracks, moving shadows and crushed grass are cosmetic. There are no walls, gates, bosses or upgrades.
- In **Armory → Launchers**, compare **Firecracker** and **Little Planet** using **Test fire**. The gold blast reaches 2.25 units. The purple well pulls from up to 3.4 units. Both respect walls. Select a map with a forge to test **Supernova** with both effects. Close hits share a visual without reducing their damage.
- Modern attempts a lower-cost WebGL surface if antialiasing fails. **Light graphics · 3D unavailable** means the browser has switched to Canvas. A deliberate Light graphics selection gets its own pause label. The preference stays unchanged.
- Test with the three last-local-v23 suites, the venue tests and the all-map sweep. Online co-op, shared arena boundaries and save data are unchanged.

## V22 · Live on Games

- Start in **Armory → Frost guns → Glacier → Try combo**. In solo play, chill a target, then land a non-frost Shotgun, Revolver, Marksman or Rail shot before it thaws. See [weapon details](../apps/web/src/games/last-local/WEAPONS.md).
- A deflection, plate crack, armour breach and flesh hit have distinct cues. The operator braces without redirecting aim. Look for a shield, loudhailer or mortar tubes on the 3D elites.
- Ground flashes expire after 110 ms and skip reduced-motion mode. Open Field keeps its existing endless rules. No account, save schema or network changes.

## V21 · Local playtest

- **Laptop.** Strafe with WASD. Aim with the mouse or combine arrow keys for eight directions. Hold left click or Space for manual fire. Press G to toggle automatic fire. Manual aim takes priority.
- **Inventory.** In solo runs, walk over new guns to carry them. Use Z/X or the wheel to cycle loaded weapons, Q for the pistol and Pause → Guns for direct selection. Each primary remembers its magazine, reserve and forge state. Auto guns and ammo can be turned off separately under Controls & pickups. E handles explicit actions, including any pickup you switch to manual.
- **Open Field.** The camera and the radar travel with you. Packs close in from beyond the screen in all eight sectors. Enemies left far behind rejoin the attack off-screen with their remaining health. Ammo and different weapon families travel with the moving play area. No stage unlocks or barriers. Existing team sessions keep their shared bounds and floor trades.
- **Modern 3D.** Destination palettes, headgear, proportions and movement distinguish enemies within each role. Five lighting treatments and contact shading help place them against the ground. The batch count stays independent of the number of outfits.

### Design notes

[Game Maker’s Toolkit](https://www.youtube.com/watch?v=216_5nu4aVQ) links feedback to the action the player took. Use the actual magazine count, visible reserve and the switch preview when testing fire and pickup timing. [Out of Sight, Not Out of Bounds](https://last-minute-push.itch.io/survival-unleashed/devlog/1723683/out-of-sight-not-out-of-bounds) describes the corner-spawn problem. Test the diagonal of the widest allowed view as well as portrait. [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html) informs the crowd renderer. Vary silhouette and colour in shared batches. Check both a lone enemy and a full wave.

## V20 combat

- **Aim.** Brackets mark the first body along the centre line. Spread, movement and cover still matter. A shotgun gets a wider sight, laser pulses end at cover and a touch hit stays at the point of impact when the player turns.
- **Damage.** The orange-red arc points back at the incoming strike. Stereo playback favours that side. Damage without a source, such as standing in a hazard, stays centred. Reduced motion suppresses the edge flash.
- **Timing.** Small marks below the operator indicate the final fifth of a magazine. On long belts each mark can represent several rounds. Read the exact count at the top. An underline on a streak shows time left to continue it.
- **Touch.** Pull the right stick past the trigger to fire. A small adjustment can now keep the burst going. Centre or release it to stop manual fire. Optional auto fire can lead a visible crossing target by up to 160 ms. Cover, range and screen edges cancel that prediction.
- **Art.** The overhead operator has an amber scarf. Angled Arcade maps use illustrated equipment, and the Modern operator has a striped headband and shoulder radio. Open Field stays an uninterrupted plain with no new objectives or obstacles.

## V16–V19

- **V16 · Combat.** Foot placement follows distance travelled. Defeated enemies fall along the impact direction and stop at cover. Reduced motion suppresses the falls. When you swap weapons, an earlier projectile still sounds like the gun that fired it.
- **V17 · Touch.** Open **Settings → Controls & pickups** or use the gamepad icon in Pause. Choose Small, Medium or Large sticks. Floating sticks follow your thumbs. Low and High use fixed centres. Manual fire is the default. Gentle aim assist, auto fire and vibration are separate choices. Haptics appear on supported browsers.
- **V18 · Single-map survival.** Outside Open Field, some runners anticipate movement in the aisles, circle wide near mortar teams or attack from both sides after a rally. The first promoted walker in rounds 3, 8, 13 and every fifth round thereafter becomes a crowned champion. Each of the five bosses has an extra second-phase volley. World Tour keeps its existing attack sequences. A successful quick reload on a forged weapon primes a family-specific bonus shot on either route.
- **V19 · Lounge arcade.** Open **Arcade** in a connected Lounge or private house party. Choose **Play solo or with a bot** for the regular map selector. Use **Walk to the cabinet** to move your avatar there. The cabinet keeps the Lounge session open. The back arrow on the loadout screen returns to the Lounge.

### Challenge or watch a friend

Choose **Invite nearby players** with someone in earshot, or **Invite my circle** in a private party with another circle member. This sends a chat bubble or a circle note and starts Open Field with First Light on Swarm. Friends choose **Try their wave** for a separate run with the same opening seed. Decisions and kills can change later waves. Compare kill counts when you return. Pause and choose **Back to lounge** to leave a challenge.

In a Lounge, select **Share my live radar with this lounge** before inviting to offer **Watch radar**. This optional view shows the action from above and includes wave, kills and health. It shares game markers, not a recording of your screen. Party circle challenges have no live radar. In a private party, existing party voice can stay connected while you play. Opening a game does not turn on a microphone.

Shared-world play with a human teammate still requires the [separate local server](#play-with-a-friend-on-the-same-wi-fi). The Lounge challenge runs independently for each player.

## Choosing a weapon

The armory lists all 80 guns across 16 families. A phone in portrait switches between the rack and an individual gun, with previous and next buttons. Wider layouts keep the rack beside the gun. The preview compares standard guns with your equipped starter and forged guns with their own standard version. The horde size changes the displayed volley damage, rate and reload time. Test fire sends a short burst at fixed targets with the same timing, spread, projectile effects and shot sound as a run. A preview never spends scrap or grants an upgrade. Five primary pistols, fast lasers, slow plasma rays and experimental guns complement the original twelve families. Only the backup pistol has unlimited refills.

Both editions use the same weapon art on the ground and in the armory. The closest visible gun gets a caption when the view is clear. A separate action prompt takes over in reach. Ammo, health, scrap and shields collect automatically. In Arcade, a warm outline separates the player from a close pack.

## Arcade and Modern

Both editions share 28 maps, upgrades, extraction and controls. Arcade also has **Signal Yard**, an original workshop in Mumbai. Its separate top-down camera projects both axes equally. The player can strafe while shooting through either side barricade. Stand beside a clear opening for 1.2 seconds to repair it, or use Trip coil to restore intact boards and repel the pack. The north gate is a shortcut for both sides. The horde enters through the sides and the open south entrance even before the gate opens.

**Open Field** is the second overhead Arcade-only map. Solo, it is an endless score run, with a choice of all three horde sizes. Co-op, bot practice and challenges play in rounds. Solo movement continues in any direction. Team practice keeps the original perimeter. Only standard guns and ammo drop. The pause plan shows their positions. In team play each round starts 1.5 seconds after a clear. There are no hazards, bosses, stations, upgrades, contracts, powers or tour stops. The economy, boss and tour rules below apply only to the other 33 destinations. Only completed solo runs update the local kill record for each pace. A low-ammo indicator points to a refill once the primary is down to its final rounds.

**Top-down** in the Arcade map picker lists six arenas. Ward Nine has alternating medical pads, Fort Kestrel has staggered shell impacts, Red Harvest has burning crop strips, and Black Hollow has a monochrome graveyard and moving mist. The four additions have individual layouts, caches, powers, three contracts each and separate soundscapes. Full routes are in the [atlas](../apps/web/src/games/last-local/MAPS.md).

In all six overhead arenas, watch for green crawlers in the first wave. Round two introduces pincer groups and sprinters. The dashed line locks for 0.52 seconds before a 4.5-unit rush. Armoured enemies appear from round three. Their front 120 degrees absorb 80% of incoming direct damage until the plate breaks. Piercing and flanking shots bypass it. The Siege cap climbs by seven per round after round three, reaching 160 at round eight.

The [iPhone twin-stick controls](https://www.148apps.com/zombies/sas-zombie-assault-4-review/) and [mobile horde scale](https://amt-games.com/news/news/sas-zombie-assault-3-released-on-ios-and-android/) informed the separate arena. The map geometry, terrain, characters, weapon art and sound are original.

The six straight-down maps use layered character illustrations. The other 28 Arcade views use illustrated faces, armour and clothing from the original angled view. Both render the arena and controls at higher resolution on supported displays. Modern uses Three.js, with Light graphics as a fallback. Resolution drops under sustained load and recovers when frames stabilise. The camera and aim stay fixed relative to the controls. Modern adds a dark-edged player ring, clearer silhouettes and brief light from gunfire. Reduced motion suppresses the flash and extra body movement.

Choose the pace before starting. Scrap, powers and bosses in the table apply only outside Open Field.

| | Classic | Swarm | Siege |
| --- | --- | --- | --- |
| Initial build | Modern 3D | Arcade 2D | Siege in Arcade 2D |
| Enemies present at the start | 4 | 42 | 76 |
| Total enemies in round one | 9 | 72 | 144 |
| Maximum simultaneous enemies | 65 | 125 | 125 shared, 160 overhead |
| Ordinary kill payout | 10 scrap | 2 scrap | 1 scrap |
| Local power charge | 8 kills | 22 kills | 22 kills |
| Bosses every five rounds | 1 | 1 | 2 |
| Boss health, against Classic | 1 | 2.6 | 2 |
| Enemy health gained per round | 2.5% | 13% | 12% |
| Bite, one attacker / five more touching | 45% / 45% | 65% / 135% | 75% / 145% |
| Safe time after a hit | 1.3 s | 0.62 s | 0.58 s |
| Enemies over 15 rounds, excluding forge guests | 555 | 2,872 | 4,316 |

Classic is the easiest mode, Swarm is harder and Siege is the hardest. The numbers are in one file, [`difficulty.ts`](../apps/web/src/games/last-local/difficulty.ts). A bite is a share of the enemy's full damage. In Swarm and Siege a crowd bites at 24% of its strength in round one and reaches full strength in round five. Open Field keeps its original numbers, so two-player runs and Lounge challenges are as hard as before. The weapon jobs apply there too.

Measure the result after changing a number. Three simulated players run every map in every mode: one stands still, one circles, and one avoids danger the way a person does.

```sh
node scripts/last-local/balance.mjs --seeds 2 --check
```

Results on 29 December 2026, with the starter rifle on 28 maps and two seeds. The old rules had this order upside down: the careful player got past round five in 39% of Classic runs and 100% of Swarm runs.

| Careful player | Classic | Swarm | Siege |
| --- | --- | --- | --- |
| Gets past round five | 93% | 79% | 50% |
| Typical last round (16 is the limit) | 15 | 6 | 6 |
| First boss lasts | 33 s | 25 s | 37 s |

These players are simple programs. They show the order of the modes, not how hard a mode feels to a person.

## Weapon jobs and upgrades

Each of the 16 weapon families is strong against some enemies, weak against others and has one habit of its own. The table is in [`weapon-jobs.ts`](../apps/web/src/games/last-local/weapon-jobs.ts) and explained in [WEAPONS.md](../apps/web/src/games/last-local/WEAPONS.md). `weapons.mjs` fires every gun at six fixed targets:

```sh
node scripts/last-local/weapons.mjs --check
node scripts/last-local/weapons.mjs --mode swarm --check
```

| Seconds in Classic, quickest to slowest family | Before | After |
| --- | --- | --- |
| 24 walkers | 8.1 to 15.5 | 4.5 to 13.6 |
| 9 runners | 2.7 to 4.8 | 1.9 to 5.0 |
| Boss | 4.4 to 10.4 | 3.3 to 10.4 |

`balance.mjs --with heavy` starts a run with that upgrade. With one extra upgrade from the start, the careful player passes round five of Swarm in 70% to 93% of runs, against 79% with none. The movement upgrades score lowest because this player rarely dodges, so judge those by hand.

## Open Field co-op

Choose **Arcade 2D → Open Field → Co-op**. To find the map in the full list, open **All maps → Top-down**. Select **Play with bot** for practice, including in the standalone HTML. The bot sees the same gameplay information as a human teammate, fires at nearby attackers and returns to help when you fall.

Follow the teal diamond. Keep within 1.8 world units of a downed partner for 1.5 seconds. You can keep shooting. Moving out of range resets the timer. A revive restores 45 HP with two seconds of protection. Both down ends the run. You share enemies, drops and team kills. Each player has a separate gun and ammo reserve.

### Play with friends at a house party

In a private party, open **Arcade → Start a team**. Two to four friends share one run, each on their own screen, and the first player starts it. This is built and off by default. See [team runs](TEAM_RUNS.md) for the rules, the messages and what has not been checked.

### Play with a friend on the same Wi-Fi

Use a checkout with dependencies installed. Run these commands from the repository root on the host Mac. Set `LAN_IP` to its Wi-Fi IPv4 address if the Wi-Fi interface differs from `en0`.

```sh
LAN_IP="$(ipconfig getifaddr en0)"
DUO_HTML="$PWD/.vercel/last-local-lan.html"
test -n "$LAN_IP" &&
  mkdir -p .vercel && node scripts/last-local/build.mjs "$DUO_HTML" arcade &&
  HOST="$LAN_IP" DUO_HTML="$DUO_HTML" node scripts/last-local/duo-server.mjs
```

1. Open the printed address on the host. Choose a gun and horde size, then **Co-op → Host a run**. Leave the server running.
2. Share **Copy invite link** privately. If copying is unavailable, the other player opens the same address and enters the 12-character code under **Join a friend**. The invite expires after ten minutes. The guest can equip a different gun. Combat starts once both players are ready.
3. Either player can pause both. Leaving, disconnecting or a five-minute pause ends the session. Start a new run to play again. Stop the server with Ctrl+C.

The server uses HTTP and WebSockets on port 3315 by default. Use a trusted local network only. Without `HOST` it listens on loopback for same-computer tests. The HTML and regular Games route offer solo and bot practice. Only the dedicated server can host a shared Open Field run. The dedicated server simulates both players at 60 Hz and sends public state at 20 Hz. Sessions live in memory with no account, Lounge, database, reconnect or permanent results.

## World Tour

Pick any destination except Open Field as the start of a three-stop run. Night Bazaar in Hyderabad leads to Bangkok’s Floating Market and the Neon Strip in Las Vegas. Each stop lasts five rounds and has a different boss. Extract early or travel with your primary, scrap, forged weapon and chosen upgrades. Travel restores health and ammo, completes paid forge work and resets the shop, power meter and hazards. Clear round 15 to finish. Each five-round clear is marked in **All maps** on this device. Turn off World Tour for endless single-map play.

**Siege** changes the attacking squad each round. Signal Yard uses its doorways in place of the outdoor formations. It starts with a flanking rush and builds to four rotating charge lanes in round 14. In the last fight, the attack splits from one column into two groups with a faster escort. Each boss wave brings two staggered arrivals. A full five-round opening has 1,000 enemies before forge guests. Single-map runs repeat the 15 formations.

The [playbook](../apps/web/src/games/last-local/PLAYBOOK.md) lists all 33 powers. Each one has its own use. For example, Dubai freezes enemies in a cone, London sends incoming fire back at the horde and Jaipur converts hits to health. Swarm changes spawn timing, crowd separation, enemy health, bullet carry-through, reloads, loot and ammo pickup range. The first five Swarm waves total 580 enemies before forge guests.

Blood sprays and fading floor marks are optional. Casing and location debris remain visible when blood is off. Each destination has a looping synthesized soundscape. Arcade adds lower-resolution transients, ricochet and shell accents to the gun mix. Both editions use a bounded pool of combat sounds.

## Combat and progression

Each weapon family has its own recoil curve, mechanical sound and reload. Shot timing survives a skipped render frame. The operator turns independently of the boots and the reticle stays on the true firing line. Overhead enemies recoil from impact, buckle or slide into their ground marks and lose collision immediately on death. Reduced motion skips kick, slides, boot trails and the moving terrain effects. The blood setting controls spray and stains independently.

Each destination except Open Field offers three contracts. A field goal teaches the local hazard, and two more reward combat or a map interaction. Each pays 20 scrap once per visit, including repeat runs. Pause to see current progress. All maps shows up to 84 lifetime stars in Modern and 99 in Arcade on this device. Stars have no account value.

Outside Open Field, watch for the local elite starting on round two. Flank a Guard, step clear of the Mortar's filling circle or take out a Caller before it rallies its pack. A kill pays extra scrap. Elites replace walkers, preserving wave sizes.

- **Keep moving while firing.** Dodge with Shift, right-click or the touch button. A quick lift and return on the movement stick also works. The dodge travels up to 3.15 world units over 0.18 seconds and protects for 0.24 seconds. Gentle aim assist nudges a right-stick shot toward a visible enemy within about seven degrees. If you enable auto fire, hold the left stick to shoot a visible target in range. Touch the right stick to take over. Lift both thumbs to stop.
- **Time a reload.** Press R or tap the ammo counter while the marker crosses the green strip. A successful attempt finishes the reload immediately. Missing the strip costs no extra time. The normal reload works without the second press. On a forged gun, the lightning mark signals one bonus volley. For instance, Sun Lance adds three piercing shots that push the front rank back. Try the first volley in **Armory → Forged → Test fire**.
- **Recover a weapon.** A gold ring marks a dropped forged gun. Its prompt shows the evolved name and ammo left. Picking up an empty gun keeps the pistol active until you collect ammunition and switch back.
- **Read the pause map.** Outside Open Field, a gold diamond identifies this round's unopened supply. The local event clock shows the next change. A dashed outline warns of an upcoming effect and a solid border marks one already in progress.
- **Pick a build.** Outside Open Field, each set of five rounds offers three upgrades after the second and fourth clear, drawn at random from 16. Each has a gain and a cost, and you can skip for 60 scrap. Time stops for the choice. The same run always draws the same cards. See [`upgrades.ts`](../apps/web/src/games/last-local/upgrades.ts). The shop perk and weapon forge are separate.
- **Learn a boss.** Each destination except Open Field has one of five boss types. The five bosses share 13 base attacks and change their sequence at half health. Single-map survival adds five signature volleys. Markers show the locked direction. The pause screen gives a hint and shows the map.
- **Choose an ending.** Extract after each boss round or keep your equipment and continue. The report shows time, kills, best streak, hits, bosses, forged weapons and upgrades. A retry resets the run.
- **Read the arena.** Shots, reload timing, hit feedback and warning lines sit above the scenery. Pickup art fades around enemies. The new sound bank distinguishes guns, destination events and boss attacks. The portable game starts sound on the first play gesture unless muted.

## First run

Open the standalone HTML in a desktop browser, or use the Games development route `/games/last-local`. Pick **Indian Wedding** and **First Light**. Move east while firing west. During the dhol beat, cross the dance floor to move and fire faster. Save the first 200 scrap, deposit your rifle at the gold forge and survive the extra runners. Return to collect Sun Lance and line up a piercing shot. Dodge across Headliner’s fans on round 5, then choose **Extract** to finish.

The [playbook](../apps/web/src/games/last-local/PLAYBOOK.md) gives a complete opening route and 33 gun and map pairings. The [atlas](../apps/web/src/games/last-local/MAPS.md) covers shortcuts and events. The [armory](../apps/web/src/games/last-local/WEAPONS.md) explains the sixteen families.

## Product boundary

The direct practice route needs no account or room. The home library lists Last Local once in All and Solo. It loads only the cover and search metadata until a player opens `/games/last-local`. The direct route returns to Games. The cabinet loads the same game inside the connected Lounge and uses its existing communication channels for invitations and optional radar. Neither path awards XP, updates a profile or submits a match result. The server registry for rooms stays unchanged. The offline HTML remains a separate portable build.

Three.js handles local rendering, with TypeScript for fixed-step combat. The overhead camera allows depth, animated characters and lighting while keeping aim and movement on the same plane. Existing Games already uses this stack. The browser does the work without a streamed GPU session. A static scene can also be flattened into a 2D canvas. Blender is an option for future authored models. This build uses code-defined meshes and poses. Keep Unreal as a later decision if a separate native game becomes the priority.

## Art direction

The destination paintings and in-play 3D scenes are separate. Play uses original stylised low-poly landmarks and rigged enemies. The dark selection paintings express the intended mood. They do not predict the final fidelity of the models.

| Treatment | What changes in play | Start here |
| --- | --- | --- |
| Ember | Warm directional light, wine shadows and drifting cinders | Indian Wedding, Colosseum |
| Ink wash | Low colour, hard contrast and hatched shadows | Eiffel Tower, Big Ben |
| Rain noir | Cool wet light, angled rain and quieter signs | Dubai Mall, Monsoon Market |
| After hours | Violet fill and subdued scan lines | Anime Street, Full Moon Party |
| Night mist | Green-grey light and fog crossing the edges | Bali Island, Northern Lights |

**By map** is the default. The settings switch applies any one treatment across the entire collection for comparison. The text and pickup layer stays separate. Reduced motion removes weather particles, floor animation and the hit tint. The high-contrast player pip, attack warnings and ammunition remain visible.

Visual references reviewed include [No Rest for the Wicked](https://store.steampowered.com/app/1371980/No_Rest_for_the_Wicked/) for pools of light, [Kill Knight](https://store.steampowered.com/app/2694420/KILL_KNIGHT/) for readable threats on a dark floor and [Halls of Torment](https://store.steampowered.com/app/2218750/) for old-school horde readability. [Hades II](https://www.supergiantgames.com/blog/hades-ii-wins-best-action-game/) is a useful benchmark for silhouettes and combat clarity. These are selected visual references. No external level, texture, enemy or weapon asset is included.

## Combat references and checks

- [Maddy Thorson's input timing example on X](https://x.com/MaddyThorson/status/1238338575545978880) and [the author's notes](https://www.maddymakesgames.com/articles/celeste_and_forgiveness/) informed a five-step grace period on fresh trigger presses and dodges. Controls retain the original flick direction. A held trigger never adds a second queued shot.
- [The art of screenshake](https://www.youtube.com/watch?v=AJdEqssNZ-U) and [the illustrated breakdown](https://www.youtube.com/watch?v=ceQizahcB7I&t=257s) informed a brief sight expansion scaled to the weapon. The camera and shot direction stay steady. Reduced motion suppresses this effect.
- [Push-forward combat](https://www.youtube.com/watch?v=2KQNpQD8Ayo) and [the resource design interview](https://www.gamedeveloper.com/design/the-aggressive-resource-management-of-i-doom-eternal-i-) informed the supply loop. Shoot the seal on a themed object near a timed event, then move in for the drop. Cover still stops shots. Enemy fire cannot destroy supplies.
- [SHMUP Creator's readability notes](https://www.shmupcreator.com/doc/?docs=shmupcreator/getting-started/gameplay-best-practices) informed distinct incoming tails. Elite attacks also have separate directional audio cues. No direction or timing information requires audio.
- [Input delay](https://web.dev/articles/optimize-input-delay) informed the visibility checks and HUD update work. The benchmark excludes painting, audio, device and display delay. Use hardware measurements to assess end-to-end latency.

For V20 we compared [game prototypes on X](https://x.com/i/trending/2081696296902238682), [a character interface on Instagram](https://www.instagram.com/reel/DTPBtcriXQu/), [a game build on YouTube](https://www.youtube.com/watch?v=qK4nV_LnXxQ) and [Game Maker’s Toolkit on feedback](https://www.youtube.com/watch?v=216_5nu4aVQ). We used [game-juice](https://github.com/m4bwav/game-juice) and [Three.js profiling guidance](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/optimize-threejs-games/SKILL.md) as review checklists. We kept the camera steady, put directional cues close to the player and measured a fixed encounter in each renderer. All art and effects are implemented locally.

## Gameplay regression checks

The V18 test matrix covers the opening 18 simulation steps with each of 80 standard guns on all 34 maps. The [module checks](../apps/web/src/games/last-local/README.md#checks) include a separate extended Siege run on each map with First Light. These answer different questions. A successful start does not establish that every gun can clear every map.

## Further release checks

1. **Solo feel.** Try the first run with five new players on mouse and on two thumbs. Look for four who strafe and aim independently within a minute, and three who voluntarily restart. Record missed pickups and the moments enemies disappear behind props. These are targets.
2. **Visual test.** Run the same weapons and map in two looks. Check the operator, brutes, projectiles and event boundaries at phone size in normal light. Tune contrast before adding more detail. Measure a ten-minute session on iPhone Safari, a midrange Android phone and a laptop. Aim for 60 fps around 50 enemies, with a usable 30 fps fallback. Repeat under Swarm and Siege load at 125 visible enemies.
3. **Release candidate.** Check the complete production build, route budgets, browser journeys, real audio, orientation changes, WebGL context loss and resuming from the background. Keep unrelated Games entry points free of the art and game bundle. A mobile wrapper is still an option once those measurements exist.
4. **Online competitive entry.** Follow the [new game checklist](process/add-a-game.md) before listing. Register modes, tutorial and history. Use a server-owned real-time simulation for hits, spawn decisions, drops, purchases and results. Validate generated contracts at the client boundary. Persist outcomes exactly once. No offline score import.
5. **Co-op with friends.** [Team runs](TEAM_RUNS.md) work locally for guests of one private party. Before switching them on, play on the real relay across two networks, then measure a phone as the first player. Co-op with strangers is not built: it would need a game run by the server, because the first player's browser is trusted today.

See the [module guide](../apps/web/src/games/last-local/README.md) for implementation and verification.
