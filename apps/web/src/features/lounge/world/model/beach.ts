import { fill, type FloorPlan } from './floor-plan';
import type { Point, Rect } from './layout';
import { blob, within, type Spot } from './top-down';
import { box, middle, once, round, solid, topDownZone, type TopDownLayout } from './top-down-zone';

/**
 * The beach house: a small island seen from above. The fire is in the middle and four straight
 * paths lead from it, one each way: the house, the pool, the dance floor and the pier. Whoever
 * is lost walks back to the fire. The six tables stand on the lawns between the paths.
 */
export const beachBounds: Rect = { minX: -32, minZ: -22, maxX: 32, maxZ: 23 };
const land = blob({ x: 0, z: 0 }, 30.4, 20, { square: 3.4, wobble: 0.028, seed: 1.7, steps: 160 });
const shallows = land.map(([x, z]) => [x * 1.045, z * 1.06] as const);
const lawn = blob({ x: 0, z: -3.6 }, 27.2, 13.6, { square: 4.2, wobble: 0.022, seed: 0.6, steps: 140 });
const house: Rect = { minX: -14, minZ: -16.4, maxX: 14, maxZ: -9 };
const terrace: Rect = { minX: -29, minZ: -5.6, maxX: -14.8, maxZ: 6.4 };
const club: Rect = { minX: 15.4, minZ: -7, maxX: 28.4, maxZ: 6 };
const pier: Rect = { minX: -1.7, minZ: 14.6, maxX: 1.7, maxZ: 22.4 };
const jetty: Rect = { minX: -4.4, minZ: 19.4, maxX: 4.4, maxZ: 22.4 };
const water = blob({ x: -22, z: 0.4 }, 5.3, 4, { square: 2.6, wobble: 0.05, seed: 2.2, steps: 72 });
const tub = { x: -26.6, z: -11.4 };
const spring = { x: 25.4, z: -11.2 };
const wall = 0.42;

const plan: FloorPlan = {
  id: 'beach',
  name: 'Beach house',
  spawn: { x: 0, z: 7.8 },
  tables: {
    t3: { x: 9.6, z: 6.2 },
    t6: { x: 9.6, z: -4.6 },
    t2: { x: -9.4, z: 6.2 },
    t5: { x: -9.4, z: -4.6 },
    t1: { x: -14.6, z: 13.2 },
    t4: { x: 22.6, z: 11.6 },
  },
  benches: [
    { x: -2.6, z: -14.6, length: 4.4, facing: 'south' },
    { x: 2.6, z: -14.6, length: 4.4, facing: 'south' },
    { x: -4.6, z: -1.4, length: 4, facing: 'east' },
    { x: 4.6, z: -1.4, length: 4, facing: 'west' },
    { x: -20.2, z: -11.4, length: 3.2, facing: 'south' },
    { x: 20.6, z: -11.6, length: 3.2, facing: 'south' },
  ],
  stands: [
    { x: -3.2, z: 3.6 },
    { x: 3.2, z: 3.6 },
    { x: -13.2, z: 0.5 },
    { x: 14.6, z: 0.5 },
  ],
  lamps: [],
  pad: 6,
  solid: [],
};

/** The house has no roof. Its south side is open to the lawn, room by room. */
const walls: Rect[] = [
  { minX: house.minX, maxX: house.maxX, minZ: house.minZ, maxZ: house.minZ + wall },
  { minX: house.minX, maxX: house.minX + wall, minZ: house.minZ, maxZ: house.maxZ },
  { minX: house.maxX - wall, maxX: house.maxX, minZ: house.minZ, maxZ: house.maxZ },
  { minX: -5.2, maxX: -5.2 + wall, minZ: house.minZ, maxZ: -12.6 },
  { minX: 5.2 - wall, maxX: 5.2, minZ: house.minZ, maxZ: -12.6 },
  { minX: house.minX, maxX: -11.2, minZ: house.maxZ - wall, maxZ: house.maxZ },
  { minX: 11.2, maxX: house.maxX, minZ: house.maxZ - wall, maxZ: house.maxZ },
];

const palms: readonly (Point & { size: number })[] = [
  { x: -29.2, z: -8, size: 5.4 },
  { x: -16.4, z: -14.6, size: 5.6 },
  { x: 16.8, z: -14.9, size: 5.8 },
  { x: 28.6, z: -9, size: 5.2 },
  { x: -28.4, z: 10.2, size: 6 },
  { x: -5.2, z: 17, size: 4.8 },
  { x: 5.4, z: 16.6, size: 5 },
  { x: 28.4, z: 9.4, size: 5.6 },
  { x: -24.6, z: -14.8, size: 5 },
  { x: 23.4, z: -15.6, size: 5.2 },
];

const zone = once(() =>
  topDownZone(plan, {
    bounds: beachBounds,
    portal: { x: 0, z: 22, width: 4, label: 'Explore the other lounges' },
    guestbook: { x: 3.5, z: 20.9 },
    arcade: { x: 12.3, z: -12.9 },
    solid: [
      ...walls.map(solid),
      ...palms.map((p) => round(p.x, p.z, 0.45)),
      // You can paddle a little way out, and swim across the pool.
      ...fill(
        (x, z) =>
          !within(shallows, x, z) &&
          !(x > pier.minX && x < pier.maxX && z > 12 && z < pier.maxZ) &&
          !(x > jetty.minX && x < jetty.maxX && z > jetty.minZ && z < jetty.maxZ),
        beachBounds,
        0.5,
      ),
      // The house: kitchen island and drinks bar, piano, games.
      box(-9.8, -14.5, 4.8, 1.6),
      box(-9.6, -10.9, 4.6, 1.5),
      box(0, -11.6, 1.8, 1.8),
      box(8, -14.4, 4.2, 2.3),
      box(12.3, -14.6, 1.5, 1.9),
      box(8.4, -10.9, 4, 1.6),
      // Outside.
      box(21.9, -5.6, 4.4, 1.7),
      box(17.6, -5.7, 1.4, 1.4),
      box(26.2, -5.7, 1.4, 1.4),
      round(-7.4, 12.6, 1.5),
      box(28, 5.2, 2.4, 1.7),
      box(12.2, 12.6, 0.3, 5.4),
      round(-3.4, 20.8, 1.25),
      round(3.5, 20.9, 0.7),
      box(-16.3, 7.8, 2, 1.5),
    ],
  }),
);

const spots: Spot[] = [
  { id: 'firepit', name: 'Bonfire', detail: 'The middle of the island, and the way back', action: 'Toast a marshmallow', ...middle, reach: 4.6, sign: { ...middle, w: 3, d: 3 } },
  { id: 'dancefloor', name: 'Dance floor', detail: 'Lit tiles in front of the decks', action: 'Dance', x: 21.9, z: 0.6, reach: 4.2, sign: { x: 21.9, z: 0.6, w: 9, d: 8 } },
  { id: 'dj', name: 'DJ booth', detail: 'Pick what the beach hears', action: 'Pick a record', x: 21.9, z: -3.9, reach: 1.7, sign: { x: 21.9, z: -5.6, w: 4.4, d: 2 } },
  { id: 'swim', name: 'Swimming pool', detail: 'Wade in and swim with the flamingo', x: -22, z: 0.4, reach: 5, sign: { x: -22, z: 0.4, w: 11.6, d: 9 } },
  { id: 'bar', name: 'Drinks bar', detail: 'Mix a drink and carry it round', action: 'Mix a drink', x: -9.6, z: -9.6, reach: 2.6, sign: { x: -9.6, z: -10.9, w: 4.8, d: 1.8 } },
  { id: 'pool', name: 'Pool table', detail: 'Race to sink four balls', action: 'Play pool', x: 8, z: -12.7, reach: 2.2, sign: { x: 8, z: -14.4, w: 4.4, d: 2.6 } },
  { id: 'pong', name: 'Beer pong', detail: 'Land a shot in every cup', action: 'Play beer pong', x: 8.4, z: -9.2, reach: 2, sign: { x: 8.4, z: -10.9, w: 4.1, d: 1.7 } },
  { id: 'trampoline', name: 'Trampoline', detail: 'Step on and you bounce', ...spring, reach: 2, sign: { ...spring, w: 3.9, d: 3.9 } },
  { id: 'hottub', name: 'Hot tub', detail: 'Warm water under the palms', ...tub, reach: 2, sign: { ...tub, w: 3.4, d: 3.4 } },
  { id: 'ball', name: 'Beach ball', detail: 'Walk into it and it rolls', x: 9.4, z: 12, reach: 3, sign: { x: 9.4, z: 13.4, w: 1.4, d: 1.4 } },
  { id: 'telescope', name: 'Telescope', detail: 'Look over the whole island from the pier', action: 'See the whole island', x: 0.9, z: 20.8, reach: 4.6, sign: { x: -3.4, z: 20.8, w: 2.5, d: 2.5 } },
];

export const beach: TopDownLayout = { id: 'beach', spots, zone };

/** What its scenery shares with its layout. */
export const beachShapes = { land, lawn, house, terrace, club, pier, jetty, water, tub, spring, walls, palms };
