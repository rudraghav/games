import { fill, type FloorPlan } from './floor-plan';
import type { Point, Rect } from './layout';
import { blob, slab, within, type Line, type Spot } from './top-down';
import { box, middle, once, rails, round, solid, topDownZone, type TopDownLayout } from './top-down-zone';

/**
 * The night fair: a park at night with a carousel in the middle. Four streets lead away from it:
 * the stage, the bumper cars, the teacups and the gate. Food stalls stand left of the stage and
 * game stalls stand right of it, so the whole north side is one row of lit counters.
 */
export const fairBounds: Rect = { minX: -32, minZ: -22, maxX: 32, maxZ: 23 };
/** The carousel: how wide its floor is. Its hub is the landmark in the middle. */
const carousel = { ...middle, r: 4.3, speed: 0.11 };
const teacups = { x: -23.6, z: 0.5, r: 2.7, speed: 0.75 };
const park = blob({ x: 0, z: 0.4 }, 30.6, 21, { square: 5, wobble: 0.012, seed: 0.9, steps: 150 });
const plaza = blob(middle, 8.9, 8.9);
const rink: Rect = { minX: 17.2, minZ: -5.4, maxX: 29, maxZ: 7.4 };
const streets: readonly Rect[] = [
  { minX: -27.4, maxX: 17.2, minZ: -1.4, maxZ: 2.4 },
  { minX: -1.9, maxX: 1.9, minZ: 0, maxZ: 22.6 },
  { minX: -28, maxX: 28, minZ: -12.4, maxZ: -9.2 },
  { minX: -5.4, maxX: 5.4, minZ: -14, maxZ: -6 },
];
const dance: Rect = { minX: -5, minZ: -13.4, maxX: 5, maxZ: -8.4 };
const pond = blob({ x: -21.6, z: 12 }, 5.4, 3.4, { square: 2.3, wobble: 0.06, seed: 1.1, steps: 72 });
const castle = { x: -26.4, z: -6 };
const fire = { x: 22.8, z: 14 };
const teller = { x: 14.6, z: 15.4 };

/** The stalls along the north side. Each counter faces south, onto the street. */
const stalls = { tacos: -24.4, drinks: -17.6, sweets: -10.8, darts: 11, cups: 17.6 } as const;
const row = -14.4;

const plan: FloorPlan = {
  id: 'fair',
  name: 'Night fair',
  spawn: { x: 0, z: 9.6 },
  tables: {
    t3: { x: 12.8, z: 6.9 },
    t6: { x: 12.8, z: -5.3 },
    t2: { x: -12.8, z: 6.9 },
    t5: { x: -12.8, z: -5.3 },
    t1: { x: -8.4, z: 15.4 },
    t4: { x: 8.4, z: 15.4 },
  },
  benches: [
    { x: -7.7, z: -4.2, length: 3.6, facing: 'east' },
    { x: 7.7, z: -4.2, length: 3.6, facing: 'west' },
    { x: -7.7, z: 5.2, length: 3.6, facing: 'east' },
    { x: 7.7, z: 5.2, length: 3.6, facing: 'west' },
    { x: -14.9, z: 13, length: 2.8, facing: 'west' },
    { x: 22.8, z: 17.4, length: 3.2, facing: 'north' },
  ],
  stands: [
    { x: -6.2, z: 0.5 },
    { x: 6.2, z: 0.5 },
    { x: 0, z: 7 },
    { x: 15.6, z: 0.5 },
  ],
  lamps: [],
  pad: 6,
  solid: [],
};

const trees: readonly (Point & { size: number })[] = [
  { x: -30, z: -14.6, size: 5.6 }, { x: -29.6, z: 6.4, size: 5.2 }, { x: -28.8, z: 17, size: 6 },
  { x: -15.2, z: 19.4, size: 5.2 }, { x: 15.6, z: 20.4, size: 4.8 }, { x: 29.4, z: 17.4, size: 6 },
  { x: 30.4, z: -9, size: 5 }, { x: 29.6, z: -17.6, size: 5.8 }, { x: -17.6, z: -7.2, size: 3.8 },
];
/** Lamp posts: round the plaza, and along the streets. */
const posts: readonly Point[] = [
  ...[1, 3, 5, 7].map((k) => ({
    x: Number((middle.x + 9 * Math.cos((k * Math.PI) / 4)).toFixed(2)),
    z: Number((middle.z + 9 * Math.sin((k * Math.PI) / 4)).toFixed(2)),
  })),
  { x: -17, z: 3.2 }, { x: 2.7, z: 12 }, { x: -2.7, z: 19 }, { x: 28.4, z: -8.8 }, { x: -29, z: -8.8 }, { x: 16.6, z: 10.8 },
];

const railing = rails(rink, { side: 'west', from: -1.4, to: 2.4 });
const drive: Line = slab(rink, 0.4);

const zone = once(() =>
  topDownZone(plan, {
    bounds: fairBounds,
    portal: { x: 0, z: 22, width: 4, label: 'Explore the other lounges' },
    guestbook: { x: 3.6, z: 20.6 },
    arcade: { x: -4, z: 20.4 },
    surfaces: [
      { kind: 'ride', ...carousel },
      { kind: 'ride', ...teacups },
      { kind: 'rink', points: drive },
    ],
    solid: [
      ...fill((x, z) => !within(park, x, z) && !(Math.abs(x) < 2.6 && z > 18), fairBounds, 0.5),
      ...trees.map((p) => round(p.x, p.z, 0.5)),
      ...posts.map((p) => round(p.x, p.z, 0.28)),
      ...railing.map(solid),
      ...Object.values(stalls).map((x) => box(x, row, 5, 3)),
      // The stage and what stands beside it.
      box(0, -17.6, 9.4, 6.4),
      box(24, row, 4, 1.6),
      round(teacups.x, teacups.z, 0.45),
      box(-4, 18.7, 1.5, 1.7),
      round(3.6, 20.6, 0.6),
      round(6.4, 20.4, 1.1),
      round(fire.x, fire.z, 1),
      round(teller.x, teller.z, 0.4),
      box(9.4, 10.6, 2.4, 1.1),
    ],
  }),
);

const spots: Spot[] = [
  { id: 'carousel', name: 'Carousel', detail: 'Step on, stand still and it carries you round', x: 0, z: 0.5, reach: 4.4, sign: { ...middle, w: 8.6, d: 8.6 } },
  { id: 'dancefloor', name: 'Dance floor', detail: 'Lit tiles in front of the stage', action: 'Dance', x: 0, z: -10.2, reach: 3.4, sign: { x: 0, z: -10.9, w: 10, d: 5 } },
  { id: 'dj', name: 'Main stage', detail: 'Pick what the fair hears', action: 'Pick a record', x: 0, z: -13.8, reach: 1.6, sign: { x: 0, z: -17.4, w: 9.4, d: 6.8 } },
  { id: 'bar', name: 'Drinks stall', detail: 'Mix a drink and carry it round', action: 'Mix a drink', x: stalls.drinks, z: -12, reach: 2.4, sign: { x: stalls.drinks, z: row, w: 5, d: 3.4 } },
  { id: 'darts', name: 'Darts', detail: 'Score big with three throws', action: 'Play darts', x: stalls.darts, z: -12, reach: 2.4, sign: { x: stalls.darts, z: row, w: 5, d: 3.4 } },
  { id: 'pong', name: 'Beer pong', detail: 'Land a shot in every cup', action: 'Play beer pong', x: stalls.cups, z: -12, reach: 2.4, sign: { x: stalls.cups, z: row, w: 5, d: 3.4 } },
  { id: 'flip', name: 'Flip cup', detail: 'Get three cups to land upside down', action: 'Play flip cup', x: 24, z: -12.6, reach: 2.4, sign: { x: 24, z: row, w: 4, d: 1.8 } },
  { id: 'bumpers', name: 'Bumper cars', detail: 'Walk in and you’re driving', x: 21, z: 0.5, reach: 6.4, sign: { x: 23.1, z: 1, w: 11.8, d: 12.8 } },
  { id: 'teacups', name: 'Teacups', detail: 'Stand in one and it spins you round', x: teacups.x, z: teacups.z + 1.5, reach: 3.4, sign: { x: teacups.x, z: teacups.z, w: 5.6, d: 5.6 } },
  { id: 'castle', name: 'Bouncy castle', detail: 'Step on and you bounce', ...castle, reach: 2.2, sign: { ...castle, w: 4.6, d: 4.7 } },
  { id: 'ducks', name: 'Duck pond', detail: 'Wade in with the ducks', x: -21.6, z: 12, reach: 4.6, sign: { x: -21.6, z: 12, w: 10.8, d: 6.8 } },
  { id: 'firepit', name: 'Fire drum', detail: 'Warm your hands and make s’mores', action: 'Toast a marshmallow', x: fire.x, z: 12.2, reach: 3.2, sign: { ...fire, w: 2, d: 2 } },
];

export const fair: TopDownLayout = { id: 'fair', spots, zone };

export const fairShapes = { carousel, teacups, park, plaza, rink, streets, dance, pond, castle, fire, teller, stalls, row, trees, posts, railing, drive };
