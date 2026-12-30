import { fill, type FloorPlan } from './floor-plan';
import type { Point, Rect } from './layout';
import { blob, within, type Spot } from './top-down';
import { box, middle, once, round, solid, topDownZone, type TopDownLayout } from './top-down-zone';

/**
 * The snow lodge: a clearing on a mountain with a big tree in the middle. Four trodden paths lead
 * away from it: the lodge, the frozen lake, the hot spring and the cable car you came up in.
 */
export const lodgeBounds: Rect = { minX: -32, minZ: -22, maxX: 32, maxZ: 23 };
const clearing = blob({ x: 0, z: 0.4 }, 30.6, 21, { square: 4.4, wobble: 0.022, seed: 2.6, steps: 150 });
const plaza = blob(middle, 5.8, 5.8);
const house: Rect = { minX: -17, minZ: -17.8, maxX: 13.6, maxZ: -9.4 };
const lake = blob({ x: 22.6, z: 1 }, 8.4, 9.2, { square: 2.5, wobble: 0.045, seed: 0.4, steps: 110 });
const spring = { x: -21.4, z: -4.4 };
const igloo = { x: -23.4, z: 6.4 };
const fort = { x: -15.6, z: 11.6 };
const club: Rect = { minX: 15.4, minZ: 12.4, maxX: 27.4, maxZ: 20.6 };
/** The dance deck reaches past the edge of the clearing. All of it is floor. */
const deck = (x: number, z: number) =>
  x > club.minX && x < club.maxX && z > club.minZ && z < club.maxZ;
const station: Rect = { minX: -4.6, minZ: 18, maxX: 4.6, maxZ: 22.4 };
const paths: readonly Rect[] = [
  { minX: -18.4, maxX: 15.4, minZ: -0.8, maxZ: 1.8 },
  { minX: -1.4, maxX: 1.4, minZ: -9.6, maxZ: 19 },
  { minX: 0, maxX: 16, minZ: 14.4, maxZ: 16.6 },
];
const wall = 0.42;

const plan: FloorPlan = {
  id: 'lodge',
  name: 'Snow lodge',
  spawn: { x: 0, z: 7.8 },
  tables: {
    t3: { x: 9.6, z: 5.2 },
    t6: { x: 9.6, z: -4.8 },
    t2: { x: -9.6, z: 6.6 },
    t5: { x: -9.6, z: -4.8 },
    t1: { x: -7.6, z: 15.2 },
    t4: { x: 9, z: 11.4 },
  },
  benches: [
    { x: -2.9, z: -12.4, length: 4.2, facing: 'north' },
    { x: 2.9, z: -12.4, length: 4.2, facing: 'north' },
    { x: -4.7, z: -3.9, length: 3.6, facing: 'east' },
    { x: 4.7, z: -3.9, length: 3.6, facing: 'west' },
    { x: -26.6, z: -4.4, length: 2.8, facing: 'east' },
    { x: 13.4, z: 3.8, length: 2.8, facing: 'east' },
  ],
  stands: [
    { x: -3.4, z: 3.9 },
    { x: 3.4, z: 3.9 },
    { x: -13, z: 0.5 },
    { x: 12.8, z: 0.5 },
  ],
  lamps: [],
  pad: 6,
  solid: [],
};

const walls: Rect[] = [
  { minX: house.minX, maxX: house.maxX, minZ: house.minZ, maxZ: house.minZ + wall },
  { minX: house.minX, maxX: house.minX + wall, minZ: house.minZ, maxZ: house.maxZ },
  { minX: house.maxX - wall, maxX: house.maxX, minZ: house.minZ, maxZ: house.maxZ },
  { minX: -5.8, maxX: -5.8 + wall, minZ: house.minZ, maxZ: -13.4 },
  { minX: 5.8 - wall, maxX: 5.8, minZ: house.minZ, maxZ: -13.4 },
  { minX: house.minX, maxX: -14.6, minZ: house.maxZ - wall, maxZ: house.maxZ },
  { minX: 11, maxX: house.maxX, minZ: house.maxZ - wall, maxZ: house.maxZ },
];

/** Pines round the edge, and a few inside. They leave the paths and the places clear. */
const pines: readonly (Point & { size: number })[] = [
  { x: -29.4, z: -14, size: 6 }, { x: -25, z: -17.6, size: 5.6 }, { x: -20.6, z: -13.4, size: 5 },
  { x: 17.6, z: -14.6, size: 5.4 }, { x: 24, z: -17, size: 6 }, { x: 29.6, z: -12.6, size: 5.6 },
  { x: -29.6, z: 2, size: 5 }, { x: -29, z: 12.4, size: 6 }, { x: -22.4, z: 18.4, size: 5.6 },
  { x: 30, z: 13.4, size: 5.2 }, { x: -13.6, z: 19.6, size: 4.6 }, { x: 14.2, z: -8.4, size: 4 },
];
const lanterns: readonly Point[] = [
  { x: -5.2, z: 4.6 }, { x: 5.2, z: 4.6 }, { x: -2.4, z: -7.6 }, { x: 2.4, z: -7.6 }, { x: -16.6, z: 2.6 },
  { x: 2.3, z: 12.4 }, { x: -2.3, z: 17.4 }, { x: 14, z: -2.4 }, { x: 14.4, z: 13.4 },
];

const zone = once(() =>
  topDownZone(plan, {
    bounds: lodgeBounds,
    portal: { x: 0, z: 22, width: 4, label: 'Explore the other lounges' },
    guestbook: { x: 3.4, z: 19.2 },
    arcade: { x: 11.8, z: -14.2 },
    surfaces: [{ kind: 'ice', points: lake }],
    solid: [
      ...fill(
        (x, z) => !within(clearing, x, z) && !(Math.abs(x) < 4.4 && z > 17) && !deck(x, z),
        lodgeBounds,
        0.5,
      ),
      ...walls.map(solid),
      ...pines.map((p) => round(p.x, p.z, 0.55)),
      ...lanterns.map((p) => round(p.x, p.z, 0.3)),
      // The lodge: fireplace, pool table, drinks, arcade.
      box(0, -16.6, 3.8, 1.6),
      box(-9, -13.6, 4.4, 2.3),
      box(-14.6, -16.7, 2, 0.8),
      box(8.6, -12.6, 4.6, 1.5),
      box(11.8, -15.9, 1.5, 1.9),
      // The lake's two goals.
      box(22.6, -6.6, 2.6, 0.9),
      box(22.6, 8.6, 2.6, 0.9),
      // Outside.
      ...[-1, 1].map((k) => box(fort.x + k * 1.6, fort.z, 0.6, 1.9)),
      box(fort.x, fort.z - 1.1, 3, 0.7),
      ...[-1, 1].map((k) => box(igloo.x + k * 1.75, igloo.z - 0.2, 0.6, 2.8)),
      box(igloo.x, igloo.z - 1.95, 3, 0.6),
      box(21.4, 13.4, 4.4, 1.7),
      box(17.2, 13.3, 1.4, 1.4),
      box(25.6, 13.3, 1.4, 1.4),
      round(-3.4, 20.6, 1.2),
      round(3.4, 19.2, 0.6),
      round(-5.9, 10.6, 0.9),
      box(14.4, 10.2, 2.2, 1.2),
    ],
  }),
);

const spots: Spot[] = [
  { id: 'firepit', name: 'Fireplace', detail: 'Sink into the sofas and make s’mores', action: 'Toast a marshmallow', x: 0, z: -14.6, reach: 2.3, sign: { x: 0, z: -16.6, w: 3.8, d: 2 } },
  { id: 'bar', name: 'Drinks bar', detail: 'Mix a drink and carry it round', action: 'Mix a drink', x: 8.6, z: -10.8, reach: 2.4, sign: { x: 8.6, z: -12.6, w: 4.8, d: 1.8 } },
  { id: 'pool', name: 'Pool table', detail: 'Race to sink four balls', action: 'Play pool', x: -9, z: -11.6, reach: 2.3, sign: { x: -9, z: -13.6, w: 4.4, d: 2.6 } },
  { id: 'darts', name: 'Darts', detail: 'Score big with three throws', action: 'Play darts', x: -14.6, z: -14.4, reach: 1.8, sign: { x: -14.6, z: -16.4, w: 2, d: 1.6 } },
  { id: 'lake', name: 'Frozen lake', detail: 'Step on and you glide. Push the puck into a goal', x: 22.6, z: 1, reach: 7, sign: { x: 22.6, z: 1, w: 16.8, d: 17.4 } },
  { id: 'spring', name: 'Hot spring', detail: 'Warm water with snow all round it', ...spring, reach: 3, sign: { ...spring, w: 6.4, d: 6 } },
  { id: 'igloo', name: 'Igloo', detail: 'Walk in and the roof clears', x: igloo.x, z: igloo.z, reach: 2, sign: { ...igloo, w: 4.6, d: 5 } },
  { id: 'snowball', name: 'Giant snowball', detail: 'Walk into it and it rolls', x: -11.2, z: 11.6, reach: 2.6, sign: { x: -12, z: 11, w: 1.9, d: 1.9 } },
  { id: 'dancefloor', name: 'Dance floor', detail: 'Lit tiles under the pines', action: 'Dance', x: 21.4, z: 18, reach: 3.6, sign: { x: 21.4, z: 17.6, w: 9, d: 5 } },
  { id: 'dj', name: 'DJ booth', detail: 'Pick what the lodge hears', action: 'Pick a record', x: 21.4, z: 15, reach: 1.5, sign: { x: 21.4, z: 13.4, w: 4.4, d: 2 } },
];

export const lodge: TopDownLayout = { id: 'lodge', spots, zone };

export const lodgeShapes = { clearing, plaza, house, lake, spring, igloo, fort, club, station, paths, walls, pines, lanterns };
