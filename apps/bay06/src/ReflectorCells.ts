import type { Contour } from './LensSurface';

export type SectionGrid = readonly [columns: number, rows: number];
type Point = ReturnType<Contour['point']>;
export type CellFinish = 'housing' | 'trim' | 'metal' | 'reflector' | 'signal' | 'low' | 'pane';
type Sample = (
  key: CellFinish,
  nx: number,
  ny: number,
  at: (u: number, v: number) => Point,
) => void;
type Strip = { centre: number; radius: number };
const stops = [0, 0.32, 0.48, 0.73, 0.89, 1];
const heights = [0.86, 0.63, 0.08, 0.37, 1, 0];

function stations(divisions: number) {
  return Array.from({ length: divisions + 1 }, (_, i) => i / divisions);
}
function axis(knots: number[], strips: Strip[], extras: number[]) {
  const points: number[] = [];
  for (const { centre, radius } of strips)
    for (const r of stops) points.push(centre - radius * r, centre + radius * r);
  // Avoid sliver triangles where a measured station coincides with a crease.
  const creases = [...points, ...extras]
    .filter((t) => !knots.some((k) => Math.abs(t - k) < 0.0001))
    .sort((a, b) => a - b)
    .filter((p, i, all) => !i || p - all[i - 1] > 0.0001);
  return [...knots, ...creases].sort((a, b) => a - b);
}

// In projection, the opposite edges of a measured patch are parallel,
// but the glass can twist. Bound the spread between its two possible
// diagonals where they cross. Only refine bands with appreciable twist.
function coverRows(grid: SectionGrid, point: Contour['point'], scale: number) {
  const [cols, rows] = grid;
  const a = point(0.5, 0.5, 0),
    b = point(0.5, 0.5, 1);
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2];
  const bands = Array.from({ length: cols }, () => [0]);
  for (let j = 0; j < rows; j++) {
    let h = 0,
      d = 0;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        low = point(u, j / rows, 0),
        high = point(u, (j + 1) / rows, 0);
      const x = high[0] - low[0],
        y = high[1] - low[1],
        z = high[2] - low[2];
      const depth = x * dx + y * dy + z * dz;
      const height = Math.hypot(x - depth * dx, y - depth * dy, z - depth * dz);
      if (i) {
        const twist = Math.abs(depth * h - d * height) / (height + h);
        const step = Math.max(1, Math.ceil(twist / (0.0012 * scale)));
        for (let n = 1; n <= step; n++) bands[i - 1].push((j + n / step) / rows);
      }
      d = depth;
      h = height;
    }
  }
  // On a shared border keep the knots from both adjacent patches.
  return (u: number) => {
    const j = u * cols,
      i = Math.round(j);
    if (Math.abs(j - i) > 1e-9) return bands[Math.floor(j)];
    return [...new Set([...(bands[i - 1] ?? []), ...(bands[i] ?? [])])].sort((l, r) => l - r);
  };
}

function ramp(r: number) {
  for (let i = 1; i < stops.length; i++)
    if (r <= stops[i]) {
      const t = (r - stops[i - 1]) / (stops[i] - stops[i - 1]);
      return heights[i - 1] * (1 - t) + heights[i] * t;
    }
  return 0;
}

// A single moulded insert replaces the flat bed and stacked light strips.
// Give the mirror a recessed throat, two angled facets and a metal lip.
// All facets share the perimeter of the next one, including the raised die.
export function reflectorCells(
  style: 'Matrix LED' | 'Edge line' | 'Pixel array',
  grid: SectionGrid,
  width: number,
  round: boolean,
  point: Contour['point'],
  bed: number,
  scale: number,
  sample: Sample,
  triangle: (key: CellFinish, a: Point, b: Point, c: Point) => void,
) {
  const edge = style === 'Edge line',
    pixel = style === 'Pixel array';
  const count = edge
    ? round
      ? 2
      : Math.max(3, Math.min(6, Math.round(width / 0.068)))
    : Math.max(4, Math.min(pixel ? 12 : 9, Math.round(width / (pixel ? 0.035 : 0.028))));
  const span = edge ? 0.6 : 0.86;
  const cols = Array.from({ length: count }, (_, i) => ({
    centre: (edge ? 0.08 : 0.07) + (span * (i + 0.5)) / count,
    radius: (0.44 * span) / count,
  }));
  const rows = (edge ? [0.5] : pixel ? [0.2, 0.5, 0.8] : [0.33, 0.615]).map((centre) => ({
    centre,
    radius: edge ? 0.153 : 0.126,
  }));
  const glassX = stations(grid[0]),
    glassY = coverRows(grid, point, scale);
  const x = axis(
    glassX,
    cols,
    edge ? [0.07, 0.205, 0.8, 0.82, 0.84, 0.86, 0.88] : pixel ? [] : [0.096, 0.904],
  );
  const y = axis(
    stations(grid[1]),
    rows,
    edge
      ? [0.124, 0.162, 0.2, 0.238, 0.276, 0.724, 0.762, 0.8, 0.838, 0.876]
      : pixel
        ? []
        : [0.79, 0.822, 0.854, 0.886, 0.918],
  );

  // Keep short outboard cells proportionate as a lens tapers into a wing.
  const depths = cols.map((c) =>
    rows.map((row) => {
      const lo = point(c.centre, row.centre - row.radius, 0),
        hi = point(c.centre, row.centre + row.radius, 0);
      return Math.min(
        0.0072,
        0.37 * width * 2 * c.radius,
        0.37 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]),
      );
    }),
  );
  function profile(u: number, v: number): [CellFinish, number] {
    const i = cols.findIndex((c) => Math.abs(c.centre - u) <= c.radius);
    const j = rows.findIndex((c) => Math.abs(c.centre - v) <= c.radius);
    if (i >= 0 && j >= 0) {
      const dx = Math.abs(u - cols[i].centre) / cols[i].radius;
      const dy = Math.abs(v - rows[j].centre) / rows[j].radius;
      const r = Math.max(dx, dy);
      const die = pixel && (i + j) % 3 && j !== 2 ? 'low' : 'signal';
      const key = r < 0.32 ? die : r < 0.48 ? 'trim' : r < 0.89 ? 'reflector' : 'metal';
      // Round the die toward its corners. The drop fades into the dark
      // throat before the first polished surface starts.
      const crown = r < 0.48 ? Math.min(dx, dy) ** 2 * (1 - r / 0.48) * 2.4 : 0;
      return [key, (ramp(r) - crown) * depths[i][j]];
    }
    // The daytime running strip and the rear return are part of the same
    // stamping so neither can intersect the cups on a sharply curved lens.
    if (!pixel) {
      const t = edge
        ? Math.max((u - 0.84) / 0.04, (Math.abs(v - 0.5) - 0.3) / 0.076)
        : (v - 0.854) / 0.064;
      const start = edge ? (v > 0.5 ? 0.07 : 0.205) : 0.096;
      if (u >= start && (edge || u <= 0.904) && Math.abs(t) <= 1)
        return [Math.abs(t) < 0.5 ? 'signal' : 'low', 0.0065 * (1 - t * t)];
    }
    return ['housing', 0];
  }
  // The 9 mm nominal lift clears the 7.2 mm lip plus 1.2 mm of twist.
  // Scale all three together in a shallow pocket to preserve clearance.
  const edgeDepth = bed + 0.009 * scale;
  const cover = (u: number, v: number) =>
    point(
      u,
      v,
      u === 0 || v === 0 || u === 1 || v === 1
        ? edgeDepth
        : edgeDepth + 0.004 * scale * Math.sin(u * Math.PI) * Math.sin(v * Math.PI),
    );
  function column(u: number, i: number, pane: boolean) {
    const knots = glassY(u);
    if (pane)
      return knots.map((v) => ({
        v,
        p: cover(u, v),
      }));
    const heights = axis(knots, [], y);
    const depth = heights.map((v) => profile(u, v)[1]);
    const sides = [x[i - 1], x[i + 1]].filter(Number.isFinite).map((t) => (t + u) / 2);
    const result = [];
    for (let j = 0; j < heights.length; j++) {
      const v = heights[j];
      // A horizontal crease in one LED should not create vertices across
      // the entire lens. Keep only the physical folds and finish changes.
      if (!knots.includes(v)) {
        const lo = heights[j - 1],
          hi = heights[j + 1];
        const t = (v - lo) / (hi - lo);
        if (
          Math.abs(depth[j] - depth[j - 1] * (1 - t) - depth[j + 1] * t) < 1e-9 &&
          sides.every((s) => profile(s, (lo + v) / 2)[0] === profile(s, (hi + v) / 2)[0])
        )
          continue;
      }
      result.push({ v, p: point(u, v, bed + depth[j] * scale) });
    }
    return result;
  }
  // Stitch adjacent columns by height. Reuse the shared border including
  // all its vertices so that neighbouring patches cannot open a crack.
  for (const pane of [true, false]) {
    const us = pane ? glassX : x;
    let left = column(0, 0, pane);
    for (let i = 1; i < us.length; i++) {
      const right = column(us[i], i, pane),
        u = (us[i - 1] + us[i]) / 2;
      let j = 0,
        k = 0;
      while (j < left.length - 1 || k < right.length - 1) {
        const a = left[j],
          b = right[k];
        const l = left[j + 1]?.v ?? Infinity,
          r = right[k + 1]?.v ?? Infinity;
        const advance = l < r || (l === r && a.v <= b.v);
        const prev = advance ? a : b;
        const next = advance ? left[++j] : right[++k];
        const key = pane ? 'pane' : profile(u, (prev.v + next.v) / 2)[0];
        triangle(key, a.p, next.p, b.p);
      }
      left = right;
    }
  }
  // The seal closes the gap from the original socket to the clear edge.
  for (const end of [0, 1]) {
    const knots = glassY(end),
      n = knots.length - 1;
    sample('trim', grid[0], 1, (a, b) => point(a, end, b ? edgeDepth : bed - 0.019));
    sample('trim', 1, n, (a, b) =>
      point(end, knots[Math.round(b * n)], a ? edgeDepth : bed - 0.019),
    );
  }
}
