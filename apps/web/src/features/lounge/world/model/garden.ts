import { blend, curve, fill, planZone, trail, type FloorPlan } from './floor-plan';
import { salon, type Obstacle } from './layout';

/**
 * Moonlit garden. A koi pond lies across the middle of the room, long on its west side and fed
 * by a stream from the north wall, so there is no straight walk from one end to the other. A
 * ring of decking stands in the pond around the moon lantern. Three ways lead off it: a bridge
 * east to the door, stepping stones west over the widest water, and dry banks north and south.
 * The north bank crosses the stream on a second bridge.
 *
 * Two places to talk sit off those routes: a bamboo nook against the north wall, and a pair of
 * benches on the south-west bank that look back over the water to the moon.
 */

export const moon = { x: 0, z: 0.5 };
/** The open water in the middle of the ring, and the ring's outer edge. */
export const ring = { inner: 1.35, outer: 3.3 };

const pond = blend(
  [
    [-0.4, 0.7, 4.3],
    [-6.3, 2.2, 2.7],
    [2.5, 4.1, 1.35],
    [-2.7, 4.3, 1.5],
    [-3.3, -4.4, 1.25],
    [-4.3, -6.3, 1],
    [-4.7, -8.2, 0.95],
    [-4.5, -10, 1],
    [-4.4, -11.6, 1.15],
  ],
  0.42,
);

/** Decking and stones over the water: the middle line of each, and how wide it is to walk on. */
export const crossings = {
  east: {
    line: [
      [3, 0.5],
      [5.4, 0.35],
    ],
    width: 2.2,
  },
  north: {
    line: [
      [-2.2, -6.5],
      [-6.6, -6.9],
    ],
    width: 2.1,
  },
  west: {
    line: [
      [-3, 1],
      [-6.2, 1.9],
      [-9.7, 1.2],
    ],
    width: 1.9,
  },
} as const;
const lines = Object.values(crossings).map(({ line, width }) => ({ far: trail(line), width }));

const way = (width: number, ...points: [number, number][]) => ({ line: curve(points), width });
export const paths = [
  // From the door to the ring.
  way(2.3, [18, 0.5], [14, 0.6], [10.6, -0.1], [7.8, 0.3], [4.9, 0.4]),
  // The north bank, over the stream and round to the stepping stones.
  way(1.6, [8.6, 0.1], [7, -2.7], [4.6, -4.7], [1, -5.4], [-2.6, -6.5]),
  way(1.6, [-6.2, -6.9], [-8.6, -4.8], [-10.2, -1.8], [-10.4, 1.2]),
  way(1.6, [-9.6, 1.3], [-12, 1.3], [-14.6, 1.3]),
  // The south bank.
  way(
    1.6,
    [8.6, 0.3],
    [7.5, 3.4],
    [5.2, 5.9],
    [1.4, 6.7],
    [-3, 6.9],
    [-7.4, 6.4],
    [-10.1, 4.2],
    [-10.4, 1.2],
  ),
  // Off the route, to the two nooks.
  way(1.2, [7, -2.7], [7.8, -5.4], [7.9, -8.2]),
  way(1.2, [-4.4, 6.9], [-5.2, 8.4]),
];

/** The stepping stones over the west water: large, close together and a little out of line. */
export const stones: readonly (readonly [number, number, number])[] = [
  [-3.55, 0.75, 0.62],
  [-4.35, 1.62, 0.6],
  [-5.25, 1.3, 0.64],
  [-6.05, 2.12, 0.66],
  [-6.95, 1.45, 0.6],
  [-7.7, 1.98, 0.62],
  [-8.55, 1.2, 0.64],
  [-9.35, 1.62, 0.55],
];

const onRing = (x: number, z: number) => {
  const far = Math.hypot(x - moon.x, z - moon.z);
  return far >= ring.inner && far <= ring.outer;
};

/** Metres to the bank: negative in the water, positive on land. Takes no account of decking. */
export const shore = pond;

/** Whether a point is over decking or a stepping stone. */
export const onDeck = (x: number, z: number) =>
  onRing(x, z) || lines.some(({ far, width }) => far(x, z) <= width / 2 && pond(x, z) < 0.5);

/** Metres inside the drawn edge of the decking and stones: positive on them, negative off them.
 * The gaps between stepping stones show water, though a walker's stride covers them. */
export function deckEdge(x: number, z: number) {
  const far = Math.hypot(x - moon.x, z - moon.z);
  let best = Math.min(far - ring.inner, ring.outer - far);
  for (const { line, width } of [crossings.east, crossings.north]) {
    // Square ends, sunk into the bank.
    const [[ax, az], [bx, bz]] = line;
    const length = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / length;
    const uz = (bz - az) / length;
    const along = (x - ax) * ux + (z - az) * uz;
    const across = Math.abs((z - az) * ux - (x - ax) * uz);
    best = Math.max(best, Math.min(width / 2 - across, along, length - along));
  }
  for (const [sx, sz, r] of stones) best = Math.max(best, r - Math.hypot(x - sx, z - sz));
  return best;
}

/** Whether what stands over the water here is stone rather than timber. */
export const isStone = (x: number, z: number) =>
  stones.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r + 0.3) &&
  Math.hypot(x - moon.x, z - moon.z) > ring.outer + 0.12;

/** Open water: where nobody can stand, and where a tap feeds the koi. */
export const isWater = (x: number, z: number) => pond(x, z) < 0 && !onDeck(x, z);

/** Rocks on the bank, with their size. Kept to the water's edge and out of every path. */
export const rocks: readonly (readonly [number, number, number])[] = [
  [-6.15, -10.7, 0.8],
  [-2.95, -10.9, 0.7],
  [-6.1, -9.1, 0.5],
  [-3.1, -9.2, 0.42],
  [4.45, -1.75, 0.5],
  [3.7, -2.75, 0.34],
  [4.75, 2.45, 0.46],
  [4.1, 4.7, 0.42],
  [-9.35, 3.6, 0.55],
  [-8.7, 4.65, 0.36],
  [-8.95, -0.35, 0.44],
  [-5.55, -1.5, 0.52],
  [-4.75, -3.1, 0.38],
  [-0.9, 5.85, 0.36],
  [-4.9, 5.4, 0.42],
];

/** Trunks of the larger trees, all at the edges so a crown never covers a table. */
export const trees: readonly (readonly [number, number, 'plum' | 'pine' | 'maple'])[] = [
  [-8.4, -10.7, 'pine'],
  [-0.9, -10.9, 'plum'],
  [-16.9, -2.6, 'pine'],
  [16.7, -11, 'plum'],
  [-16.6, 10.9, 'maple'],
  [6.9, 11.1, 'plum'],
  [16.8, 10.7, 'pine'],
];

/** Bamboo screens: the two sides of the north nook and the back of the south-west one. */
export const bamboo: readonly { x: number; z: number; w: number; d: number }[] = [
  { x: 5.3, z: -10.7, w: 0.5, d: 2.5 },
  { x: 10.45, z: -10.7, w: 0.5, d: 2.5 },
  { x: -5.5, z: 11.6, w: 5, d: 0.5 },
];

const solid: Obstacle[] = [
  // One circle holds the middle of the pond, as it does in every other room.
  { kind: 'circle', ...moon, r: ring.inner },
  ...fill(isWater, salon.bounds),
  ...rocks.map(([x, z, r]): Obstacle => ({ kind: 'circle', x, z, r: r * 0.8 })),
  ...trees.map(([x, z]): Obstacle => ({ kind: 'circle', x, z, r: 0.42 })),
  ...bamboo.map(({ x, z, w, d }): Obstacle => ({
    kind: 'rect',
    rect: { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 },
  })),
];

export const gardenPlan: FloorPlan = {
  id: 'garden',
  name: 'Moonlit garden',
  spawn: { x: 3.1, z: 0.5 },
  tables: {
    t3: { x: 13.2, z: -5.9 },
    t6: { x: 11.4, z: 7 },
    t2: { x: 1.9, z: -8.5 },
    t5: { x: 1.9, z: 9.2 },
    t1: { x: -12.6, z: -7.2 },
    t4: { x: -13, z: 7.4 },
  },
  benches: [
    { x: 7.9, z: -11.05, length: 3.9, facing: 'south' },
    { x: -5.4, z: 10.4, length: 4.2, facing: 'north' },
    { x: -8.7, z: 9.2, length: 3.4, facing: 'east' },
    { x: -16.7, z: 1.4, length: 4.4, facing: 'east' },
    { x: 6.35, z: -9.1, length: 2, facing: 'east' },
    { x: 9.45, z: -9.1, length: 2, facing: 'west' },
  ],
  stands: [
    { x: -10.6, z: -3.4 },
    { x: -2.1, z: -8.4 },
    { x: -1.2, z: 7.6 },
    { x: 16.4, z: -1.6 },
  ],
  lamps: [
    { x: 9, z: -1.5 },
    { x: 14.8, z: 2.3 },
    { x: 5.4, z: 1.95 },
    { x: -1.9, z: -5 },
    { x: -7.3, z: -8.4 },
    { x: -10, z: 2.9 },
    { x: 7.9, z: -7 },
    { x: -2.7, z: 9.1 },
    { x: 6.5, z: 7.3 },
  ],
  pad: 3,
  solid,
};

export const garden = planZone(gardenPlan);

export const KOI = 8;
/** The way round the pond that a fish can swim: how far the water reaches from its middle, by
 * angle, kept a body's length off the bank and then smoothed. */
const loop = (() => {
  const middle = { x: -1.9, z: 1.4 };
  const reach = Array.from({ length: 72 }, (_, i) => {
    const a = (i * Math.PI) / 36;
    let r = 0.5;
    while (
      r < 9 &&
      pond(middle.x + (r + 0.1) * Math.cos(a), middle.z + (r + 0.1) * Math.sin(a)) < -0.5
    )
      r += 0.1;
    return r;
  });
  const near = (list: number[], i: number, pick: (values: number[]) => number) =>
    pick(Array.from({ length: 9 }, (_, k) => list[(i + k + 68) % 72]));
  const inner = reach.map((_, i) => near(reach, i, (v) => Math.min(...v)));
  const smooth = inner.map((_, i) =>
    near(inner, i, (v) => v.reduce((n, r) => n + r, 0) / v.length),
  );
  return (angle: number, share: number) => {
    const at = ((((angle / Math.PI) * 36) % 72) + 72) % 72;
    const i = Math.floor(at);
    const r = share * (smooth[i] + (smooth[(i + 1) % 72] - smooth[i]) * (at - i));
    return { x: middle.x + r * Math.cos(angle), z: middle.z + r * Math.sin(angle) };
  };
})();
/**
 * Where each fish is and which way it swims. Three keep to the ring's pool. The rest go round
 * the pond, passing under the decking. Feeding (`amount`, 0 to 1) brings them all to the pool.
 */
export function koiAt(index: number, seconds: number, amount: number) {
  const place = (time: number) => {
    const a = time * (index < 3 ? 0.5 : 0.19 + 0.012 * index) + index * 2.17;
    const home =
      index < 3
        ? { x: 0.82 * Math.cos(a), z: 0.5 + 0.82 * Math.sin(a) }
        : loop(a, 0.72 + 0.04 * index);
    const b = time * 0.7 + (index * 2 * Math.PI) / KOI;
    const r = 0.42 + 0.3 * (index % 3) + 0.05 * Math.sin(time * 2 + index);
    return {
      x: home.x + (r * Math.cos(b) - home.x) * amount,
      z: home.z + (0.5 + r * Math.sin(b) - home.z) * amount,
    };
  };
  const here = place(seconds);
  const next = place(seconds + 0.05);
  return { ...here, heading: Math.atan2(next.z - here.z, next.x - here.x) };
}

/** What the small map draws: water as one outline-free shape, and the middle line of each path. */
export const gardenMap = {
  water: fill(isWater, salon.bounds)
    .map((o) => {
      if (o.kind !== 'rect') return '';
      const { minX, minZ, maxX, maxZ } = o.rect;
      return `M${minX} ${minZ}H${maxX}V${maxZ}H${minX}Z`;
    })
    .join(''),
  paths: paths.map(({ line, width }) => ({
    d: 'M' + line.map((at) => at.join(' ')).join('L'),
    width,
  })),
  crossings: Object.values(crossings).map(({ line, width }) => ({
    d: 'M' + line.map((at) => at.join(' ')).join('L'),
    width,
  })),
};
