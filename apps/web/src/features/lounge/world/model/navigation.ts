import type { Obstacle, Point, Rect, Zone } from './layout';

/** How far a person's centre keeps from furniture and walls. */
export const BODY_RADIUS = 0.35;
const CELL = 0.5;

/** Push a point out of one obstacle grown by `radius`. Returns the corrected point. */
function pushOut(point: Point, obstacle: Obstacle, radius: number, bounds?: Rect): Point {
  if (obstacle.kind === 'circle') {
    const dx = point.x - obstacle.x;
    const dz = point.z - obstacle.z;
    const distance = Math.hypot(dx, dz);
    const reach = obstacle.r + radius;
    if (distance >= reach) return point;
    if (distance < 1e-6) return { x: obstacle.x + reach, z: obstacle.z };
    return { x: obstacle.x + (dx / distance) * reach, z: obstacle.z + (dz / distance) * reach };
  }
  const { rect } = obstacle;
  const nearestX = Math.max(rect.minX, Math.min(point.x, rect.maxX));
  const nearestZ = Math.max(rect.minZ, Math.min(point.z, rect.maxZ));
  const dx = point.x - nearestX;
  const dz = point.z - nearestZ;
  const distance = Math.hypot(dx, dz);
  if (distance >= radius) return point;
  if (distance > 1e-6) {
    return { x: nearestX + (dx / distance) * radius, z: nearestZ + (dz / distance) * radius };
  }
  // The centre is inside the rectangle: leave by the nearest side.
  const exits = [
    { x: rect.minX - radius, z: point.z, cost: point.x - rect.minX },
    { x: rect.maxX + radius, z: point.z, cost: rect.maxX - point.x },
    { x: point.x, z: rect.minZ - radius, cost: point.z - rect.minZ },
    { x: point.x, z: rect.maxZ + radius, cost: rect.maxZ - point.z },
  ];
  // Prefer a side that stays inside the room (a diwan against a wall is left into the room).
  const inside = bounds
    ? exits.filter(
        (exit) =>
          exit.x >= bounds.minX + radius &&
          exit.x <= bounds.maxX - radius &&
          exit.z >= bounds.minZ + radius &&
          exit.z <= bounds.maxZ - radius,
      )
    : exits;
  const exit = (inside.length ? inside : exits).reduce((best, next) => (next.cost < best.cost ? next : best));
  return { x: exit.x, z: exit.z };
}

function clampTo(bounds: Rect, point: Point, radius: number): Point {
  return {
    x: Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, point.x)),
    z: Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, point.z)),
  };
}

/**
 * Where a body ends up when it tries to move to `next`: kept inside the room and outside
 * every piece of furniture, sliding along edges instead of stopping dead.
 */
export function resolveMove(zone: Zone, next: Point, radius = BODY_RADIUS): Point {
  let point = clampTo(zone.bounds, next, radius);
  for (let pass = 0; pass < 3; pass += 1) {
    for (const obstacle of zone.obstacles) point = pushOut(point, obstacle, radius, zone.bounds);
    point = clampTo(zone.bounds, point, radius);
  }
  return point;
}

export function isFree(zone: Zone, point: Point, radius = BODY_RADIUS) {
  const { bounds } = zone;
  if (point.x < bounds.minX + radius || point.x > bounds.maxX - radius) return false;
  if (point.z < bounds.minZ + radius || point.z > bounds.maxZ - radius) return false;
  // A hair of tolerance, so a point pushed exactly to an edge counts as free.
  const inner = radius - 1e-6;
  return zone.obstacles.every((obstacle) => {
    const moved = pushOut(point, obstacle, inner);
    return moved.x === point.x && moved.z === point.z;
  });
}

export interface NavGrid {
  zone: Zone;
  columns: number;
  rows: number;
  free: Uint8Array;
}

export function buildGrid(zone: Zone): NavGrid {
  const columns = Math.round((zone.bounds.maxX - zone.bounds.minX) / CELL);
  const rows = Math.round((zone.bounds.maxZ - zone.bounds.minZ) / CELL);
  const free = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      free[row * columns + column] = isFree(zone, cellCentre(zone, column, row), BODY_RADIUS + 0.05) ? 1 : 0;
    }
  }
  return { zone, columns, rows, free };
}

function cellCentre(zone: Zone, column: number, row: number): Point {
  return { x: zone.bounds.minX + (column + 0.5) * CELL, z: zone.bounds.minZ + (row + 0.5) * CELL };
}

function cellOf(grid: NavGrid, point: Point) {
  const column = Math.max(0, Math.min(grid.columns - 1, Math.floor((point.x - grid.zone.bounds.minX) / CELL)));
  const row = Math.max(0, Math.min(grid.rows - 1, Math.floor((point.z - grid.zone.bounds.minZ) / CELL)));
  return row * grid.columns + column;
}

/** The free cell nearest to `index` (searching outwards ring by ring). */
function nearestFree(grid: NavGrid, index: number) {
  if (grid.free[index]) return index;
  const column = index % grid.columns;
  const row = Math.floor(index / grid.columns);
  for (let ring = 1; ring < Math.max(grid.columns, grid.rows); ring += 1) {
    let best = -1;
    let bestDistance = Infinity;
    for (let dr = -ring; dr <= ring; dr += 1) {
      for (let dc = -ring; dc <= ring; dc += 1) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
        const c = column + dc;
        const r = row + dr;
        if (c < 0 || r < 0 || c >= grid.columns || r >= grid.rows) continue;
        const candidate = r * grid.columns + c;
        const distance = dr * dr + dc * dc;
        if (grid.free[candidate] && distance < bestDistance) {
          best = candidate;
          bestDistance = distance;
        }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

/** Whether a straight walk between two points stays on free cells. */
export function clearLine(grid: NavGrid, from: Point, to: Point) {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(distance / (CELL * 0.5)));
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    if (!grid.free[cellOf(grid, { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t })]) return false;
  }
  return true;
}

const neighbours = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
] as const;

/**
 * A* over the free cells, then string-pulled to as few straight legs as possible. The last
 * waypoint is `to` itself when it is free, otherwise the nearest free cell. Empty when unreachable.
 */
export function findPath(grid: NavGrid, from: Point, to: Point): Point[] {
  const start = nearestFree(grid, cellOf(grid, from));
  const goal = nearestFree(grid, cellOf(grid, to));
  if (start < 0 || goal < 0) return [];
  const size = grid.columns * grid.rows;
  const cost = new Float32Array(size).fill(Infinity);
  const came = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const goalColumn = goal % grid.columns;
  const goalRow = Math.floor(goal / grid.columns);
  const heuristic = (index: number) => {
    const dc = Math.abs((index % grid.columns) - goalColumn);
    const dr = Math.abs(Math.floor(index / grid.columns) - goalRow);
    return Math.max(dc, dr) + (Math.SQRT2 - 1) * Math.min(dc, dr);
  };
  // A binary heap keyed by estimated total cost.
  const heap: number[] = [];
  const score = new Float32Array(size).fill(Infinity);
  const push = (index: number) => {
    heap.push(index);
    let child = heap.length - 1;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      if (score[heap[parent]] <= score[heap[child]]) break;
      [heap[parent], heap[child]] = [heap[child], heap[parent]];
      child = parent;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let parent = 0;
      for (;;) {
        const left = parent * 2 + 1;
        const right = left + 1;
        let smallest = parent;
        if (left < heap.length && score[heap[left]] < score[heap[smallest]]) smallest = left;
        if (right < heap.length && score[heap[right]] < score[heap[smallest]]) smallest = right;
        if (smallest === parent) break;
        [heap[parent], heap[smallest]] = [heap[smallest], heap[parent]];
        parent = smallest;
      }
    }
    return top;
  };
  cost[start] = 0;
  score[start] = heuristic(start);
  push(start);
  while (heap.length) {
    const current = pop();
    if (current === goal) break;
    if (closed[current]) continue;
    closed[current] = 1;
    const column = current % grid.columns;
    const row = Math.floor(current / grid.columns);
    for (const [dc, dr, step] of neighbours) {
      const c = column + dc;
      const r = row + dr;
      if (c < 0 || r < 0 || c >= grid.columns || r >= grid.rows) continue;
      const next = r * grid.columns + c;
      if (!grid.free[next] || closed[next]) continue;
      // No cutting corners past furniture.
      if (dc && dr && (!grid.free[row * grid.columns + c] || !grid.free[r * grid.columns + column])) continue;
      const tentative = cost[current] + step;
      if (tentative < cost[next]) {
        cost[next] = tentative;
        came[next] = current;
        score[next] = tentative + heuristic(next);
        push(next);
      }
    }
  }
  if (start !== goal && came[goal] < 0) return [];
  const cells: Point[] = [];
  for (let index = goal; index !== -1; index = index === start ? -1 : came[index]) {
    cells.push(cellCentre(grid.zone, index % grid.columns, Math.floor(index / grid.columns)));
  }
  cells.reverse();
  const end = grid.free[cellOf(grid, to)] && isFree(grid.zone, to) ? to : cells[cells.length - 1];
  cells[cells.length - 1] = end;
  // String pulling: skip every waypoint that a straight line can pass.
  const path: Point[] = [];
  let anchor = from;
  let index = 0;
  while (index < cells.length) {
    let far = index;
    for (let probe = cells.length - 1; probe > index; probe -= 1) {
      if (clearLine(grid, anchor, cells[probe])) {
        far = probe;
        break;
      }
    }
    path.push(cells[far]);
    anchor = cells[far];
    index = far + 1;
  }
  return path;
}

/** A random free point in the zone, from the grid. */
export function randomFreePoint(grid: NavGrid, random: () => number): Point {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const index = Math.floor(random() * grid.free.length);
    if (grid.free[index]) return cellCentre(grid.zone, index % grid.columns, Math.floor(index / grid.columns));
  }
  return grid.zone.spawn;
}

const floors = new WeakMap<Zone, (point: Point) => boolean>();

/**
 * Whether someone can walk to this point from the door. A small gap closed in by furniture is
 * free, but nobody can reach it. The floor is flooded once per zone.
 */
export function canWalkTo(zone: Zone, point: Point) {
  let known = floors.get(zone);
  if (!known) {
    const grid = buildGrid(zone);
    const reached = new Uint8Array(grid.free.length);
    const queue = [nearestFree(grid, cellOf(grid, zone.spawn))];
    while (queue.length) {
      const index = queue.pop()!;
      if (index < 0 || reached[index]) continue;
      reached[index] = 1;
      const column = index % grid.columns;
      const row = Math.floor(index / grid.columns);
      for (const [dc, dr] of neighbours) {
        const c = column + dc;
        const r = row + dr;
        if (c < 0 || r < 0 || c >= grid.columns || r >= grid.rows || (dc && dr)) continue;
        if (grid.free[r * grid.columns + c]) queue.push(r * grid.columns + c);
      }
    }
    known = (at) => Boolean(reached[nearestFree(grid, cellOf(grid, at))]);
    floors.set(zone, known);
  }
  return isFree(zone, point) && known(point);
}
