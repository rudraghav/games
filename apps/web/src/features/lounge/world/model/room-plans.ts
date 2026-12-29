import { curve, planZone, type FloorPlan } from './floor-plan';
import { HEARTH_DEPTH, salon, type Obstacle, type Point, type Rect, type Zone } from './layout';

/**
 * Three rooms with a spatial idea each. They keep the salon's tables, seats, door and wall
 * fixtures (see `floor-plan.ts`); only where things stand is their own.
 *
 * Terrace: a wet open roof, and one dry shelter where three benches face a brazier.
 * Reef: six alcoves, each held by an arc of coral in its own colour and open to the pearl.
 * Stars: tables stand on the orbits of the brass orrery, like planets.
 */
const middle = { x: 0, z: 0.5 };
const block = ({ x, z, w, d }: { x: number; z: number; w: number; d: number }): Obstacle => ({
  kind: 'rect',
  rect: { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 },
});
const round = (value: number) => Number(value.toFixed(3));
/** What each of these rooms has in the middle, and against the north wall. */
const shared: Obstacle[] = [
  { kind: 'circle', ...middle, r: 1.35 },
  {
    kind: 'rect',
    rect: {
      minX: salon.nook.x - 2.65,
      maxX: salon.nook.x + 2.65,
      minZ: -12,
      maxZ: -12 + HEARTH_DEPTH,
    },
  },
];

// ---- Terrace

export const shelter: Rect = { minX: -17.6, maxX: -9.3, minZ: -5.3, maxZ: 6.3 };
export const shelterPosts: readonly Point[] = [
  { x: -17.2, z: -4.95 },
  { x: -9.7, z: -4.95 },
  { x: -17.2, z: 5.95 },
  { x: -9.7, z: 5.95 },
];
export const brazier = { x: -12.9, z: 0.5, r: 0.62 };
/** Where the timber deck along the north side meets the wet stone. */
export const deckEdgeZ = -3.4;
export const planters: readonly { x: number; z: number; w: number; d: number }[] = [
  { x: -9.4, z: 10, w: 0.9, d: 3.4 },
  { x: 7.4, z: 11.45, w: 3.4, d: 0.8 },
  { x: 8.7, z: -3.4, w: 2.6, d: 0.7 },
  { x: 0.2, z: -3.4, w: 2.6, d: 0.7 },
];
const terracePlan: FloorPlan = {
  id: 'terrace',
  name: 'Monsoon terrace',
  spawn: { x: 3.1, z: 0.5 },
  tables: {
    t3: { x: 13, z: -7.2 },
    t6: { x: 12.1, z: 7.2 },
    t2: { x: 4.6, z: -7.6 },
    t5: { x: 3.4, z: 7.8 },
    t1: { x: -4.7, z: -7.4 },
    t4: { x: -5.4, z: 7.6 },
  },
  benches: [
    { x: -16.4, z: 0.5, length: 5.4, facing: 'east' },
    { x: -13.2, z: -4, length: 4.6, facing: 'south' },
    { x: -13.2, z: 5, length: 4.6, facing: 'north' },
    { x: -10.6, z: -11.05, length: 4.2, facing: 'south' },
    { x: 8.8, z: -11.05, length: 2.3, facing: 'south' },
    { x: -1, z: 11.1, length: 2.4, facing: 'north' },
  ],
  stands: [
    { x: -7.6, z: 2.6 },
    { x: 7.6, z: -1.6 },
    { x: 7.6, z: 3.6 },
    { x: 15.8, z: -2.4 },
  ],
  lamps: [
    { x: -17.3, z: -11.3 },
    { x: 17.3, z: 11.3 },
    { x: -0.9, z: 4.3 },
    { x: 8.4, z: 9.6 },
    { x: -8.3, z: -5 },
    { x: 17.2, z: -9.6 },
  ],
  pad: 5,
  solid: [
    ...shared,
    { kind: 'circle', ...brazier },
    ...shelterPosts.map((p): Obstacle => ({ kind: 'circle', ...p, r: 0.18 })),
    ...planters.map(block),
  ],
};

// ---- Reef

export const alcoveInks = ['#ff8a70', '#b58cff', '#ffc25c', '#5fe0c8', '#ff7fb0', '#7fb4ff'];
const reefTables = {
  t3: { x: 12.7, z: -6.9 },
  t6: { x: 11, z: 7.7 },
  t2: { x: 3.4, z: -7.3 },
  t5: { x: 0.9, z: 7.9 },
  t1: { x: -7.4, z: -6.4 },
  t4: { x: -9.3, z: 6.6 },
};
/** Coral heads behind each table, seen from the middle of the room. `tall` is how high one can
 * grow without standing between either camera and the table. */
export const coral = Object.values(reefTables).flatMap(({ x, z }, alcove) => {
  const out = Math.atan2(z - middle.z, x - middle.x);
  return Array.from({ length: 8 }, (_, i) => {
    const a = out + ((i - 3.5) / 3.5) * 1.12;
    const far = 2.95 + 0.14 * Math.sin(i * 2.7 + alcove);
    const north = -Math.sin(a);
    const east = Math.cos(a);
    return {
      x: round(x + far * Math.cos(a)),
      z: round(z + far * Math.sin(a)),
      r: 0.34 + 0.07 * Math.cos(i * 1.9 + alcove),
      tall: north > 0.25 && east > -0.75 ? 1 : 0,
      alcove,
      kind: (i + alcove) % 3,
    };
  });
});
export const kelp: readonly Point[] = [
  { x: -17.2, z: -10.9 },
  { x: -16.2, z: -11.3 },
  { x: -14.9, z: -11.3 },
  { x: 16.9, z: -11.2 },
  { x: -17.3, z: 10.9 },
  { x: 17.1, z: -9.7 },
];
const reefPlan: FloorPlan = {
  id: 'reef',
  name: 'Coral club',
  spawn: { x: 3.1, z: 0.5 },
  tables: reefTables,
  benches: [
    { x: -16.6, z: -3.4, length: 4.2, facing: 'east' },
    { x: 7.9, z: -11.05, length: 3.6, facing: 'south' },
    { x: 5.9, z: 11.1, length: 3.6, facing: 'north' },
    { x: -16.6, z: 3, length: 4.2, facing: 'east' },
    { x: -11.6, z: -11.05, length: 2.4, facing: 'south' },
    { x: -4.4, z: 11.1, length: 2.4, facing: 'north' },
  ],
  stands: [
    { x: -6.4, z: 1.6 },
    { x: 7.2, z: -1.8 },
    { x: 5.8, z: 3.4 },
    { x: 15.8, z: -2.4 },
  ],
  lamps: [
    { x: -13.4, z: -0.2 },
    { x: 17.3, z: 11.3 },
    { x: -3.4, z: 3.9 },
    { x: 7.6, z: -4 },
    { x: -2.3, z: -3.4 },
    { x: 14.2, z: 3 },
  ],
  pad: 5,
  solid: [
    ...shared,
    ...coral.map(({ x, z, r }): Obstacle => ({ kind: 'circle', x, z, r })),
    ...kelp.map((p): Obstacle => ({ kind: 'circle', ...p, r: 0.3 })),
  ],
};
/** Pale sand from the door past the pearl, with a branch into every alcove. */
export const reefPaths = [
  curve([
    [18, 0.5],
    [12, 0.9],
    [6.5, 0],
    [2.4, 0.6],
  ]),
  curve([
    [-2.3, 0.8],
    [-7, 1.2],
    [-11, 0.2],
    [-14.4, 0.4],
  ]),
  ...Object.values(reefTables).map(({ x, z }) => {
    const long = Math.hypot(x, z - 0.5);
    const at = (d: number): [number, number] => [(x / long) * d, 0.5 + ((z - 0.5) / long) * d];
    return [at(2.2), at(long - 1.6)];
  }),
];

// ---- Observatory

export const orbits = [6.2, 10, 14.2] as const;
const on = (orbit: number, degrees: number) => {
  const a = (degrees * Math.PI) / 180;
  return {
    x: round(middle.x + orbits[orbit] * Math.cos(a)),
    z: round(middle.z + orbits[orbit] * Math.sin(a)),
  };
};
/** Small planets on stands. Each rides one of the painted orbits, clear of every table. */
export const planets = [
  { ...on(0, 158), ink: '#ff8f6b', r: 0.3, ring: false },
  { ...on(0, -38), ink: '#79e1dc', r: 0.34, ring: true },
  { ...on(1, -72), ink: '#ffcf70', r: 0.3, ring: false },
  { ...on(1, 100), ink: '#c48cff', r: 0.42, ring: true },
  { ...on(1, 172), ink: '#7fb4ff', r: 0.32, ring: false },
  { ...on(2, 26), ink: '#ff9db5', r: 0.36, ring: false },
  { ...on(2, -151), ink: '#f0b06a', r: 0.48, ring: true },
];
const starsPlan: FloorPlan = {
  id: 'stars',
  name: 'Starlight observatory',
  spawn: { x: 3.1, z: 0.5 },
  tables: {
    t3: { ...on(2, -30), turn: 0.3 },
    t6: { ...on(1, 38), turn: 0.6 },
    t2: { ...on(0, -98), turn: -0.14 },
    t5: { ...on(0, 78), turn: 0.2 },
    t1: { ...on(1, -148), turn: 0.55 },
    t4: { ...on(2, 152), turn: 0.46 },
  },
  benches: [
    { x: -16.7, z: 0.4, length: 5.4, facing: 'east' },
    { x: 6.6, z: -11.05, length: 4.2, facing: 'south' },
    { x: -6.8, z: -11.05, length: 4.2, facing: 'south' },
    { x: -4.6, z: 11.1, length: 4.2, facing: 'north' },
    { x: 13.2, z: 11.1, length: 2.4, facing: 'north' },
    { x: -13.6, z: -11.05, length: 2.4, facing: 'south' },
  ],
  stands: [
    { x: -3.6, z: 3.6 },
    { x: 2.6, z: -3.3 },
    { x: 11.6, z: -1.8 },
    { x: 15.8, z: -2.4 },
  ],
  lamps: [
    { x: -17.3, z: -11.3 },
    { x: 17.3, z: 11.3 },
    { x: 10.8, z: 2.9 },
    { x: 1.6, z: 11.2 },
    { x: -12.6, z: 3 },
    { x: 17.2, z: -10.6 },
  ],
  pad: 5.2,
  solid: [
    ...shared,
    ...planets.map(({ x, z, r }): Obstacle => ({ kind: 'circle', x, z, r: Math.max(0.3, r) })),
  ],
};

export const roomPlans = { terrace: terracePlan, reef: reefPlan, stars: starsPlan };
export type PlannedRoom = keyof typeof roomPlans;
export const isPlanned = (id: string): id is PlannedRoom => Object.hasOwn(roomPlans, id);
export const plannedZones: Record<PlannedRoom, Zone> = {
  terrace: planZone(terracePlan),
  reef: planZone(reefPlan),
  stars: planZone(starsPlan),
};

/** What the small map draws under the tables, in world units: an outline and how wide it is. */
export interface MapMark {
  d: string;
  ink: string;
  width: number;
}
const ringPath = (r: number) =>
  `M${middle.x - r} ${middle.z}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const boxPath = ({ minX, minZ, maxX, maxZ }: Rect) => `M${minX} ${minZ}H${maxX}V${maxZ}H${minX}Z`;
export const roomMaps: Partial<Record<string, MapMark[]>> = {
  terrace: [
    { d: `M-18 -7.7H18`, ink: '#7a4a38', width: 8.6 },
    { d: boxPath(shelter), ink: '#e0a765', width: 0.7 },
    { d: `M-9.3 .5H18`, ink: '#8b8794', width: 2 },
  ],
  reef: [
    ...reefPaths.map((line) => ({
      d: 'M' + line.map((p) => p.map(round).join(' ')).join('L'),
      ink: '#8fd0bd',
      width: 1.5,
    })),
    ...alcoveInks.map((ink, i) => ({
      d:
        'M' +
        coral
          .filter((c) => c.alcove === i)
          .map(({ x, z }) => `${x} ${z}`)
          .join('L'),
      ink,
      width: 0.9,
    })),
  ],
  stars: orbits.map((r) => ({ d: ringPath(r), ink: '#d79a55', width: 0.3 })),
};
