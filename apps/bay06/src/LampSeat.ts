import * as T from 'three';
import { isStockSurface, stockCoordinates } from './Replace';
import type { Socket } from './OpticsFit';

export type Seat = { socket: Socket; residual: number };

// Map the outermost longitudinal ray hits on BOTH shoulders of the car.
// Restrict the raster to the small area the new light can occupy.
export function shoulderDepth(
  body: T.Group,
  sign: 1 | -1,
  y: number,
  z: number,
  minDepth: number,
  lenses?: ReadonlySet<T.Mesh>,
  step = 0.008,
  cols = 68,
  rows = 44,
) {
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  const data = new Float32Array((rows + 1) * (cols + 1) * 2);
  const address = (side: number, i: number, j: number) => (side * (rows + 1) + j) * (cols + 1) + i;
  const floorY = y - (rows * step) / 2,
    start = z - (cols * step) / 2;
  body.traverseVisible((node) => {
    if (!(node instanceof T.Mesh) || (!isStockSurface(node.name) && !lenses?.has(node))) return;
    const geom: T.BufferGeometry = node.geometry;
    if (!geom.attributes.position) return;
    const p = geom.attributes.localCar ?? stockCoordinates(node, inverse);
    const ix = geom.index?.array;
    const n = ix?.length ?? p.count;
    for (let f = 0; f + 2 < n; f += 3) {
      const a = ix?.[f] ?? f,
        b = ix?.[f + 1] ?? f + 1,
        c = ix?.[f + 2] ?? f + 2;
      const x0 = p.getX(a) * sign,
        x1 = p.getX(b) * sign,
        x2 = p.getX(c) * sign;
      if (Math.max(x0, x1, x2) < minDepth) continue;
      const v0 = (p.getY(a) - floorY) / step,
        v1 = (p.getY(b) - floorY) / step,
        v2 = (p.getY(c) - floorY) / step;
      const top = Math.min(rows, Math.floor(Math.max(v0, v1, v2))),
        bot = Math.max(0, Math.ceil(Math.min(v0, v1, v2)));
      if (bot > top) continue;
      for (const s of [-1, 1]) {
        const u0 = (s * p.getZ(a) - start) / step,
          u1 = (s * p.getZ(b) - start) / step,
          u2 = (s * p.getZ(c) - start) / step;
        const lo = Math.max(0, Math.ceil(Math.min(u0, u1, u2))),
          hi = Math.min(cols, Math.floor(Math.max(u0, u1, u2)));
        if (lo > hi) continue;
        const denominator = (u1 - u0) * (v2 - v0) - (v1 - v0) * (u2 - u0);
        if (Math.abs(denominator) < 1e-7) continue;
        for (let row = bot; row <= top; row++)
          for (let col = lo; col <= hi; col++) {
            const u = ((col - u0) * (v2 - v0) - (row - v0) * (u2 - u0)) / denominator;
            const v = ((row - v0) * (u1 - u0) - (col - u0) * (v1 - v0)) / denominator;
            if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
            const at = address(s < 0 ? 0 : 1, col, row);
            const value = x0 + u * (x1 - x0) + v * (x2 - x0);
            if (value >= minDepth) data[at] = Math.max(value, data[at]);
          }
      }
    }
  });
  return { data, address, rows, cols, step, floorY, start };
}

export function findSeat(
  body: T.Group,
  sign: 1 | -1,
  y: number,
  z: number,
  width: number,
  height: number,
  reach: number,
  lenses?: ReadonlySet<T.Mesh>,
): Seat | undefined {
  if (reach < 1 || !Number.isFinite(reach + y + z)) return;
  const { data, address, rows, cols, step } = shoulderDepth(body, sign, y, z, reach * 0.72, lenses);
  // Least squares slope over 25 points per side. No empty probes are
  // interpolated across holes. Allow a few cm inside the black housing.
  let best: Seat | undefined;
  let cost = Infinity;
  for (const size of [1, 0.85, 0.7]) {
    const du = Math.max(2, Math.round((width * size * 0.21) / step));
    const dv = Math.max(1, Math.round((height * size * 0.21) / step));
    for (let di = -10; di <= 10; di += 2) {
      for (let dj = -10; dj <= 10; dj += 2) {
        const x = cols / 2 + di,
          h = rows / 2 + dj;
        if (x - 2 * du < 0 || x + 2 * du > cols || h - 2 * dv < 0 || h + 2 * dv > rows) continue;
        let mean = 0,
          dy = 0,
          dz = 0;
        let good = true;
        for (let i = -2; i <= 2 && good; i++)
          for (let j = -2; j <= 2; j++) {
            const a = data[address(0, x + i * du, h + j * dv)],
              b = data[address(1, x + i * du, h + j * dv)];
            if (!a || !b || Math.abs(a - b) > 0.032) {
              good = false;
              break;
            }
            mean += a + b;
            dy += j * (a + b);
            dz += i * (a + b);
          }
        if (!good) continue;
        mean /= 50;
        dy /= 100 * dv * step;
        dz /= 100 * du * step;
        if (dz < -1.08 || dz > 0.32 || Math.abs(dy) > 0.97) continue;
        let low = Infinity,
          high = -Infinity;
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++)
            for (let side = 0; side <= 1; side++) {
              const err =
                data[address(side, x + i * du, h + j * dv)] -
                (mean + step * (i * du * dz + j * dv * dy));
              low = Math.min(low, err);
              high = Math.max(high, err);
            }
        if (high - low > 0.046) continue;
        const yaw = -Math.atan(dz),
          pitch = -Math.atan(dy * Math.cos(yaw));
        const score =
          Math.hypot(di, dj) * step + (1 - size) * 0.23 + 1.4 * (high - low) + 0.007 * Math.abs(dy);
        if (score >= cost) continue;
        cost = score;
        best = {
          socket: [
            mean + high,
            y + dj * step,
            z + di * step,
            (width * size) / Math.cos(yaw),
            (height * size) / Math.cos(pitch),
            yaw,
            pitch,
          ],
          residual: high - low,
        };
      }
    }
  }
  return best;
}
