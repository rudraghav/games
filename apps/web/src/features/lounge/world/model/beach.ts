import { fill, planZone, type FloorPlan } from './floor-plan';
import type { Obstacle, Point, Rect, Zone } from './layout';
import { blob, slab, within, type Item, type Spot, type TopDownPlan } from './top-down';

/**
 * The beach house: a small island seen from above. The fire is in the middle and four straight
 * paths lead from it, one each way: the house, the pool, the dance floor and the pier. Whoever
 * is lost walks back to the fire. The six tables stand on the lawns between the paths.
 */
export type BeachArt =
  | 'table-teak' | 'table-board' | 'table-bamboo' | 'cushion-coral' | 'cushion-teal' | 'cushion-mustard'
  | 'sofa' | 'sofa-curved' | 'bar' | 'dj' | 'speaker' | 'rug'
  | 'parasol-coral' | 'parasol-teal' | 'thatch' | 'lounger' | 'towel' | 'surfboards'
  | 'fire' | 'log' | 'boat' | 'sandcastle' | 'ball' | 'cooler'
  | 'palm' | 'palm-small' | 'hibiscus' | 'monstera' | 'rocks' | 'boulder'
  | 'starfish' | 'shell' | 'crab' | 'turtle' | 'pot' | 'tuft'
  | 'pool' | 'pong' | 'flip' | 'darts' | 'arcade' | 'telescope'
  | 'hammock' | 'icecream' | 'flamingo' | 'doughnut' | 'hottub' | 'trampoline'
  | 'piano' | 'coffee-table' | 'kitchen' | 'guestbook' | 'cat' | 'lantern'
  | 'picnic' | 'popcorn' | 'present' | 'photobooth' | 'swan' | 'treasure';

export const beachBounds: Rect = { minX: -32, minZ: -22, maxX: 32, maxZ: 23 };
const middle = { x: 0, z: 0.5 };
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

const box = (x: number, z: number, w: number, d: number): Obstacle => ({
  kind: 'rect',
  rect: { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 },
});
const round = (x: number, z: number, r: number): Obstacle => ({ kind: 'circle', x, z, r });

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

const cushions = ['cushion-coral', 'cushion-teal', 'cushion-mustard'] as const;
const tops: Record<string, BeachArt> = {
  t3: 'table-teak',
  t6: 'table-board',
  t2: 'table-bamboo',
  t5: 'table-teak',
  t1: 'table-bamboo',
  t4: 'table-board',
};

function build(): Zone {
  const zone = planZone(plan);
  // You can paddle a little way out, and swim across the pool.
  const sea = fill(
    (x, z) =>
      !within(shallows, x, z) &&
      !(x > pier.minX && x < pier.maxX && z > 12 && z < pier.maxZ) &&
      !(x > jetty.minX && x < jetty.maxX && z > jetty.minZ && z < jetty.maxZ),
    beachBounds,
    0.5,
  );
  return {
    ...zone,
    bounds: beachBounds,
    portal: { x: 0, z: 22, width: 4, label: 'Explore the other lounges' },
    // The salon's own things on its walls are not here.
    nook: { ...zone.nook, x: 0 },
    obstacles: [
      ...zone.spots.map((s) => round(s.x, s.z, 1.15)),
      ...plan.benches.map((b): Obstacle => {
        const along = b.facing === 'north' || b.facing === 'south';
        return box(b.x - (b.facing === 'east' ? 0.5 : b.facing === 'west' ? -0.5 : 0), b.z - (along ? 0.3 : 0), along ? b.length : 0.5, along ? 1 : b.length);
      }),
      ...walls.map((rect): Obstacle => ({ kind: 'rect', rect })),
      round(middle.x, middle.z, 1.35),
      ...palms.map((p) => round(p.x, p.z, 0.45)),
      ...sea,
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
  };
}

export const beach = build();

const loungers = [-4.2, -1.2, 1.8, 4.8].map((z): Item<BeachArt> => ({
  art: 'lounger', x: -15.9, z, size: 1.72, turn: Math.PI * 0.68, lift: 0.18,
}));

const items: Item<BeachArt>[] = [
  // Under the tables, then the tables and their cushions.
  ...beach.spots.flatMap((s, i): Item<BeachArt>[] => [
    { art: 'rug', x: s.x, z: s.z, size: 5.9, upright: true, lift: 0.03 },
    { art: tops[s.id], x: s.x, z: s.z, size: 2.5, upright: true, lift: 0.34 },
    ...s.seats.map((p, j): Item<BeachArt> => ({ art: cushions[(i + j) % 3], ...p, size: 1.24, upright: true, lift: 0.12 })),
  ]),
  // The fire and its logs.
  { art: 'log', x: 0, z: 4.3, size: 3, lift: 0.2 },
  { art: 'log', x: 0, z: -3.3, size: 3, turn: Math.PI, lift: 0.2 },
  { art: 'fire', ...middle, size: 3, upright: true, lift: 0.14, live: 'fire' },
  { art: 'sofa-curved', x: -4.9, z: -1.4, size: 4.2, turn: Math.PI / 2, lift: 0.26 },
  { art: 'sofa-curved', x: 4.9, z: -1.4, size: 4.2, turn: -Math.PI / 2, lift: 0.26 },
  // The house.
  { art: 'kitchen', x: -9.8, z: -14.5, size: 4.9, lift: 0.36 },
  { art: 'bar', x: -9.6, z: -10.9, size: 4.8, lift: 0.36 },
  { art: 'rug', x: 0, z: -12.7, size: 5, upright: true, lift: 0.02 },
  { art: 'sofa', x: -2.6, z: -14.8, size: 4.4, lift: 0.28 },
  { art: 'sofa', x: 2.6, z: -14.8, size: 4.4, lift: 0.28 },
  { art: 'coffee-table', x: 0, z: -11.6, size: 1.9, upright: true, lift: 0.18 },
  { art: 'cat', x: -4, z: -10.6, size: 1.25, upright: true, lift: 0.1, live: 'cat' },
  { art: 'pool', x: 8, z: -14.4, size: 4.4, lift: 0.36 },
  { art: 'arcade', x: 12.3, z: -14.6, size: 1.6, lift: 0.4 },
  { art: 'pong', x: 8.4, z: -10.9, size: 4.1, lift: 0.36 },
  { art: 'lantern', x: -13, z: -9.9, size: 0.9, upright: true, lift: 0.4 },
  { art: 'lantern', x: 13, z: -9.9, size: 0.9, upright: true, lift: 0.4 },
  { art: 'pot', x: -13.1, z: -15.5, size: 1.1, upright: true, lift: 0.3 },
  { art: 'pot', x: 5.9, z: -15.6, size: 1, upright: true, lift: 0.3 },
  // The pool.
  { art: 'flamingo', x: -23.6, z: -0.8, size: 1.9, upright: true, lift: 0.1, live: 'float' },
  { art: 'doughnut', x: -20.4, z: 1.5, size: 1.5, upright: true, lift: 0.1, live: 'float' },
  { art: 'ball', x: -21.4, z: -1.6, size: 0.7, upright: true, lift: 0.1, live: 'float' },
  ...loungers,
  { art: 'parasol-coral', x: -15.4, z: -2.7, size: 2.7, upright: true, lift: 0.9, over: true },
  { art: 'parasol-teal', x: -15.4, z: 3.3, size: 2.7, upright: true, lift: 0.9, over: true },
  { art: 'cooler', x: -16.4, z: 7.6, size: 1.6, lift: 0.3 },
  { art: 'pot', x: -28, z: -4.6, size: 1.2, upright: true, lift: 0.3 },
  { art: 'pot', x: -28, z: 5.4, size: 1.2, upright: true, lift: 0.3 },
  // The quiet corner: a hot tub, a hammock and a sofa under the palms.
  { art: 'hottub', ...tub, size: 3.4, upright: true, lift: 0.3 },
  { art: 'sofa', x: -20.2, z: -11.6, size: 3.4, lift: 0.28 },
  { art: 'hammock', x: -20.4, z: -8.1, size: 3.6, lift: 0.3 },
  // The dance floor.
  { art: 'dj', x: 21.9, z: -5.6, size: 4.4, lift: 0.36 },
  { art: 'speaker', x: 17.6, z: -5.7, size: 1.5, lift: 0.5, live: 'speaker' },
  { art: 'speaker', x: 26.2, z: -5.7, size: 1.5, lift: 0.5, live: 'speaker' },
  { art: 'popcorn', x: 28, z: 5.2, size: 2.4, lift: 0.4 },
  // The play corner.
  { art: 'trampoline', ...spring, size: 3.9, upright: true, lift: 0.4, live: 'trampoline' },
  { art: 'sofa', x: 20.6, z: -11.8, size: 3.4, lift: 0.28 },
  { art: 'darts', x: 17.4, z: -9.4, size: 2, upright: true, lift: 0.1 },
  // The beach.
  { art: 'sandcastle', x: -7.4, z: 12.6, size: 3, upright: true, lift: 0.2 },
  { art: 'picnic', x: 5.2, z: 12.6, size: 2.7, upright: true, lift: 0.05 },
  { art: 'towel', x: -21, z: 12.2, size: 1.7, lift: 0.03 },
  { art: 'towel', x: -23.4, z: 11.6, size: 1.7, turn: 0.3, lift: 0.03 },
  { art: 'thatch', x: -22.4, z: 10.2, size: 3.2, upright: true, lift: 0.9, over: true },
  { art: 'surfboards', x: -10.4, z: 17.2, size: 2.6, lift: 0.1 },
  { art: 'icecream', x: 27.4, z: 12.4, size: 2.8, lift: 0.4 },
  { art: 'ball', x: 9.4, z: 13.4, size: 1, upright: true, lift: 0.24, live: 'ball' },
  { art: 'treasure', x: -26.6, z: 14.2, size: 1.7, lift: 0.25 },
  { art: 'crab', x: -11.8, z: 15.8, size: 0.8, upright: true, lift: 0.06, live: 'crab' },
  { art: 'crab', x: 17.6, z: 16.4, size: 0.8, upright: true, lift: 0.06, live: 'crab' },
  { art: 'crab', x: 3.6, z: 16.6, size: 0.7, upright: true, lift: 0.06, live: 'crab' },
  // The pier and the sea.
  { art: 'telescope', x: -3.4, z: 20.8, size: 2.5, upright: true, lift: 0.1 },
  { art: 'guestbook', x: 3.5, z: 20.9, size: 1.5, upright: true, lift: 0.3 },
  { art: 'boat', x: 6.8, z: 20.8, size: 2.9, lift: 0.1, live: 'boat' },
  { art: 'swan', x: -8.4, z: 21.2, size: 2.4, lift: 0.1, live: 'swan' },
  { art: 'turtle', x: 14, z: 21.4, size: 1.7, upright: false, lift: 0.02, live: 'turtle' },
  // Planting. Paths and gathering places stay clear.
  ...(
    [
      [-12.8, -7.4, 1.7], [12.8, -7.6, 1.7], [-4.6, -7.6, 1.3], [4.6, -7.6, 1.3], [-14, 9.4, 1.6], [14.4, 8.6, 1.7],
      [-24.6, -7.4, 1.5], [22.8, -8.8, 1.3], [-5.4, 9.4, 1.4], [5, 8.8, 1.3], [28.4, -7.8, 1.6], [-29.4, -1, 1.2],
    ] as const
  ).map(([x, z, size], i): Item<BeachArt> => ({ art: i % 3 === 1 ? 'monstera' : 'hibiscus', x, z, size, upright: true, lift: 0.24 })),
  ...(
    [
      [-19.6, -15.8, 2], [20, -14.6, 1.8], [-29.2, 6.8, 1.7], [29.8, -2, 1.6], [12.6, -18, 1.4], [-9, -18.2, 1.4],
    ] as const
  ).map(([x, z, size]): Item<BeachArt> => ({ art: 'palm-small', x, z, size: size * 1.5, upright: true, lift: 0.4 })),
  ...(
    [
      [-29.8, 3, 1.4, 'rocks'], [30, 3.6, 1.6, 'boulder'], [20.4, 17.6, 1.7, 'rocks'], [-19, 17, 1.5, 'boulder'],
      [3.4, -18.6, 1.4, 'rocks'], [-28, 16, 1.6, 'rocks'], [-17.6, 9.8, 1.2, 'tuft'], [8, 9.8, 1.1, 'tuft'],
      [17.4, 9.2, 1.2, 'tuft'], [-24.8, 8.6, 1.2, 'tuft'], [-10.8, 10.6, 1, 'tuft'], [25.6, 8, 1, 'tuft'],
    ] as const
  ).map(([x, z, size, art]): Item<BeachArt> => ({ art, x, z, size, upright: true, lift: 0.14 })),
  ...palms.map((p, i): Item<BeachArt> => ({ art: 'palm', ...p, turn: i * 1.3, upright: true, lift: 1.5, over: true })),
];

const spots: Spot[] = [
  { id: 'fire', name: 'Bonfire', action: 'Toast a marshmallow', ...middle, reach: 4.6, sign: { ...middle, w: 3, d: 3 } },
  { id: 'dance', name: 'Dance floor', action: 'Dance', x: 21.9, z: 0.6, reach: 4.6, sign: { x: 21.9, z: -5.6, w: 4.4, d: 2 } },
  { id: 'swim', name: 'Pool', x: -22, z: 0.4, reach: 5, sign: { x: -22, z: 0.4, w: 11.6, d: 9 } },
  { id: 'bar', name: 'Drinks bar', action: 'Mix a drink', x: -9.6, z: -9.6, reach: 2.6, sign: { x: -9.6, z: -10.9, w: 4.8, d: 1.8 } },
  { id: 'games', name: 'Games room', action: 'Play pool', x: 8, z: -12.7, reach: 2.2, sign: { x: 8.6, z: -14.4, w: 5, d: 2.6 } },
  { id: 'telescope', name: 'Telescope', action: 'See the whole island', x: 0.9, z: 20.8, reach: 4.6, sign: { x: -3.4, z: 20.8, w: 2.5, d: 2.5 } },
  { id: 'trampoline', name: 'Trampoline', ...spring, reach: 2, sign: { ...spring, w: 3.9, d: 3.9 } },
  { id: 'hottub', name: 'Hot tub', ...tub, reach: 2, sign: { ...tub, w: 3.4, d: 3.4 } },
  { id: 'ball', name: 'Beach ball', x: 9.4, z: 12, reach: 3, sign: { x: 9.4, z: 13.4, w: 1.4, d: 1.4 } },
  { id: 'pong', name: 'Beer pong', action: 'Play beer pong', x: 8.4, z: -9.2, reach: 2, sign: { x: 8.4, z: -10.9, w: 4.1, d: 1.7 } },
];

export const beachPlan: TopDownPlan<BeachArt> = {
  coast: land,
  areas: [
    { ground: 'sand', points: land },
    { ground: 'grass', points: lawn, rim: { colour: '#dcc98a', width: 0.34 } },
    { ground: 'stone', points: slab(terrace, 1.6), rim: { colour: '#e9d3ab', width: 0.22 } },
    { ground: 'stone', points: blob(middle, 6.4, 6.4), rim: { colour: '#e9d3ab', width: 0.22 } },
    { ground: 'stone', points: slab({ minX: -16, maxX: 16.4, minZ: -0.9, maxZ: 1.9 }, 0.6), rim: { colour: '#e9d3ab', width: 0.22 } },
    { ground: 'stone', points: slab({ minX: -1.4, maxX: 1.4, minZ: -9.4, maxZ: 12 }, 0.6), rim: { colour: '#e9d3ab', width: 0.22 } },
    { ground: 'deck', points: slab(house, 0.1), rim: { colour: '#b98a58', width: 0.2 } },
    { ground: 'deck', points: slab(club, 1), rim: { colour: '#a87848', width: 0.24 }, tint: '#e8b98a' },
    { ground: 'deck', points: slab(pier, 0.1), rim: { colour: '#a87848', width: 0.2 } },
    { ground: 'deck', points: slab(jetty, 0.3), rim: { colour: '#a87848', width: 0.2 } },
  ],
  pools: [{ points: water }, { points: blob(tub, 1.35, 1.35, { steps: 28 }), painted: true }],
  springs: [{ ...spring, r: 1.5 }],
  walls,
  dance: { rect: { minX: 17.4, minZ: -3.4, maxX: 26.4, maxZ: 4.6 }, tile: 1 },
  items,
  spots,
  finds: [
    { art: 'shell', x: -26, z: -15 },
    { art: 'starfish', x: 25.6, z: 15 },
    { art: 'shell', x: -13.2, z: 9.6 },
    { art: 'starfish', x: 13.4, z: -17.7 },
    { art: 'shell', x: 4, z: 22 },
    { art: 'starfish', x: -28.9, z: 8 },
    { art: 'shell', x: 28.7, z: -4.8 },
  ],
};
