import { beach, beachShapes } from '../../model/beach';
import { blob, slab, type Item, type TopDownPlan } from '../../model/top-down';
import { middle } from '../../model/top-down-zone';
import type { props } from '../art/beach';

type Art = keyof typeof props;
const { land, lawn, house, terrace, club, pier, jetty, water, tub, spring, walls, palms } = beachShapes;
const cushions = ['cushion-coral', 'cushion-teal', 'cushion-mustard'] as const;
const tops: Record<string, Art> = {
  t3: 'table-teak',
  t6: 'table-board',
  t2: 'table-bamboo',
  t5: 'table-teak',
  t1: 'table-bamboo',
  t4: 'table-board',
};

const loungers = [-4.2, -1.2, 1.8, 4.8].map((z): Item<Art> => ({
  art: 'lounger', x: -15.9, z, size: 1.72, turn: Math.PI * 0.68, lift: 0.18,
}));

const items: Item<Art>[] = [
  // Under the tables, then the tables and their cushions.
  ...beach.zone().spots.flatMap((s, i): Item<Art>[] => [
    { art: 'rug', x: s.x, z: s.z, size: 5.9, upright: true, lift: 0.03 },
    { art: tops[s.id], x: s.x, z: s.z, size: 2.5, upright: true, lift: 0.34 },
    ...s.seats.map((p, j): Item<Art> => ({ art: cushions[(i + j) % 3], ...p, size: 1.24, upright: true, lift: 0.12 })),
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
  ).map(([x, z, size], i): Item<Art> => ({ art: i % 3 === 1 ? 'monstera' : 'hibiscus', x, z, size, upright: true, lift: 0.24 })),
  ...(
    [
      [-19.6, -15.8, 2], [20, -14.6, 1.8], [-29.2, 6.8, 1.7], [29.8, -2, 1.6], [12.6, -18, 1.4], [-9, -18.2, 1.4],
    ] as const
  ).map(([x, z, size]): Item<Art> => ({ art: 'palm-small', x, z, size: size * 1.5, upright: true, lift: 0.4 })),
  ...(
    [
      [-29.8, 3, 1.4, 'rocks'], [30, 3.6, 1.6, 'boulder'], [20.4, 17.6, 1.7, 'rocks'], [-19, 17, 1.5, 'boulder'],
      [3.4, -18.6, 1.4, 'rocks'], [-28, 16, 1.6, 'rocks'], [-17.6, 9.8, 1.2, 'tuft'], [8, 9.8, 1.1, 'tuft'],
      [17.4, 9.2, 1.2, 'tuft'], [-24.8, 8.6, 1.2, 'tuft'], [-10.8, 10.6, 1, 'tuft'], [25.6, 8, 1, 'tuft'],
    ] as const
  ).map(([x, z, size, art]): Item<Art> => ({ art, x, z, size, upright: true, lift: 0.14 })),
  ...palms.map((p, i): Item<Art> => ({ art: 'palm', ...p, turn: i * 1.3, upright: true, lift: 1.5, over: true })),
];

export const plan: TopDownPlan<Art> = {
  beyond: 'sea',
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
