// Finding a way round the furniture: a grid of steps to the player that zombies walk down.
import { ROOM, blocked, clamp, type FloorPoint } from './room';

const CELL = 0.25;
const COLUMNS = 32;
const ROWS = 39;
const UNREACHED = 1e9;
const DIAGONAL = 1.41;

const columnOf = (x: number) => clamp(Math.floor((x - ROOM.x0) / CELL), 0, COLUMNS - 1);
const rowOf = (z: number) => clamp(Math.floor((z - ROOM.z0) / CELL), 0, ROWS - 1);
const centreX = (column: number) => ROOM.x0 + (column + 0.5) * CELL;
const centreZ = (row: number) => ROOM.z0 + (row + 0.5) * CELL;
const outside = (column: number, row: number) =>
  column < 0 || row < 0 || column >= COLUMNS || row >= ROWS;

const SOLID: readonly boolean[] = Array.from({ length: COLUMNS * ROWS }, (_, i) =>
  blocked(centreX(i % COLUMNS), centreZ(Math.floor(i / COLUMNS)), 0.27),
);

/** Steps to the player from every floor cell, so a zombie goes round furniture. */
export function flow(playerX: number, playerZ: number) {
  const steps = new Float32Array(COLUMNS * ROWS).fill(UNREACHED);
  const start = columnOf(playerX) + COLUMNS * rowOf(playerZ);
  steps[start] = 0;
  let ring = [start];
  while (ring.length) {
    const next: number[] = [];
    for (const from of ring) {
      const column = from % COLUMNS;
      const row = Math.floor(from / COLUMNS);
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          if (!a && !b) continue;
          if (outside(column + a, row + b)) continue;
          const to = column + a + COLUMNS * (row + b);
          if (SOLID[to]) continue;
          const diagonal = a !== 0 && b !== 0;
          // No cutting corners: both cells beside a diagonal must be open.
          if (
            diagonal &&
            (SOLID[column + a + COLUMNS * row] || SOLID[column + COLUMNS * (row + b)])
          ) {
            continue;
          }
          const cost = steps[from] + (diagonal ? DIAGONAL : 1);
          // The margin absorbs 32-bit rounding, which would otherwise revisit cells.
          if (cost >= steps[to] - 1e-4) continue;
          steps[to] = cost;
          next.push(to);
        }
      }
    }
    ring = next;
  }
  return steps;
}

/** The direction from here to the neighbouring cell closest to the player. */
export function downhill(steps: Float32Array, x: number, z: number): FloorPoint {
  const column = columnOf(x);
  const row = rowOf(z);
  let best = steps[column + COLUMNS * row];
  let dx = 0;
  let dz = 0;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      if (outside(column + a, row + b)) continue;
      const value = steps[column + a + COLUMNS * (row + b)];
      if (value >= best) continue;
      best = value;
      dx = centreX(column + a) - x;
      dz = centreZ(row + b) - z;
    }
  }
  const length = Math.hypot(dx, dz) || 1;
  return [dx / length, dz / length];
}
