# Last Local armoury

Every solo run has a primary weapon and the Keepsake pistol. The sidearm has a 12-round magazine, unlimited refills and no forge upgrade. Every primary has one named transformation. There are 60 primary weapons across 12 families, plus the pistol.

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

The [forge](./sim-market.ts) costs 200 scrap. For six seconds the player relies on the pistol. Returning to the press collects the gun with both magazine and reserve replenished. The upgrade keeps the original trait and adds its own. Each of the 60 combinations is unique, even if the traits are considered in either order. A plain base gun receives its first special effect here. The [combat rules](./sim-ballistics.ts) also increase direct damage by 38% and shorten reload time by 18%. Burst shots deal 52% each, three shots per pull.

The [armoury illustrations](./weapon-art.ts) are inline vectors with a 320 × 112 view box. Five trims vary stocks, optics, receivers and magazines. Family parts include visible shell racks, frost chambers and rail pairs. The forged muzzle shape reflects the added effect. The [carried models](./actors-gun.ts) use a smaller 3D silhouette per family with a weapon tint and bright forge trim. Show the name beside each illustration, including the upgrade name after collection.

## Playtest checks

- Verify each weapon can hit a stationary target, subtract one round for a full volley and reload. Check gun changes preserve the loaded rounds in both slots.
- Deposit a gun and move away. Verify it stays available at the press when ready, then recover it and fire. Walking over another gun must never spend scrap.
- Compare the opening four seconds with each primary on every map, stock and forged. Use the same seed and aim at the nearest target. This checks for a broken loadout or blocked spawn. Balance and real touch control still require people playing.
