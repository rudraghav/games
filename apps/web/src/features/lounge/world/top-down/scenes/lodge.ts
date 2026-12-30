import { lodge, lodgeShapes } from '../../model/lodge';
import { blob, slab, type Item, type TopDownPlan } from '../../model/top-down';
import { middle } from '../../model/top-down-zone';
import type { props } from '../art/lodge';

type Art = keyof typeof props;
const { clearing, plaza, house, lake, spring, igloo, fort, club, station, paths, walls, pines, lanterns } = lodgeShapes;

const cushions = ['cushion-tartan', 'cushion-forest', 'cushion-cream'] as const;
const tops: Record<string, Art> = {
  t3: 'table-cocoa',
  t6: 'table-draughts',
  t2: 'table-fondue',
  t5: 'table-cocoa',
  t1: 'table-draughts',
  t4: 'table-fondue',
};

const items: Item<Art>[] = [
  ...lodge.zone().spots.flatMap((s, i): Item<Art>[] => [
    { art: 'rug-nordic', x: s.x, z: s.z, size: 5.9, upright: true, lift: 0.03 },
    { art: tops[s.id], x: s.x, z: s.z, size: 2.5, upright: true, lift: 0.34 },
    ...s.seats.map((p, j): Item<Art> => ({ art: cushions[(i + j) % 3], ...p, size: 1.24, upright: true, lift: 0.12 })),
  ]),
  // The tree in the middle, with a log seat each side.
  { art: 'tree-lit', ...middle, size: 4.5, upright: true, lift: 1, live: 'tree' },
  { art: 'log-fur', x: -5, z: -3.9, size: 3.6, turn: -Math.PI / 2, lift: 0.24 },
  { art: 'log-fur', x: 5, z: -3.9, size: 3.6, turn: Math.PI / 2, lift: 0.24 },
  { art: 'log-fur', x: -26.9, z: -4.4, size: 3, turn: -Math.PI / 2, lift: 0.24 },
  { art: 'log-fur', x: 13.1, z: 3.8, size: 3, turn: -Math.PI / 2, lift: 0.24 },
  // The lodge. It has no roof.
  { art: 'fireplace', x: 0, z: -16.6, size: 4, lift: 0.2, live: 'fire' },
  { art: 'sheepskin', x: 0, z: -14, size: 2.5, upright: true, lift: 0.04 },
  { art: 'sofa-leather', x: -2.9, z: -12.2, size: 4.2, turn: Math.PI, lift: 0.28 },
  { art: 'sofa-leather', x: 2.9, z: -12.2, size: 4.2, turn: Math.PI, lift: 0.28 },
  { art: 'pool', x: -9, z: -13.6, size: 4.4, lift: 0.36 },
  { art: 'darts', x: -14.6, z: -16.2, size: 2, lift: 0.1 },
  { art: 'cocoa-bar', x: 8.6, z: -12.6, size: 4.8, lift: 0.36 },
  { art: 'arcade', x: 11.8, z: -15.9, size: 1.6, lift: 0.4 },
  { art: 'presents', x: 4, z: -16.6, size: 1.7, upright: true, lift: 0.24 },
  { art: 'cat', x: 1.7, z: -14.9, size: 1.2, upright: true, lift: 0.1, live: 'cat' },
  { art: 'skis', x: -16, z: -8.4, size: 2, lift: 0.14 },
  { art: 'firewood', x: 11.6, z: -8.3, size: 2.2, lift: 0.3 },
  // The lake.
  { art: 'goal', x: 22.6, z: -6.6, size: 3, lift: 0.24 },
  { art: 'goal', x: 22.6, z: 8.6, size: 3, turn: Math.PI, lift: 0.24 },
  { art: 'puck', x: 22.6, z: 1, size: 0.8, upright: true, lift: 0.08, live: 'puck' },
  { art: 'fishing', x: 28.2, z: 6.4, size: 2.7, upright: true, lift: 0.04 },
  { art: 'ice-swan', x: 14.4, z: 10.2, size: 2.4, lift: 0.4 },
  { art: 'skates', x: 13, z: -2, size: 0.9, turn: 0.4, lift: 0.1 },
  // The hot spring, the igloo and the snow fort.
  { art: 'hot-spring', ...spring, size: 6.4, upright: true, lift: 0.2 },
  { art: 'sheepskin', x: igloo.x, z: igloo.z + 0.1, size: 2.7, upright: true, lift: 0.03 },
  { art: 'snow-fort', x: fort.x, z: fort.z - 0.1, size: 4.1, lift: 0.4 },
  { art: 'penguin', x: -27.6, z: 9.6, size: 1, upright: true, lift: 0.14, live: 'crab' },
  { art: 'penguin', x: -25.4, z: 11, size: 0.9, upright: true, lift: 0.14, live: 'crab' },
  { art: 'penguin', x: -20, z: 9.8, size: 0.8, upright: true, lift: 0.14, live: 'crab' },
  { art: 'snowball', x: -12, z: 11, size: 1.9, upright: true, lift: 0.4, live: 'boulder' },
  { art: 'tube', x: -16.4, z: 16.4, size: 1.8, upright: true, lift: 0.2, live: 'tube' },
  { art: 'tube', x: -19.8, z: 14.6, size: 1.8, upright: true, lift: 0.2, live: 'tube' },
  { art: 'sled', x: -12.8, z: 15.6, size: 1.5, turn: 0.5, lift: 0.2 },
  { art: 'snowman', x: -5.9, z: 10.6, size: 2, upright: true, lift: 0.5 },
  // The dance floor.
  { art: 'dj', x: 21.4, z: 13.4, size: 4.4, lift: 0.36 },
  { art: 'speaker', x: 17.2, z: 13.3, size: 1.5, lift: 0.5, live: 'speaker' },
  { art: 'speaker', x: 25.6, z: 13.3, size: 1.5, lift: 0.5, live: 'speaker' },
  // The cable car station.
  { art: 'gondola', x: -3.4, z: 20.6, size: 2.9, lift: 0.7 },
  { art: 'guestbook', x: 3.4, z: 19.2, size: 1.5, upright: true, lift: 0.3 },
  ...lanterns.map((p): Item<Art> => ({ art: 'lantern-iron', ...p, size: 0.95, upright: true, lift: 0.4 })),
  ...(
    [
      [-28.4, -9.4, 1.8, 'snow-rocks'], [16.8, -10.6, 1.9, 'snow-rocks'], [28.6, 17.6, 2, 'snow-rocks'], [-17, 7, 1.5, 'snow-rocks'],
      [11.4, 18.4, 1.7, 'snow-rocks'], [-9.6, 19.4, 1.5, 'snow-rocks'], [-13.6, -7.4, 1.5, 'pine-small'], [6.6, 14.8 + 3, 1.6, 'pine-small'],
      [-28.4, 15.8, 1.7, 'pine-small'], [13.4, 7, 1.4, 'pine-small'], [-5, 7.8 + 0.4, 1.3, 'pine-small'], [27.6, -13.4, 1.7, 'pine-small'],
      [-18.8, 1.9 + 1.8, 1.4, 'pine-small'], [-15.4, -3.2, 1.3, 'pine-small'],
    ] as const
  ).map(([x, z, size, art]): Item<Art> => ({ art, x, z, size, upright: true, lift: 0.24 })),
  { art: 'igloo', ...igloo, size: 4.7, lift: 0.7, over: true },
  ...pines.map((p, i): Item<Art> => ({ art: 'pine', ...p, turn: i * 1.7, upright: true, lift: 1.4, over: true })),
  // Beyond the clearing nobody walks: only more pines.
  ...Array.from({ length: 34 }, (_, i): Item<Art> => {
    const a = (i / 34) * Math.PI * 2 + 0.07;
    const reach = (Math.abs(Math.cos(a) / 34.4) ** 4 + Math.abs(Math.sin(a) / 25.2) ** 4) ** -0.25;
    return { art: 'pine', x: Math.cos(a) * reach + Math.sin(i * 7) * 0.8, z: 0.4 + Math.sin(a) * reach + Math.cos(i * 5) * 0.6, size: 5.6 + 1.2 * Math.sin(i * 3.1), turn: i * 2.1, upright: true, lift: 1.3, over: true };
  }).filter((tree) => Math.abs(tree.x) > 6.5 || tree.z < 0),
];

const plank = { colour: '#8a5f3c', width: 0.22 };
export const plan: TopDownPlan<Art> = {
  beyond: { ground: 'snow', tint: '#dfe8f8' },
  areas: [
    { ground: 'snow', points: clearing },
    ...paths.map((rect) => ({ ground: 'snow' as const, points: slab(rect, 1), worn: '#7f93c8' })),
    { ground: 'stone', points: plaza, rim: { colour: '#c7c3cf', width: 0.24 }, tint: '#e4deea' },
    { ground: 'ice', points: lake, rim: { colour: '#ffffff', width: 0.55 } },
    { ground: 'deck', points: slab(house, 0.1), rim: plank, tint: '#e8c39c' },
    { ground: 'deck', points: slab(club, 0.8), rim: plank, tint: '#d9ac86' },
    { ground: 'deck', points: slab(station, 0.3), rim: plank, tint: '#e0b891' },
  ],
  pools: [{ points: blob(spring, 2.1, 1.9, { steps: 32 }), painted: true }],
  springs: [],
  walls,
  dance: { rect: { minX: 17.4, minZ: 15, maxX: 25.4, maxZ: 20 }, tile: 1 },
  items,
  finds: [
    { art: 'mitten', x: -28.6, z: -7 },
    { art: 'snowflake', x: igloo.x, z: igloo.z + 0.4 },
    { art: 'mitten', x: 29, z: -2.6 },
    { art: 'snowflake', x: -13, z: -11.4 },
    { art: 'mitten', x: fort.x, z: fort.z + 0.5 },
    { art: 'snowflake', x: 20.4, z: -12.4 },
    { art: 'mitten', x: 26.6, z: 19.4 },
  ],
  snowfall: true,
  goals: [
    { minX: 21.5, maxX: 23.7, minZ: -6.2, maxZ: -5.2 },
    { minX: 21.5, maxX: 23.7, minZ: 7.2, maxZ: 8.2 },
  ],
  evening: {
    shade: '#8f9bd6',
    lamps: [
      { ...middle, r: 9.4, colour: '#ffe2b0', strength: 1 },
      { x: 0, z: -13.6, r: 8, colour: '#ffcf96', strength: 1 },
      { x: -10.8, z: -13.6, r: 7, colour: '#ffd9a6', strength: 1 },
      { x: 9.4, z: -13.6, r: 6.4, colour: '#ffd9a6', strength: 1 },
      ...lanterns.map((p) => ({ ...p, r: 4.8, colour: '#ffd08a', strength: 0.9 })),
      { x: 22.6, z: 1, r: 10.6, colour: '#eef6ff', strength: 0.8 },
      { x: 21.4, z: 16.8, r: 7.4, colour: '#ead2ff', strength: 1 },
      { ...spring, r: 5.4, colour: '#c8fff4', strength: 0.9 },
      { ...igloo, r: 4.4, colour: '#d8ecff', strength: 0.8 },
      { x: 0, z: 20, r: 6.4, colour: '#ffd9a6', strength: 0.95 },
      ...lodge.zone().spots.map((s) => ({ x: s.x, z: s.z, r: 5, colour: '#ffe6bd', strength: 0.85 })),
    ],
    strings: [
      [[-5.2, 4.6], [0, 6.2], [5.2, 4.6]],
      [[-2.4, -7.6], [-8, -8.6], [-14, -8.9]],
      [[2.4, -7.6], [7, -8.6], [12, -8.9]],
      [[15.6, 12.4], [21.4, 11.9], [27.2, 12.4]],
    ],
  },
};
