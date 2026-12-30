# Last Local arenas

Each district is an original, compact survival course. Real names describe
the setting. The floor plans are fictional and sized for play with two thumbs.
The 28 shared maps and five overhead destinations use the same movement, gun and upgrade rules.

## Open Field · Deccan Plateau

Open Field is a separate overhead Arcade map. Solo players can travel in any direction. A solo run is an endless score run (`score-run.ts`). Fresh packs approach from outside the camera. The grass in `field-terrain.ts` and the road, graves, ponds, fires and other marks in `field-marks.ts` are purely visual and are placed from the coordinates, so nothing accumulates however far you run. Team runs stay on the shared 40 × 30 pitch. Only guns and ammunition appear. The pause map shows the remaining enemies and pickups. The arena has no stations, collision walls, ambient damage or upgrade choices. The authoring rules for landmarks, stations and hazards below apply only to the other maps.

## Signal Yard · Mumbai

The workshop has two boarded side entrances, an open south passage past the fan housing, and a locked north gate. Opening the gate saves the trip around the tracks to the shop but gives the horde a fourth way in. Watch the rail warnings and clear the doorway before repairing it. Breaches persist into the next round. The camera looks straight down.

## Ward Nine · Kolkata

Cut through the centre aisle between the east and west triage crosses. Their green light alternates every nine seconds. Stay on a lit pad for up to three seconds to regain 15 health per second. The plasma case is southwest of spawn. The northeast gate leads through the dispensary shutter to Second pulse.

## Fort Kestrel · Ladakh

The two marked squares are on the east and west approaches. Run clear before the targeting ring closes. The shell hits once, taking 17 health from the player and dealing 140 damage to enemies. The northwest air drop and northeast forge sit on opposite sides of the centre line. Pass the southwest sandbags to buy Heavy rounds.

## Red Harvest · Punjab

Cut east from the tractor to draw a pack through the north strip. The stubble burns for three seconds. The next fire catches the south strip seven seconds after the first ignition. Find the seed crate southeast of spawn. Open the gaps between the hay bales to reach Quick hands.

## Black Hollow · Whitby

The grave fog alternates between two lanes beside the centre aisle. It slows enemies to 44% speed and interrupts sprinters. Shoot from inside the mist to earn Graveyard watch. The burial parcel is northwest of spawn. The northwest gate cuts through the row of graves to Ghost step.

## Authoring

Use `maps.ts` or `classic-maps.ts` for the playable layout. Coordinates run east from 0 to 40 and
south from 0 to 30. North is the top of the screen. Keep the starting area
clear, give the player more than one way back to the press and leave a route
from every enemy entrance with the gate still closed. Check the route again
with the gate open. The shortcut should save a meaningful detour.

Each scene has a landmark (0), a long piece of cover (1) and smaller props (2).
The same prop can serve a different purpose in another district. For example,
a bus can hide an entire approach, while a row of phone boxes breaks sight
lines without forcing a long detour.

## Two games on every shared map

Alone on one map in Arcade 2D, every map is an endless score run. In Modern 3D the same map is played in
rounds on a real street. World Tour, lounge challenges, co-op and bot practice keep plain rounds in 2D.

- `hordes.ts` holds the plan of each map with gates: the names of its hordes, how each one moves
  (column, pincer, flood, tide, fast, heavy, behind) and the enemy this place sends more of. Both views use it.
- `gates.ts` holds the shared rules: which gates light up, the order a horde lines up in, and the walk
  through the wall. `score-run.ts` runs the 2D game, `street-push.ts` the 3D rounds.
- `street-sets.ts` finds the 3D street of a map in `street-bazaar.ts`, `street-asia.ts`,
  `street-europe.ts` or `street-world.ts`. `street-kit.ts` has the shared parts.

To add a map: give it three or four portals on the edges, a plan in `hordes.ts` and a street of two or
three strong shapes per building in dark tones, under 65,000 triangles. The people in the fight must stay
the brightest things on screen: no pale roofs or tables, and lit posts only here and there. Then compare
`node scripts/last-local/balance.mjs --style street --maps ID --seeds 8` with `--style rounds`, and
`--style score` with a map that already feels right.

## Routes and events

A closed gate separates the shop from the forge along one approach.
Players can still reach both stations without buying the shortcut. The
table gives the gate direction from the forge and one tactic for each arena.
Buy the shop perk once per destination. It expires when you travel.

| Arena | Gate | Tactic | Perk |
| --- | --- | --- | --- |
| Indian Wedding | West | Run east onto the glowing dance floor to fire faster, then head back through the buffet. | Speed |
| Dubai Mall | Northeast | Cross behind the aquarium to draw pursuers into the first electrified aisle. | Reload |
| Bali Island | East | Visit the west pool first. The next healing window opens south of the shop. | Health |
| Full Moon Party | South | Let the stage pull in the crowd and fire into the group before the outward pulse. | Damage |
| Anime Street | West | Ride the speed boost south beside the noodle bars and back up the next alley. | Reload |
| Eiffel Tower | North | Follow the centre path while the lights draw enemies to alternate sides. | Speed |
| Colosseum | West | Draw enemies into the first impact on the west side, then dodge the next two in the south and east. | Damage |
| Big Ben | Southwest | Cross the bus lanes in fog to keep nearby spitters from firing. | Health |
| Grand Canal | Northeast | Approach the centre of the swell from the side you want it to push you towards. | Speed |
| Monsoon Market | Northeast | Cross one rail after it sparks. The opposite rail is live six seconds later. | Reload |
| K-pop Encore | East | Move down the runway as the lights draw enemies up to the stage. | Reload |
| Ocean Drive | Northwest | Cut across the first band of hot asphalt once the heat moves south. | Health |
| Pyramid Bazaar | Southwest | Lead spitters into the dust, then cut west across ground that slows the horde. | Damage |
| Carnival Parade | Southeast | Follow the three crowd lures from the north side of the float to the southeast stands. | Speed |
| Times Square | West | Draw enemies away from the subway entrance and into the first steam burst. | Reload |
| Caldera Steps | Southwest | Use the outward gusts to reach the gaps between the blue domes. | Speed |
| Peacock Palace | East | Circle the palace for a second heal as the mist shifts to the other garden. | Health |
| Northern Lights | South | Shoot across the ice from dry ground to keep moving while the horde freezes. | Health |
| Opera House | Northwest | Draw the horde along the pier as the wake slows enemies from north to south. | Damage |
| Day of the Dead | North | Run ahead of the flames as they pass down the west side, across the south and up the east. | Damage |
| Night Bazaar | West | Follow the fireworks clockwise around Charminar. After the south blast, sprint up the west side between the bangle stalls. | Reload |
| Floating Market | Southwest | Ride the west wake towards the middle channel. Shoot back at the slowed pack before the east wake arrives. | Speed |
| Neon Strip | East | Start beside the roulette wheel in the faster west aisle. Cross the gap between pulses as the two aisles swap effects. | Damage |
| Ice Station | North | Cross north of the dish in fog. Let the pack freeze on the south shelf while you head for the heal at the shop. | Health |
| Film City | East | Draw enemies to the mark below the soundstage. Clear the forge before the stunt blast, then move to the northeast set. | Reload |
| Sky Gardens | Northwest | Circle the Supertree from west to east as the healing mist moves. Keep pursuing enemies on the slower side. | Health |
| Techno Bunker | Southwest | Hold the fast strip below the booth. Sweep left, then right as the speakers attract the pack. | Damage |
| Lantern Trail | East | Stay clear when the west lanterns ignite. Heal in their footprint before crossing under the torii towards the east lanterns. | Speed |

## World Tour routes

Choose any arena for the first five rounds. [The route planner](tour.ts)
selects two more from arenas 21–28 in map order, wrapping around the list and
skipping a location or boss already on the route. Starting at Night Bazaar
takes you to Floating Market and then Neon Strip. Each leg has its own
event clock, unopened shortcut, shop and uncharged local power. The round
number keeps climbing, so a Siege tour reaches the second arena on Red tide
and the third on Flank rush.

## Timing and checks

A pulse in `maps.ts` specifies the field, seconds until its first activation,
seconds between activations and active duration. The simulation gives a
1.5-second warning. A blast hits once at activation. The other effects can
affect an actor entering later. A lure draws nearby enemies with line of
sight to the centre, even outside the rectangle.

When editing layouts, keep at least three world units from the player start
to solid cover. Keep the forge and shop centres at least two units from
cover. Allow a player to approach either side of the gate. Check for
obstructions between the player and each of the three starting supplies.
For both gate states, test routes to the player start, shop and forge from
each of the other six points (the four enemy entrances and the other two
destinations). This gives 36 routes per map. Compare the forge-to-shop walks
to make sure opening the gate shortens the trip.
