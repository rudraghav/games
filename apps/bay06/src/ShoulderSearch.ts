import type { Group, Mesh } from 'three';
import { shoulderDepth, type Seat } from './LampSeat';
import type { Socket } from './OpticsFit';

const { abs, min, max, round } = Math;
type Grid = ReturnType<typeof shoulderDepth>;

// During the second pass the car may have no lenses, or a single mesh
// shared between unrelated lamps. Search the actual shoulders and keep a
// common footprint. Never infer the far surface from the driver's side.
function paired(grid: Grid) {
  const { data, cols, rows } = grid;
  const stride = cols + 1;
  const half = stride * (rows + 1);
  const outer = new Float32Array(half);
  const inner = new Float32Array(half);
  const holes = new Int32Array(half);
  for (let j = 0; j <= rows; j++) {
    let empty = 0;
    for (let i = 0; i <= cols; i++) {
      const k = j * stride + i;
      const left = data[k],
        right = data[k + half];
      if (!left || !right || abs(left - right) > 0.026) empty++;
      else {
        outer[k] = max(left, right);
        inner[k] = min(left, right);
      }
      holes[k] = empty + (j ? holes[k - stride] : 0);
    }
  }
  // Candidates retain a one cell border for the four lens returns.
  const count = (i: number, j: number, u: number, v: number) => {
    const lo = (j - v - 1) * stride,
      hi = (j + v) * stride;
    return holes[hi + i + u] - holes[hi + i - u - 1] - holes[lo + i + u] + holes[lo + i - u - 1];
  };
  return { inner, outer, count, stride };
}

export function searchShoulder(
  body: Group,
  sign: 1 | -1,
  target: Socket,
  reach: number,
  lights: ReadonlySet<Mesh>,
): Seat | undefined {
  const [depth, y, z, w, h] = target;
  if (
    !(reach > 1 && z > 0 && y > 0 && w > 0 && h > 0) ||
    !Number.isFinite(depth + y + z + w + h + reach)
  )
    return;
  const step = 0.008;
  const cols = Math.ceil(max(z + 0.32, 1.08) / step / 2) * 2;
  if (cols > 240) return;
  const grid = shoulderDepth(
    body,
    sign,
    y,
    (cols * step) / 2,
    max(0.6, reach * 0.58),
    lights,
    step,
    cols,
    116,
  );
  const { inner, outer, count, stride } = paired(grid);
  const { floorY, rows } = grid;
  let best: Seat | undefined;
  let cost = Infinity;
  // Preserve broad and tall lamp shapes. Smaller paired pods are a last
  // choice for narrow racing noses, deep grilles and sharply curved fenders.
  const sizes = [
    [w, h],
    [w * 0.86, h * 0.86],
    [w * 0.7, h * 0.76],
    [w * 0.55, h * 0.67],
    [min(w, 0.146), min(h, 0.072)],
    [min(w, 0.114), min(h, 0.079)],
    [min(w, 0.1), min(h, 0.065)],
    [min(w, 0.081), min(h, 0.064)],
  ];
  for (const [rank, [width, height]] of sizes.entries()) {
    const u = max(4, round(width / (2 * step))),
      v = max(3, round(height / (2 * step)));
    for (let j = v + 1; j < rows - v; j += u < 8 ? 1 : 2) {
      const cy = floorY + step * j;
      const clearance = cy - v * step;
      if (clearance < 0.317) continue;
      for (let i = u + 2; i < cols - u; i += u < 8 ? 1 : 2) {
        const cz = i * step;
        const travel = Math.hypot(cz - z, (cy - y) * 1.4);
        const penalty =
          travel +
          0.46 * (1 - min(width / w, height / h)) +
          0.013 * rank * rank +
          4 * max(0, 0.47 - clearance);
        if (penalty >= cost || count(i, j, u, v) > Math.floor(0.035 * 4 * u * v)) continue;
        const k = j * stride + i;
        const centre = outer[k];
        if (centre < max(0.6, reach * 0.62)) continue;
        const dz = (outer[k + u] - outer[k - u]) / (2 * u * step);
        const dy = (outer[k + v * stride] - outer[k - v * stride]) / (2 * v * step);
        if (dz < -1.48 || dz > 0.5 || abs(dy) > 1.35) continue;
        // A short casting pitched into an already swept corner can lose
        // most of its outward-facing area. Prefer a shallower surface.
        if (Math.hypot(dy, dz) > 1.37 && u * v < 46) continue;
        if (!outer[k - u] || !outer[k + u] || !outer[k + v * stride] || !outer[k - v * stride])
          continue;
        const yaw = -Math.atan(dz),
          pitch = -Math.atan(dy * Math.cos(yaw));
        // Reject a deep opening, trim spikes and samples on the side wall.
        // The depth map used for the final die can handle smooth curvature.
        let lo = Infinity,
          hi = -Infinity;
        for (let a = -v; a <= v; a++) {
          const ix = k + a * stride;
          for (let b = -u; b <= u; b++) {
            const ix2 = ix + b;
            if (!outer[ix2]) continue;
            const plane = centre + step * (dy * a + dz * b);
            lo = min(lo, inner[ix2] - plane);
            hi = max(hi, outer[ix2] - plane);
          }
          if (hi - lo > 0.046) break;
        }
        if (hi - lo > 0.046) continue;
        const score = penalty + 1.8 * (hi - lo) + 0.29 * abs(depth - centre) + 0.023 * abs(dy);
        if (score >= cost) continue;
        cost = score;
        best = {
          socket: [
            centre + hi,
            cy,
            cz,
            min(0.68, (2 * u * step) / Math.cos(yaw)),
            min(0.39, (2 * v * step) / Math.cos(pitch)),
            yaw,
            pitch,
          ],
          residual: hi - lo,
        };
      }
    }
  }
  return best;
}
