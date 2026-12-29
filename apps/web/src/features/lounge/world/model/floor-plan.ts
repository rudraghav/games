import {
  SEAT_DISTANCE,
  TABLE_RADIUS,
  salon,
  type Anchor,
  type Diwan,
  type Obstacle,
  type Point,
  type Prop,
  type Rect,
  type TableSpot,
  type Zone,
} from './layout';

/**
 * Give a destination its own floor plan without giving it different tables. A plan says where
 * things stand. The table ids, their order, the number of seats, the bench and standing-spot
 * ids, the door and the three fixtures on the east wall all come from the salon, so a guest's
 * saved seat, an invitation or a listed game means the same place in every version.
 *
 * Everything is derived from one plan: what blocks a walk, where people sit, what is drawn,
 * where a tap lands and what the small map shows.
 */

/** Where one of the salon's tables stands here. `turn` rotates its ring of seats. */
export interface Place extends Point {
  turn?: number;
}

export type Facing = 'north' | 'east' | 'south' | 'west';

/** A bench: `x`, `z` is the middle of its seat, `length` runs along it. */
export interface Bench extends Point {
  length: number;
  facing: Facing;
}

export interface FloorPlan {
  id: string;
  name: string;
  spawn: Point;
  tables: Record<string, Place>;
  /** In the salon's bench order: four with three places each, then two with two each. */
  benches: readonly Bench[];
  /** In the salon's order: four standing spots. */
  stands: readonly Point[];
  lamps: readonly Point[];
  /** The stone or timber ring under each table, across. */
  pad: number;
  /** Anything else that stands in the way: water, rocks, trunks, screens. */
  solid: readonly Obstacle[];
}

/** How deep a bench is, front to back. */
export const BENCH_DEPTH = 1.5;
/** Sitters rest this far in front of a north or south bench until they sit (see `sitting.ts`). */
const FRONT = 0.45;

const angleOf: Record<Facing, number> = {
  north: -Math.PI / 2,
  east: 0,
  south: Math.PI / 2,
  west: Math.PI,
};
const round = (value: number) => Number(value.toFixed(3));

export function benchRect({ x, z, length, facing }: Bench): Rect {
  const along = facing === 'north' || facing === 'south';
  const w = (along ? length : BENCH_DEPTH) / 2;
  const d = (along ? BENCH_DEPTH : length) / 2;
  return { minX: x - w, maxX: x + w, minZ: z - d, maxZ: z + d };
}

/** The part of a bench nobody can stand in. People sit on a side-facing bench without the shift
 * that north and south benches get, so its seat stays open and only its back is solid. */
function benchObstacle(bench: Bench): Obstacle {
  const rect = benchRect(bench);
  if (bench.facing === 'east') rect.maxX = bench.x - BENCH_DEPTH / 2 + 0.3;
  if (bench.facing === 'west') rect.minX = bench.x + BENCH_DEPTH / 2 - 0.3;
  return { kind: 'rect', rect };
}

function benchAnchors(bench: Bench, index: number, count: number): Anchor[] {
  const facing = angleOf[bench.facing];
  const pitch = Math.min(1.8, bench.length / count);
  return Array.from({ length: count }, (_, i) => {
    const along = (i - (count - 1) / 2) * pitch;
    const side = bench.facing === 'east' || bench.facing === 'west';
    const front = (bench.facing === 'south' ? 1 : -1) * (BENCH_DEPTH / 2 + FRONT);
    return {
      id: `diwan:${index}:${i}`,
      kind: 'diwan',
      x: round(side ? bench.x + 0.18 * Math.cos(facing) : bench.x + along),
      z: round(side ? bench.z + along : bench.z + front),
      facing,
      spot: null,
    };
  });
}

/** The salon's own wall fixtures: the jukebox, the arcade cabinet and the guestbook's stand. */
function wallFixtures() {
  return salon.obstacles.filter((o) => o.kind === 'rect' && o.rect.minX > 16 && o.rect.minZ > -6);
}

export function planZone(plan: FloorPlan): Zone {
  const props: Prop[] = [];
  const anchors: Anchor[] = [];
  const spots = salon.spots.map((source): TableSpot => {
    const { x, z, turn = 0 } = plan.tables[source.id];
    const seats = source.seats.map((_, i) => {
      const angle = -Math.PI / 2 + turn + (i * 2 * Math.PI) / source.seats.length;
      return {
        x: round(x + Math.cos(angle) * SEAT_DISTANCE),
        z: round(z + Math.sin(angle) * SEAT_DISTANCE),
      };
    });
    // Keep each cushion's own colour as it moves with its table.
    const old = salon.props.filter((p) => p.x === source.x && p.z === source.z);
    props.push(...old.map((p) => ({ ...p, x, z })));
    seats.forEach((seat, i) => {
      const { x: ox, z: oz } = source.seats[i];
      const cushion = salon.props.find((p) => p.x === ox && p.z === oz)!;
      props.push({ ...cushion, ...seat, turn: Math.atan2(x - seat.x, z - seat.z) });
      anchors.push({
        id: `seat:${source.id}:${i}`,
        kind: 'seat',
        ...seat,
        facing: Math.atan2(z - seat.z, x - seat.x),
        spot: source.id,
      });
    });
    return { id: source.id, x, z, seats };
  });
  plan.benches.forEach((bench, i) => {
    const count = salon.anchors.filter((a) => a.id.startsWith(`diwan:${i}:`)).length;
    anchors.push(...benchAnchors(bench, i, count));
  });
  plan.stands.forEach((stand, i) =>
    anchors.push({
      id: `stand:${i}`,
      kind: 'stand',
      ...stand,
      facing: Math.atan2(0.5 - stand.z, -stand.x),
      spot: null,
    }),
  );
  for (const { x, z } of plan.lamps) props.push({ kind: 'lamp', x, z, size: 0.95, turn: 0 });
  return {
    ...salon,
    id: plan.id,
    name: plan.name,
    spawn: plan.spawn,
    spots,
    props,
    anchors,
    diwans: plan.benches.map((bench): Diwan => {
      const { minX, maxX, minZ, maxZ } = benchRect(bench);
      const turn = bench.facing === 'north' ? Math.PI : 0;
      return {
        kind: 'straight',
        x: bench.x,
        z: bench.z,
        width: maxX - minX,
        depth: maxZ - minZ,
        turn,
      };
    }),
    lamps: [...plan.lamps],
    rugSize: plan.pad,
    // These rooms have paths of their own. The scene always lays the salon's carpet, so make it a
    // line too thin to cover a pixel.
    runner: { ...salon.runner, minZ: 0.5, maxZ: 0.500001 },
    obstacles: [
      ...spots.map(({ x, z }): Obstacle => ({ kind: 'circle', x, z, r: TABLE_RADIUS })),
      ...plan.benches.map(benchObstacle),
      ...plan.lamps.map((p): Obstacle => ({ kind: 'circle', ...p, r: 0.3 })),
      ...wallFixtures(),
      ...plan.solid,
    ],
  };
}

/** Distance to a smoothly joined group of circles: negative inside, about a metre per unit. */
export function blend(circles: readonly (readonly [number, number, number])[], soft: number) {
  return (x: number, z: number) => {
    let sum = 0;
    for (const [cx, cz, r] of circles) sum += Math.exp((r - Math.hypot(x - cx, z - cz)) / soft);
    return -soft * Math.log(sum);
  };
}

/** A smooth line through a few points, so paths bend like paths. Both ends stay where they are. */
export function curve(points: readonly (readonly [number, number])[], steps = 7) {
  const line: [number, number][] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(
      (k) => points[Math.max(0, Math.min(points.length - 1, i + k))],
    );
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const at = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      line.push([round(at(0)), round(at(1))]);
    }
  }
  line.push([...points[points.length - 1]]);
  return line;
}

/** Distance to a line of points, so a path can be drawn and walked from the same numbers. */
export function trail(points: readonly (readonly [number, number])[]) {
  return (x: number, z: number) => {
    let best = Infinity;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const dx = bx - ax;
      const dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return best;
  };
}

/**
 * Cover an irregular area with few rectangles, so water of any shape can block a walk without a
 * new kind of obstacle. Cells are a quarter of a metre. A walker's radius is wider than that, so
 * the steps along a curved bank do not catch.
 */
export function fill(inside: (x: number, z: number) => boolean, bounds: Rect, cell = 0.25) {
  const columns = Math.round((bounds.maxX - bounds.minX) / cell);
  const rows = Math.round((bounds.maxZ - bounds.minZ) / cell);
  const open = new Uint8Array(columns * rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++)
      if (inside(bounds.minX + (c + 0.5) * cell, bounds.minZ + (r + 0.5) * cell))
        open[r * columns + c] = 1;
  const rects: Obstacle[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      if (!open[r * columns + c]) continue;
      let w = 1;
      while (c + w < columns && open[r * columns + c + w]) w++;
      let h = 1;
      const full = (row: number) => {
        for (let k = 0; k < w; k++) if (!open[row * columns + c + k]) return false;
        return true;
      };
      while (r + h < rows && full(r + h)) h++;
      for (let j = 0; j < h; j++) open.fill(0, (r + j) * columns + c, (r + j) * columns + c + w);
      const minX = bounds.minX + c * cell;
      const minZ = bounds.minZ + r * cell;
      rects.push({
        kind: 'rect',
        rect: { minX, minZ, maxX: minX + w * cell, maxZ: minZ + h * cell },
      });
    }
  return rects;
}
