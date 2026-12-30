import { fair, fairShapes } from '../../model/fair';
import { slab, type Item, type TopDownPlan } from '../../model/top-down';
import { middle } from '../../model/top-down-zone';
import type { props } from '../art/fair';

type Art = keyof typeof props;
const { carousel, teacups, park, plaza, rink, streets, dance, pond, castle, fire, teller, stalls, row, trees, posts, railing } =
  fairShapes;

const cushions = ['cushion-violet', 'cushion-mustard', 'cushion-midnight'] as const;
const tops: Record<string, Art> = {
  t3: 'table-barrel',
  t6: 'table-cards',
  t2: 'table-cards',
  t5: 'table-barrel',
  t1: 'table-cards',
  t4: 'table-barrel',
};
const benches = [
  [-7.7, -4.2, Math.PI / 2], [7.7, -4.2, -Math.PI / 2], [-7.7, 5.2, Math.PI / 2], [7.7, 5.2, -Math.PI / 2], [-14.9, 13, -Math.PI / 2],
] as const;

const items: Item<Art>[] = [
  ...fair.zone().spots.flatMap((s, i): Item<Art>[] => [
    { art: 'rug-stars', x: s.x, z: s.z, size: 5.9, upright: true, lift: 0.03 },
    { art: tops[s.id], x: s.x, z: s.z, size: 2.5, upright: true, lift: 0.34 },
    ...s.seats.map((p, j): Item<Art> => ({ art: cushions[(i + j) % 3], ...p, size: 1.24, upright: true, lift: 0.12 })),
  ]),
  // The rides.
  { art: 'carousel', ...middle, size: carousel.r * 2, upright: true, lift: 0.3, live: 'ride' },
  { art: 'teacups', x: teacups.x, z: teacups.z, size: teacups.r * 2 + 0.3, upright: true, lift: 0.3, live: 'ride' },
  { art: 'castle', ...castle, size: 4.6, lift: 0.5, live: 'trampoline' },
  { art: 'car-coral', x: 26.4, z: -2.6, size: 2, turn: 0.4, lift: 0.24, live: 'car' },
  { art: 'car-teal', x: 25.6, z: 4.8, size: 2, turn: 2, lift: 0.24, live: 'car' },
  { art: 'car-mustard', x: 20.2, z: 5.2, size: 2, turn: -1, lift: 0.24, live: 'car' },
  // The stage, with its decks at the front.
  { art: 'stage', x: 0, z: -17.6, size: 9.6, lift: 0.5 },
  { art: 'dj', x: 0, z: -15.7, size: 3.6, lift: 0.3 },
  { art: 'speaker', x: -6.1, z: -15.4, size: 1.6, lift: 0.5, live: 'speaker' },
  { art: 'speaker', x: 6.1, z: -15.4, size: 1.6, lift: 0.5, live: 'speaker' },
  // Food on the left, games on the right.
  { art: 'stall-tacos', x: stalls.tacos, z: row, size: 5.2, lift: 0.6 },
  { art: 'stall-drinks', x: stalls.drinks, z: row, size: 5.2, lift: 0.6 },
  { art: 'stall-sweets', x: stalls.sweets, z: row, size: 5.2, lift: 0.6 },
  { art: 'stall-darts', x: stalls.darts, z: row, size: 5.2, lift: 0.6 },
  { art: 'stall-cups', x: stalls.cups, z: row, size: 5.2, lift: 0.6 },
  { art: 'flip', x: 24, z: row, size: 4.1, lift: 0.36 },
  { art: 'balloons', x: 14.3, z: -16.4, size: 1.8, upright: true, lift: 1.1, live: 'sway' },
  { art: 'balloons', x: -21, z: -16.4, size: 1.8, upright: true, lift: 1.1, live: 'sway' },
  { art: 'teddy', x: 27.6, z: -13.8, size: 2.2, upright: true, lift: 0.4 },
  { art: 'popcorn', x: -29, z: -12.6, size: 2, lift: 0.4 },
  // The pond.
  { art: 'duck', x: -23.4, z: 11.2, size: 1.1, upright: true, lift: 0.08, live: 'float' },
  { art: 'duck', x: -20.4, z: 13.2, size: 1, upright: true, lift: 0.08, live: 'float' },
  { art: 'duck', x: -19.2, z: 10.8, size: 0.9, upright: true, lift: 0.08, live: 'float' },
  { art: 'duck', x: -24.6, z: 13, size: 0.8, upright: true, lift: 0.08, live: 'float' },
  // The fire drum, with straw to sit on.
  { art: 'fire-drum', ...fire, size: 2.1, upright: true, lift: 0.3, live: 'fire' },
  { art: 'straw', x: 22.8, z: 17.6, size: 3.2, lift: 0.3 },
  { art: 'straw', x: 26.4, z: 14.2, size: 2, turn: Math.PI / 2, lift: 0.3 },
  { art: 'straw', x: 19.4, z: 14.4, size: 2, turn: Math.PI / 2, lift: 0.3 },
  // By the gate.
  { art: 'arcade', x: -4, z: 18.7, size: 1.6, lift: 0.4 },
  { art: 'guestbook', x: 3.6, z: 20.6, size: 1.5, upright: true, lift: 0.3 },
  { art: 'ticket-booth', x: 6.4, z: 20.4, size: 2.8, upright: true, lift: 0.7 },
  { art: 'barrow', x: 9.4, z: 10.6, size: 2.6, lift: 0.3 },
  { art: 'fireworks', x: 5, z: -12.9, size: 1.3, lift: 0.2 },
  ...benches.map(([x, z, turn]): Item<Art> => ({ art: 'park-bench', x, z, size: 3.4, turn, lift: 0.24 })),
  // Pigeons that walk about, and run from your feet.
  { art: 'pigeon', x: -4.2, z: 11, size: 0.8, upright: true, lift: 0.1, live: 'crab' },
  { art: 'pigeon', x: 3.6, z: 9.8, size: 0.7, upright: true, lift: 0.1, live: 'crab' },
  { art: 'pigeon', x: -15.4, z: -10.8, size: 0.8, upright: true, lift: 0.1, live: 'crab' },
  // Planting. The hedge marks the edge of the park.
  ...(
    [
      [-28.6, 3.4, 1.8], [-18, 7.6, 1.7], [-26.4, 16.4, 1.8], [-13, 11, 1.4], [12, 11.6, 1.4], [18, 10.2, 1.7],
      [26.6, 10.2, 1.8], [15.4, -8.2, 1.4], [-20.4, -8, 1.4], [-4.4, 13.2, 1.3], [4.4, 13, 1.3], [28.4, 19.4, 1.7],
      [-11.6, 19.2, 1.6], [12.4, 19.4, 1.6], [-29.4, -2.6, 1.6], [-9.6, 1.9 + 9.2, 1.2], [9.6, -8, 1.2], [-9.2, -8, 1.2],
    ] as const
  ).map(([x, z, size]): Item<Art> => ({ art: 'bush', x, z, size, upright: true, lift: 0.24 })),
  ...posts.map((p): Item<Art> => ({ art: 'street-lamp', ...p, size: 1, upright: true, lift: 0.9 })),
  { art: 'teller', ...teller, size: 5, upright: true, lift: 0.8, over: true },
  ...trees.map((p, i): Item<Art> => ({ art: 'tree', ...p, turn: i * 1.7, upright: true, lift: 1.3, over: true })),
  // Beyond the hedge nobody walks: only more trees.
  ...Array.from({ length: 30 }, (_, i): Item<Art> => {
    const a = (i / 30) * Math.PI * 2 + 0.1;
    const reach = (Math.abs(Math.cos(a) / 34.6) ** 4 + Math.abs(Math.sin(a) / 25.4) ** 4) ** -0.25;
    return { art: 'tree', x: Math.cos(a) * reach + Math.sin(i * 7) * 0.8, z: 0.4 + Math.sin(a) * reach + Math.cos(i * 5) * 0.6, size: 5.4 + 1.3 * Math.sin(i * 3.1), turn: i * 2.1, upright: true, lift: 1.2, over: true };
  }).filter((tree) => Math.abs(tree.x) > 4 || tree.z < 0),
];

const kerb = { colour: '#c9a27c', width: 0.24 };
export const plan: TopDownPlan<Art> = {
  beyond: { ground: 'grass', tint: '#9dbd96' },
  areas: [
    { ground: 'grass', points: park, tint: '#cfe6c8' },
    ...streets.map((rect) => ({ ground: 'cobble' as const, points: slab(rect, 0.8), rim: kerb })),
    { ground: 'cobble', points: plaza, rim: kerb },
    { ground: 'cobble', points: slab({ minX: teacups.x - 4, maxX: teacups.x + 4, minZ: teacups.z - 4, maxZ: teacups.z + 4 }, 3.9), rim: kerb },
    { ground: 'cobble', points: slab({ minX: 18.4, maxX: 27.4, minZ: 11, maxZ: 18.8 }, 3), rim: kerb },
    { ground: 'deck', points: slab(rink, 0.4), rim: { colour: '#e9c46a', width: 0.26 }, tint: '#8f86b8' },
  ],
  pools: [{ points: pond }],
  springs: [{ ...castle, r: 1.7 }],
  walls: railing,
  dance: { rect: dance, tile: 1 },
  items,
  finds: [
    { art: 'ticket', x: -29.2, z: -10.6 },
    { art: 'ticket', x: -26, z: 7.4 },
    { art: 'ticket', x: teller.x, z: teller.z + 1.3 },
    { art: 'ticket', x: 28.2, z: 6 },
    { art: 'ticket', x: 8.6, z: -16.2 },
    { art: 'ticket', x: -16.6, z: 16.6 },
    { art: 'ticket', x: 28.2, z: -7.4 },
  ],
  evening: {
    shade: '#5a5f9e',
    lamps: [
      { ...middle, r: 11.5, colour: '#ffdca0', strength: 1 },
      ...posts.map((p) => ({ ...p, r: 5.6, colour: '#ffcf87', strength: 0.95 })),
      ...Object.values(stalls).map((x) => ({ x, z: row + 1.4, r: 5, colour: '#ffd899', strength: 1 })),
      { x: 24, z: row + 1, r: 4.4, colour: '#ffd899', strength: 0.95 },
      { x: 0, z: -14, r: 8.6, colour: '#e9c8ff', strength: 1 },
      { x: 23.1, z: 1, r: 8.4, colour: '#c9dcff', strength: 1 },
      { x: 23.1, z: 1, r: 12, colour: '#c9dcff', strength: 0.4 },
      { x: teacups.x, z: teacups.z, r: 5.6, colour: '#ffe0b0', strength: 1 },
      { ...castle, r: 4.6, colour: '#ffd9a0', strength: 0.95 },
      { x: -21.6, z: 12, r: 7, colour: '#a9e4ff', strength: 0.85 },
      { ...fire, r: 6.6, colour: '#ffb066', strength: 1 },
      { x: 0, z: 20.6, r: 7.4, colour: '#ffd899', strength: 0.95 },
      ...fair.zone().spots.map((s) => ({ x: s.x, z: s.z, r: 5.4, colour: '#ffdba6', strength: 0.9 })),
    ],
    strings: [
      [[-6.36, -5.86], [0, -8.2], [6.36, -5.86]],
      [[6.36, -5.86], [9.9, 0.5], [6.36, 6.86]],
      [[6.36, 6.86], [0, 9.8], [-6.36, 6.86]],
      [[-6.36, 6.86], [-9.9, 0.5], [-6.36, -5.86]],
      [[-29, -8.8], [-20, -8.2], [-9.4, -9]],
      [[9.4, -9], [19, -8.2], [28.4, -8.8]],
      [[-2.7, 19], [-3.2, 12.4], [-6.36, 6.86]],
      [[6.36, 6.86], [3.8, 8.6], [2.7, 12]],
      [[2.7, 12], [2.4, 16.6], [2.7, 20.4]],
    ],
  },
};
