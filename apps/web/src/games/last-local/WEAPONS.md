# Last Local armoury

Solo runs start with a primary weapon and the Keepsake pistol. Walking over a gun adds it to your collection for this run when automatic pickups are on. The sidearm has a 12-round magazine, unlimited refills and no forge upgrade. Every primary has one named transformation. There are 80 primary weapons across 16 families, plus the backup pistol. Select any family from the armory menu. Test fire previews a short burst with the current sound and horde settings.

## Freeze and shatter

Chill a target with Frost, then hit it with a non-frost Shotgun, Revolver, Marksman or Rail round. The first qualifying hit breaks the ice for 32 extra damage. Shards hit other living enemies within 2.1 units for 12 each. Walls stop shards. A second break requires a fresh chill. A penetrating round can break multiple targets in one line.

Use **Try combo** on a compatible gun in the Armory for a two-shot demonstration. The range keeps its own ammunition and targets. In solo Open Field, start with Glacier and walk northeast to find a complementary weapon. Starting with a qualifying heavy weapon gives you a Frost pickup there instead.

## Every family has a job

Each family is strong against some enemies, weak against others, and has one habit that no other family has. The Armory shows all three, in the colours of the enemy edges. The numbers live in [weapon-jobs.ts](./weapon-jobs.ts).

| Family | Job | Habit | Strong against | Weak against |
| --- | --- | --- | --- | --- |
| Rifle | All-rounder | No weak spot | | |
| SMG | Run and gun | You move 12% faster | Runners | Brutes, bosses |
| Shotgun | Point blank | Half as strong again within three steps, weaker beyond seven | Chargers, brutes | Spitters |
| Marksman | Long shot | Stronger the further away the enemy is | Spitters | Walkers, runners |
| LMG | Hold the line | Fires up to 45% faster while you hold the trigger; you walk slower while firing | Walkers | Spitters |
| Revolver | Rush stopper | A hit cancels a charge or its warning, except for bosses and elites | Chargers | Runners |
| Launcher | Crowd breaker | The blast keeps its force to the edge. A gravity shell also hurts everything it pulls in | Walkers | Bosses, spitters |
| Arc | Chain lightning | Each electric hit jumps to three more enemies | Walkers, runners | Brutes, bosses |
| Frost | Crowd control | Enemies stay slow for 2.6 seconds instead of 1.3 | | Bosses |
| Flame | Wildfire | An enemy that dies burning lights those next to it | Walkers | Spitters |
| Rail | Armour breaker | Goes through plates and shields | Brutes, bosses | Walkers, runners |
| Scatter | Wide sweep | Covers the whole width of a lane | Walkers, runners | Brutes |
| Pistol | Light and quick | You can dodge again 30% sooner | Chargers | Brutes |
| Laser | Boss melter | Each hit in a row on one enemy adds 5%, up to 50% | Bosses | Walkers |
| Ray | Hard to miss | Big orbs that pass through the first enemy | Runners | Spitters |
| Oddity | Wild card | Every fifth shot does three times the damage | | |

A hit on an enemy the gun is strong against sparks in that enemy's edge colour.

Run `node scripts/last-local/weapons.mjs --check` after changing a number. It fires all 80 guns at six fixed targets and fails unless each family is among the six quickest at every job it claims. Add `--mode swarm` for the larger hordes.

## Picking a gun

| Family | Where it helps | Example at the forge |
| --- | --- | --- |
| Rifle | Strafe while tracking a target across a plaza. | First Light becomes Sun Lance and cuts through the first enemy. |
| SMG | Turn quickly in a market or around stalls. | Missed Call becomes Hotline. Its ricochets set enemies on fire. |
| Shotgun | Hold a doorway until a gap opens. | Dhol Beat becomes Bass Drop. Each pellet pushes enemies back. |
| Marksman | Take out a charging enemy at the end of a lane. | Skyline becomes Glass Rain. A blast catches the surrounding pack. |
| LMG | Cover a long crossing, then reload behind cover. | Heat Check becomes Overtime. Incendiary hits also restore health. |
| Revolver | Clear a path in short, deliberate volleys. | Moon Coin becomes Moon Pool. Bank shots draw enemies together. |
| Launcher | Fire into the centre of a pack. | Little Planet becomes Supernova. A gravity pull gains a blast. |
| Arc | Keep the horde close together so electricity can jump. | Storm Chaser becomes Cloudburst. Each bolt drives the lead enemy back. |
| Frost | Slow the leaders and slip past their flank. | Snow Globe becomes Whiteout. Cold hits pull in nearby enemies. |
| Flame | Set enemies alight before retreating around a corner. | Golden Hour becomes Second Sun. Flares fire three at a time. |
| Rail | Line up a long shot through the front rank. | Double Yellow becomes Cross Traffic. Both rails can rebound. |
| Scatter | Sweep a wider angle when enemies spread out. | Fireflies becomes Lantern Walk. Guided projectiles slow runners. |
| Pistol | Carry a fast-reloading primary alongside Keepsake. Only Keepsake has endless reserves. | Lipstick becomes Kiss Kiss, firing bursts that ricochet. |
| Laser | Line up a fast pulse in a narrow lane. | Redline becomes Fault Line, exploding at each target it pierces. |
| Ray | Lead a group with slower plasma. | Saucer becomes Abduction, guiding a pulse into the pack and drawing enemies together. |
| Oddity | Try a saw blade, shaken can, vinyl record, singularity or dragon. | Dragon Jaw becomes Wyrm King. Every ember that hits sends six sparks outward. |

## Supplying a longer run

Swarm and Siege increase fire rate by 18% and direct damage by 24% over Classic. Reloads take 70% of the usual time. An ammo pickup restores half the primary reserve in these modes. Collect one before changing guns if you plan to pick up your old primary again.

| Horde size | Scrap per ordinary enemy | Scrap per brute | Gun drop interval | Ammo drop interval |
| --- | --- | --- | --- | --- |
| Classic | 10 | 25 | 11 kills | 5 kills |
| Swarm | 2 | 8 | 29 kills | 11 kills |
| Siege | 1 | 6 | 42 kills | 13 kills |

A boss drops a gun and awards 75 scrap. Gun drops take priority when both intervals land on the same kill.

On a World Tour, travelling to the next arena refills both guns and preserves your equipped primary and its forge upgrade. A paid forge order arrives upgraded, even if you left the weapon at the press. Loose weapons stay behind. Choose your primary before clearing the last enemy at a stop.

## Tuning and art

The figures in [weapons.ts](./weapons.ts) are the balance source. Each entry defines damage per projectile, trigger pulls per second, speed and range in world units, magazine size, number of spare magazines, reload seconds, pellets and full cone angle in radians. One trigger pull costs one magazine unit, including for bursts and fans. Keep the names unique because each name supplies its stable lowercase slug.

The [forge](./sim-market.ts) costs 200 scrap. For six seconds the player relies on the pistol. Returning to the press collects the gun with both magazine and reserve replenished. The upgrade keeps the original trait and adds its own. Each of the 80 combinations is unique, even if the traits are considered in either order. A plain base gun receives its first special effect here. The [combat rules](./sim-ballistics.ts) also increase direct damage by 38% and shorten reload time by 18%. Burst shots deal 52% each, three shots per pull.

A finishing shot defeats ordinary enemies left at 20% health or below. Bosses and blocked hits are exempt. A ring of shards carries 23% of the direct hit per shard. The shards have a short range and cannot hit the original target or spawn another ring.

The [armoury illustrations](./weapon-art.ts) are inline vectors with a 320 × 112 view box. Five trims vary stocks, optics, receivers and magazines. Family parts include visible shell racks, frost chambers and rail pairs. Forging adds hardware, changes the muzzle or exposes the weapon core. The [carried models](./actors-gun.ts) use a smaller 3D silhouette per family with a weapon tint and bright forge trim. Show the name beside each illustration, including the upgrade name after collection.

## Playtest checks

- Verify each weapon can hit a stationary target, subtract one round for a full volley and reload. Check gun changes preserve the loaded rounds in both slots.
- Deposit a gun and move away. Verify it stays available at the press when ready, then recover it and fire. Walking over another gun must never spend scrap.
- Compare the opening four seconds with each primary on every map, stock and forged. Use the same seed and aim at the nearest target. This checks for a broken loadout or blocked spawn. Balance and real touch control still require people playing.
