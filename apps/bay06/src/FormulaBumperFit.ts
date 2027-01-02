import { MathUtils, Mesh, type Group } from 'three';
import { isStockSurface, stockCoordinates } from './Replace';

type Probe = { x: number; z: number; hit?: number };
type Post = { postX: number; postY: number; postZ: number };

// Locate the underside of the surviving nose or floor from below. Read
// only referenced triangles, after separating the factory wing assembly.
// Project a whole row at once to avoid a scene raycast per post vertex.
function underside(body: Group, probes: Probe[], bottom: number, top: number) {
  const row = probes.slice().sort((a, b) => a.z - b.z);
  const first = row[0].z,
    last = row[row.length - 1].z;
  const start = Math.min(...row.map((p) => p.x)),
    end = Math.max(...row.map((p) => p.x));
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  body.traverseVisible((o) => {
    if (!(o instanceof Mesh) || !isStockSurface(o.name)) return;
    for (let n = o.parent; n && n !== body; n = n.parent)
      if (/^(wheel_|door_)/.test(n.name)) return;
    const p = stockCoordinates(o, inverse);
    const ix = o.geometry.index?.array;
    for (let i = 0; i + 2 < (ix?.length ?? p.count); i += 3) {
      const a = ix?.[i] ?? i,
        b = ix?.[i + 1] ?? i + 1,
        c = ix?.[i + 2] ?? i + 2;
      const ax = p.getX(a),
        bx = p.getX(b),
        cx = p.getX(c);
      const left = Math.min(ax, bx, cx),
        right = Math.max(ax, bx, cx);
      if (left > end || right < start) continue;
      const az = p.getZ(a),
        bz = p.getZ(b),
        cz = p.getZ(c);
      const low = Math.min(az, bz, cz),
        high = Math.max(az, bz, cz);
      if (low > last || high < first) continue;
      const ay = p.getY(a),
        by = p.getY(b),
        cy = p.getY(c);
      if (Math.min(ay, by, cy) > top || Math.max(ay, by, cy) < bottom) continue;
      const det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(det) < 1e-10) continue;
      let lo = 0,
        hi = row.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (row[mid].z < low) lo = mid + 1;
        else hi = mid;
      }
      for (let j = lo; j < row.length && row[j].z <= high; j++) {
        const q = row[j];
        if (q.x < left || q.x > right) continue;
        const u = ((q.x - ax) * (cz - az) - (q.z - az) * (cx - ax)) / det;
        const v = ((q.z - az) * (bx - ax) - (q.x - ax) * (bz - az)) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const y = ay + (by - ay) * u + (cy - ay) * v;
        if (y >= bottom && y <= top && (q.hit === undefined || y < q.hit)) q.hit = y;
      }
    }
  });
}

// Each front support has two 75 mm long edges. An asymmetric nose may
// slope in both directions. Never mirror or average the opposite edge.
export function postSeat(body: Group, s: Post) {
  const rows: Probe[][] = [];
  // On the F2001 only the centreline intersects the thin retained pylon.
  for (const side of [-1, 1])
    for (const edge of [-1, 0, 1])
      rows.push(
        Array.from({ length: 9 }, (_, i) => ({
          x: s.postX + (i / 8 - 0.5) * 0.075,
          z: s.postZ * side + edge * 0.021,
        })),
      );
  underside(body, rows.flat(), s.postY - 0.03, s.postY + 0.021);
  return (side: number, edge: number, u: number) => {
    const row = rows[(side < 0 ? 0 : 3) + edge + 1];
    const i = Math.round(u * 8),
      h = row[i].hit;
    if (h === undefined) return s.postY;
    // Only follow sections spanning at least three adjacent samples.
    const first = MathUtils.clamp(i - 1, 0, 6);
    for (let j = first; j < first + 3; j++) {
      const height = row[j].hit;
      if (height === undefined || Math.abs(height - h) > 0.012) return s.postY;
    }
    return h;
  };
}

type Floor = readonly [number, number, number, number, number, number];

// The old cars have different load paths. The M23 carries a bare gearbox
// and transverse suspension links. The F2001 has two thin vertical webs.
// Read the contact edge of each separately, never infer the opposite side.
export function floorMounts(body: Group, seat: Floor, webs: boolean) {
  const [start, entry, , , cut] = seat;
  const edges: Probe[][] = [];
  for (const s of [-1, 1])
    for (const edge of [-1, 1]) {
      edges.push(
        Array.from({ length: 9 }, (_, i) => ({
          x: start + (webs ? 0.046 + (0.109 * i) / 8 : 0.024 + (0.066 * i) / 8),
          z: s * (webs ? 0.186 + edge * 0.00445 : 0.048 + edge * 0.009),
        })),
      );
    }
  const base = webs ? entry - 0.053 : entry + 0.018;
  underside(body, edges.flat(), base - 0.002, base + 0.002);
  if (edges.some((row) => row.some((q) => q.hit === undefined))) return;
  return (side: number, u: number, v: number, w: number): [number, number, number] => {
    const q = edges[(side < 0 ? 0 : 2) + w][Math.round(u * 8)];
    // The web butts against the retained 9 mm plate, then rolls up to
    // enter the replacement deck. A gearbox shoe only bridges the gap
    // from the deck to the first measured metal above it.
    const bottom = webs ? q.hit! + MathUtils.smoothstep(u, 0, 1) * (entry - q.hit!) : entry - 0.003;
    return [q.x, MathUtils.lerp(bottom, webs ? cut : q.hit!, v), q.z];
  };
}

// A diffuser can rise above the low centre pan, or turn up only near the
// tyres. Check the full usable floor width on a fixed grid. A single lip,
// thin stay or steep web must never be mistaken for a shelf.
function raisedShelves(body: Group, [start, entry, , span, ceiling, spine]: Floor) {
  const width = span - 0.009;
  const columns = 216;
  const step = (width * 2) / columns;
  const rows = Array.from({ length: columns + 1 }, (_, i) => {
    const z = i * step - width;
    const samples: Probe[] = [0, 0.008, 0.016, 0.024, 0.031, 0.038, 0.046].map((dx) => ({
      x: start + dx,
      z,
    }));
    return { z, samples };
  });
  underside(
    body,
    rows.flatMap((r) => r.samples),
    entry - 0.052,
    ceiling - 0.008,
  );
  const shelf = rows.map(({ z, samples }) => {
    if (Math.abs(z) < spine + 0.008) return;
    const h = samples.map((q) => q.hit ?? Infinity);
    if (
      !h.every(Number.isFinite) ||
      h[0] < entry + 0.018 ||
      Math.max(...h) - Math.min(...h) > 0.026
    )
      return;
    for (let i = 1; i < h.length; i++) if (Math.abs(h[i] - h[i - 1]) > 0.006) return;
    return h;
  });
  const continuous = shelf.map(
    (h, i) =>
      h &&
      [i - 1, i + 1].every(
        (j) => shelf[j] && h.every((v, k) => Math.abs(v - shelf[j]![k]) < step * 0.85),
      ),
  );
  const rims: { along: number; y: number }[][] = [];
  const offsets = [new Float64Array(rows.length), new Float64Array(rows.length)];
  const weights = new Float64Array(rows.length);
  for (let i = 0; i < rows.length;) {
    if (!continuous[i]) {
      i++;
      continue;
    }
    const first = i;
    while (continuous[i]) i++;
    if (i - first < 8 || (i - first - 1) * step < 0.026) continue;
    const rim = [];
    for (let j = first; j < i; j++) {
      const h = shelf[j]!;
      rim.push({ along: rows[j].z, y: Math.max(...h) + 0.008 });
    }
    rims.push(rim);
    // Round the cheeks outside the measured seat. Keep full contact from
    // the leading edge to the last retained cross-section, 16 mm aft.
    const blend = Math.ceil(0.067 / step);
    for (let j = Math.max(0, first - blend); j < Math.min(rows.length, i + blend); j++) {
      const k = MathUtils.clamp(j, first, i - 1);
      const w = 1 - MathUtils.smoothstep(Math.abs(j - k), 0, blend);
      if (w <= weights[j]) continue;
      weights[j] = w;
      for (const edge of [0, 1]) {
        // Keep the rolled margin under a lower neighbouring gearbox.
        const local = rows[j].samples[edge * 2].hit;
        const margin = local === undefined ? Infinity : Math.max(0, local - entry);
        offsets[edge][j] = Math.min(margin, (shelf[k]![edge * 2] - entry) * w);
      }
    }
  }
  if (![-1, 1].every((s) => rims.some((r) => s * r[0].along > 0))) return;
  return {
    rims,
    width,
    raised: true,
    columns: columns / 3,
    offset(t: number, dx: number) {
      const f = MathUtils.clamp(((t + 1) * columns) / 2, 0, columns);
      const i = Math.min(columns - 1, Math.floor(f));
      const sample = (a: Float64Array) => MathUtils.lerp(a[i], a[i + 1], f - i);
      return (
        MathUtils.lerp(sample(offsets[0]), sample(offsets[1]), Math.min(1, dx / 0.016)) *
        (1 - MathUtils.smoothstep(dx, 0.016, 0.24))
      );
    },
  };
}

// The old diffuser cut leaves 46 mm of the factory floor at its entrance.
// Sample four cross sections to find continuous shelf material, then keep
// the first 16 mm for a lap joint. The cut must never enter the spine,
// the gearbox or the beam wing over the diffuser.
export function diffuserSeat(body: Group, seat: Floor) {
  // Use the same source boundary for every tunnel count.
  const columns = 48;
  const [start, entry, , span, ceiling, spine] = seat;
  const rows = Array.from({ length: columns + 1 }, (_, i) => {
    const z = span * 0.908 * ((i / columns) * 2 - 1);
    const samples: Probe[] = [0, 0.016, 0.031, 0.046].map((dx) => ({ x: start + dx, z }));
    return { z, samples };
  });
  underside(
    body,
    rows.flatMap((r) => r.samples),
    entry - 0.052,
    Math.min(ceiling - 0.008, entry + 0.059),
  );
  const measured = rows.map(({ z, samples }) => {
    if (Math.abs(z) < spine + 0.008) return;
    const heights = samples.map((s) => s.hit ?? Infinity);
    if (Math.max(...heights) - Math.min(...heights) > 0.026 || !heights.every(Number.isFinite))
      return;
    return { seat: heights[0], limit: Math.max(...heights) + 0.008 };
  });
  const profile = measured.map((s, i) => {
    if (!s) return;
    for (const j of [i - 1, i + 1]) {
      const other = measured[j];
      if (
        !other ||
        Math.abs(s.seat - other.seat) > 0.013 ||
        Math.abs(s.limit - other.limit) > 0.013
      )
        return;
    }
    return s;
  });
  const rims: { along: number; y: number }[][] = [];
  const offsets = new Float64Array(profile.length);
  for (let i = 0; i < profile.length;) {
    if (!profile[i]) {
      i++;
      continue;
    }
    const first = i;
    while (profile[i]) i++;
    if (i - first < 4) continue;
    rims.push(rows.slice(first, i).map(({ z }, j) => ({ along: z, y: profile[first + j]!.limit })));
    // Mate to the retained floor. Ease the two outermost samples back
    // into the original entrance to avoid a sharp edge over an opening.
    for (let j = first; j < i; j++) {
      const edge = Math.min(j - first, i - 1 - j);
      const weight = edge === 0 ? 0.5 : 1;
      offsets[j] = (profile[j]!.seat - entry) * weight;
    }
  }
  if (!rims.length) {
    const raised = raisedShelves(body, seat);
    if (raised) return raised;
  }
  return {
    rims,
    width: span * 0.908,
    raised: false,
    columns,
    offset: (t: number) => {
      const f = MathUtils.clamp((t + 1) * columns * 0.5, 0, columns);
      const i = Math.min(columns - 1, Math.floor(f));
      return MathUtils.lerp(offsets[i], offsets[i + 1], f - i);
    },
  };
}
