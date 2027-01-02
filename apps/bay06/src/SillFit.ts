import { MathUtils, Mesh, type Group } from 'three';
import { panelMap, type Skin } from './IntakeFit';
import { isStockSurface, stockCoordinates } from './Replace';
import type { Vehicle } from './model';

const { lerp, clamp } = MathUtils;

type Sheet = (x: number, y: number) => number;

// Use the same 44 bays as the skirt surface. The old rectangular cut misses
// the high portions of tapered or vented skirts. Enlarge it only where
// continuous metal sits behind the new flange. A narrow bracket, missing
// sheet or deep opening must not authorize a higher cut.
export function sillRim(
  face: (u: number, v: number, d: number) => [number, number, number],
  sheet: Sheet,
  nominal: number,
) {
  const stations = Array.from({ length: 45 }, (_, i) => {
    const [along, top, lateral] = face(i / 44, 1, 0);
    const outside = Math.abs(lateral);
    const seat = sheet(along, top);
    const under = sheet(along, top - 0.012);
    const over = sheet(along, top + 0.012);
    const supported =
      seat > 0 &&
      outside - seat >= 0.001 &&
      outside - seat < 0.056 &&
      Math.abs(under - seat) < 0.018 &&
      Math.abs(over - seat) < 0.018;
    return { along, top, supported };
  });
  const row = stations.map(({ along, top, supported }, i) => {
    // Always leave at least a 10 mm overlap against the retained edge.
    // Do not raise the cut into the doors of a lifted vehicle.
    const increase = Math.min(0.092, Math.max(0, top - 0.01 - nominal));
    const backed = supported && stations[i - 1]?.supported && stations[i + 1]?.supported;
    return { along, y: nominal + (backed ? increase : 0) };
  });
  // Taper back down before a discontinuity. Bound the slope at 1:1 so
  // the old and new cuts meet without notching the stock side panel.
  for (const step of [1, -1]) {
    for (let i = step > 0 ? 1 : row.length - 2; i >= 0 && i < row.length; i += step) {
      const previous = row[i - step];
      row[i].y = Math.min(row[i].y, previous.y + Math.abs(row[i].along - previous.along));
    }
  }
  if (!row.some(({ y }) => y > nominal + 0.002)) return;
  // Coalesce straight runs to avoid needless splits across low-poly doors.
  return row.filter(
    (p, i) => !i || i === row.length - 1 || Math.abs(row[i - 1].y + row[i + 1].y - 2 * p.y) > 1e-8,
  );
}

// Measure across the middle of the wheelbase. An isolated exhaust or
// suspension link below a lifted cab is not the datum for its steps.
export function sillLift(start: number, end: number, base: number, sheets: Sheet[]) {
  const rises: number[] = [];
  for (const sample of sheets) {
    for (let i = 2; i <= 18; i++) {
      const x = lerp(start, end, i / 20);
      for (let j = 0; j <= 40; j++) {
        const y = base + j * 0.012;
        if (sample(x, y) && sample(x, y + 0.018)) {
          rises.push(y - base);
          break;
        }
      }
    }
  }
  if (rises.length < 12) return 0;
  rises.sort((a, b) => a - b);
  const centre = rises[Math.floor(rises.length * 0.5)];
  return centre > 0.108 ? centre - 0.049 : 0;
}

// When most of a narrow cab sits between exposed wheels, arch tips can
// be half a metre wider than the frame. End the skirt on the cab instead.
// Require a long continuous run on both sides, including the centre.
export function sillSpan(
  start: number,
  end: number,
  base: number,
  sheets: Sheet[],
  halfWidth: number,
) {
  const n = 64;
  const widths = sheets.map((sample) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const x = lerp(start, end, i / n);
      let w = 0;
      for (let j = 0; j <= 12; j++) w = Math.max(w, sample(x, base + j * 0.018));
      return w;
    }),
  );
  const median = widths.map((row) => row.slice(16, 49).sort((a, b) => a - b)[16]);
  if (median.some((q) => q < 0.22 * halfWidth || q > 0.74 * halfWidth)) return [start, end];
  const supports = (i: number) =>
    widths.every((row, j) => Math.abs(row[i] - median[j]) < halfWidth * 0.23);
  let a = 32,
    b = 32;
  while (a > 0 && supports(a - 1)) a--;
  while (b < n && supports(b + 1)) b++;
  if (b - a < 0.43 * n || !supports(32)) return [start, end];
  return [lerp(start, end, a / n), lerp(start, end, b / n)];
}

const cached = new WeakMap<Skin['position'], { parts: Skin[]; info: Vehicle; sheets: Sheet[] }>();
export function sillSheets(body: Group, info: Vehicle) {
  // The side map for wheel arches stops at the outer quarter panel.
  // Here the chassis of a buggy or open-wheeler can be far inboard.
  // Include the same metal, chrome and lip meshes that are cut.
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  const parts: Skin[] = [];
  body.traverseVisible((o) => {
    if (!(o instanceof Mesh) || !isStockSurface(o.name)) return;
    // Measure closed doors too. Their skin can overlap a high vent on
    // the 458. Replacement cuts still exclude the moving assembly.
    for (let n = o.parent; n && n !== body; n = n.parent) if (/^wheel_/.test(n.name)) return;
    const position = stockCoordinates(o, inverse);
    parts.push({ position, index: o.geometry.index });
  });
  const key = parts[0]?.position;
  const prior = key && cached.get(key);
  if (
    prior &&
    prior.info === info &&
    parts.length === prior.parts.length &&
    parts.every(
      ({ position, index }, i) =>
        prior.parts[i].position === position && prior.parts[i].index === index,
    )
  )
    return prior.sheets;
  const sheets = [-1, 1].map((sign) =>
    panelMap(parts, info.length, info.width / 2, info.height, sign, 0.18),
  );
  if (key) cached.set(key, { info, parts, sheets });
  return sheets;
}

// A moulded rocker has two distinct constraints. The thin lip needs a seat
// at the door, while the lower panel has to clear any surviving stock trim.
// Work in outward distances so that the two sides can be fitted independently.
export function sillSection(
  start: number,
  end: number,
  base: number,
  heightAt: (u: number) => number,
  sheet: (x: number, y: number) => number,
  fallback: (x: number) => number,
  step = false,
) {
  const n = 44;
  const dx = Math.min(0.021, (end - start) / (2 * n));
  // Activate the running-board correction only where a ledge protrudes
  // along a meaningful portion of the sill. A lone arch end or bracket
  // must not lift an otherwise flush deck.
  const ledge =
    step &&
    Array.from({ length: n + 1 }, (_, i) => {
      const x = lerp(start, end, i / n);
      const y = base + heightAt(i / n);
      const above = sheet(x, y + 0.014);
      let extent = sheet(x, y);
      for (let j = 1; j <= 6; j++) extent = Math.max(extent, sheet(x, base + j * 0.016));
      return extent - above > 0.04;
    }).filter(Boolean).length >=
      (n + 1) / 5;
  const stations = Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n,
      x = lerp(start, end, u);
    const sample = (y: number) => Math.max(sheet(x, y), sheet(x - dx, y), sheet(x + dx, y));
    const nominal = heightAt(u);
    let height = nominal;
    // Move up to painted metal when the stock sill turns underneath, e.g.
    // raised steps. Bound the search so we cannot climb to a door handle.
    for (let j = 0; j <= 10; j++) {
      const h = nominal + j * 0.012;
      if (sample(base + h) && sample(base + h + 0.008)) {
        height = h;
        break;
      }
    }
    // A factory running board may be the widest part below the door.
    // Its outer rail goes away with the cut. Look beyond the tread height
    // for a continuous frame, skipping narrow brackets and open air.
    if (ledge) {
      let foot = 0;
      for (let j = 1; j <= 5; j++) foot = Math.max(foot, sample(base + j * 0.016));
      for (let j = 0; j <= 8; j++) {
        const h = nominal + j * 0.012;
        const seat = sample(base + h);
        const above = sample(base + h + 0.014);
        if (
          seat &&
          above &&
          Math.min(seat, above) >= foot - 0.105 &&
          Math.abs(seat - above) < 0.04
        ) {
          height = h;
          break;
        }
      }
    }
    return { x, sample, nominal, height };
  });
  const heights = stations.map(({ height, nominal }, i) => {
    // Carry an upturn over adjacent stations. A single isolated hole in the
    // surface map should not make a spike in the top edge.
    const rises = [-2, -1, 0, 1, 2]
      .map((j) => {
        const s = stations[clamp(i + j, 0, n)];
        return s.height - s.nominal;
      })
      .sort((a, b) => a - b);
    return Math.max(nominal + rises[2], Math.min(height, nominal + rises[2] + 0.014));
  });
  const sections = stations.map(({ x, sample }, i) => {
    const h = heights[i],
      seam = base + h;
    const edge = Math.max(sample(seam), sample(seam + 0.009), sample(seam - 0.008));
    let width = edge;
    for (let j = 1; j < 12; j++) width = Math.max(width, sample(base + (j * h) / 12));
    const panel = edge || width || fallback(x);
    const support = ledge ? Math.max(sample(seam + 0.002), sample(seam + 0.011)) : 0;
    return {
      edge: panel,
      width: width || fallback(x),
      contact: support && support >= panel - 0.2 ? support : panel,
    };
  });
  // Don't stretch a vent around a sudden change in frame width. Form a
  // nearly straight outer wall and let its inward flange carry the step.
  const slope = ((end - start) / n) * 0.38;
  for (const dir of [1, -1]) {
    for (let i = dir > 0 ? 1 : n - 1; i >= 0 && i <= n; i += dir) {
      const s = sections[i],
        near = sections[i - dir];
      s.width = Math.max(s.width, near.width - slope);
      s.edge = Math.max(s.edge, s.width - 0.054, near.edge - slope);
    }
  }
  // Fair the rail without averaging a high spot below the old bodywork.
  // A sharp crease is kept at the perimeter of the lower ledge.
  const profile = sections.map(({ edge, width, contact }, i) => {
    let seat = 0,
      outer = 0;
    for (let k = -3; k <= 3; k++) {
      const s = sections[clamp(i + k, 0, n)];
      seat += (s.edge * (4 - Math.abs(k))) / 16;
      outer += (s.width * (4 - Math.abs(k))) / 16;
    }
    const top = Math.max(edge, seat) + 0.009;
    // On steps and open-wheel bodywork, turn just the last course of
    // the panel back towards the frame. Detail stays on the outer face.
    // Leave more clearance as the mounting point retreats towards the
    // chassis. On a shallow return the tread itself provides the stand-off.
    const clearance = ledge ? clamp((top - contact) * 0.16, 0.028, 0.049) : 0.049;
    return {
      edge: top,
      returnWidth: Math.max(0, top - contact - clearance),
      width: Math.max(width, outer) + 0.012,
    };
  });
  return (u: number, v: number, flare: number) => {
    const t = clamp(u, 0, 1) * n,
      i = Math.min(n - 1, Math.floor(t)),
      f = t - i;
    const lower = lerp(profile[i].width, profile[i + 1].width, f);
    const seat = lerp(profile[i].edge, profile[i + 1].edge, f);
    const y = base + lerp(heights[i], heights[i + 1], f) * v;
    const fold = lerp(profile[i].returnWidth, profile[i + 1].returnWidth, f);
    const z =
      lerp(lower, seat, v ** 5) + flare * (1 - v) * (1 - 0.34 * v) - fold * Math.max(0, 8 * v - 7);
    return { y, z };
  };
}
