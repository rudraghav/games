import * as T from 'three';
import { smartLanding } from './SmartTail';
import { isStockSurface, stockCoordinates } from './Replace';

// Intersect the stock shell with the sloping shoulder of a replacement.
// A sparse painted bumper can have no vertices on a particular sample line.
// Solve the two barycentric coordinates in the YZ plane at each station.
type Position = T.BufferAttribute | T.InterleavedBufferAttribute;
type Slice = { p: Position; index: T.BufferAttribute | null };
const sections = new WeakMap<
  Position,
  {
    index: Slice['index'];
    revision: number;
    positionRevision: number;
    rows: Map<string, Float64Array>;
  }
>();

export function shoulder(
  body: T.Group,
  sign: number,
  height: number,
  edge: number,
  back: number,
  tip: number,
  rise = sign < 0 ? -0.03 : 0.028,
  returns?: { stop: number; width: (u: number) => number; height?: (u: number) => number },
) {
  const parts: Slice[] = [];
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  body.traverseVisible((m) => {
    if (!(m instanceof T.Mesh) || !isStockSurface(m.name)) return;
    for (let parent = m.parent; parent && parent !== body; parent = parent.parent)
      if (/^(wheel_|door_)/.test(parent.name)) return;
    parts.push({ p: stockCoordinates(m, inverse), index: m.geometry.index });
  });
  if (!parts.length) return;
  // The skin and returns share 81 columns. Sample each side independently.
  // A missing grille or changed trim must invalidate only that component.
  const count = 40;
  const samples = new Float64Array(2 * count + 1);
  // Keep the nominal parameter for the rise, but sample the final position
  // after each end has followed its own wheel opening. Include these
  // stations in the cache key because trim can change either side.
  const stations = samples.map((_, i) => {
    const u = (i - count) / count;
    return returns?.width(u) ?? edge * u;
  });
  const levels = returns?.height
    ? samples.map((_, i) => returns.height!((i - count) / count))
    : undefined;
  const low = levels ? Math.min(...levels) : height - 0.031;
  const high = levels ? Math.max(...levels) : height + 0.031;
  const key = [
    sign,
    height,
    edge,
    back,
    tip,
    rise,
    ...(levels ?? []),
    ...stations.slice(0, 8),
    ...stations.slice(-8),
  ].join('/');
  function lowerBound(z: number) {
    let a = 0,
      b = stations.length;
    while (a < b) {
      const i = (a + b) >> 1;
      if (stations[i] < z) a = i + 1;
      else b = i;
    }
    return a;
  }
  for (const { p, index } of parts) {
    const revision = index?.version ?? 0;
    const positionRevision = 'data' in p ? p.data.version : p.version;
    let saved = sections.get(p);
    if (
      !saved ||
      saved.index !== index ||
      saved.revision !== revision ||
      saved.positionRevision !== positionRevision
    ) {
      saved = { index, revision, positionRevision, rows: new Map() };
      sections.set(p, saved);
    }
    let values = saved.rows.get(key);
    if (!values) {
      values = new Float64Array(samples.length);
      for (let i = 0; i + 2 < (index?.count ?? p.count); i += 3) {
        const a = index ? index.getX(i) : i,
          b = index ? index.getX(i + 1) : i + 1,
          c = index ? index.getX(i + 2) : i + 2;
        const ax = sign * p.getX(a),
          bx = sign * p.getX(b),
          cx = sign * p.getX(c);
        if (Math.max(ax, bx, cx) < back - 0.08) continue;
        const ay = p.getY(a),
          by = p.getY(b),
          cy = p.getY(c);
        if (Math.min(ay, by, cy) > high || Math.max(ay, by, cy) < low) continue;
        const az = p.getZ(a),
          bz = p.getZ(b),
          cz = p.getZ(c);
        const uy = by - ay,
          uz = bz - az,
          vy = cy - ay,
          vz = cz - az;
        const det = uy * vz - vy * uz;
        if (Math.abs(det) < 1e-10) continue;
        const start = lowerBound(Math.min(az, bz, cz));
        const end = Math.max(az, bz, cz);
        for (let j = start; j < stations.length && stations[j] <= end; j++) {
          const t = (j - count) / count,
            y = (levels?.[j] ?? height + rise * t * t) - ay,
            z = stations[j] - az;
          const u = (y * vz - z * vy) / det,
            v = (z * uy - y * uz) / det;
          if (u < -1e-5 || v < -1e-5 || u + v > 1.00001) continue;
          const x = ax + (bx - ax) * u + (cx - ax) * v;
          if (x > back - 0.025 && x < tip + 0.086) values[j] = Math.max(x, values[j]);
        }
      }
      if (saved.rows.size >= 6) saved.rows.delete(saved.rows.keys().next().value!);
      saved.rows.set(key, values);
    }
    for (let i = 0; i < samples.length; i++) samples[i] = Math.max(samples[i], values[i]);
  }
  // Fade a measurement out before an empty strip or a steep discontinuity.
  // A hard switch here draws a vertical crease in the clear coat. Use the
  // measured slope at each station and reject isolated steps and fasteners.
  const last = 2 * count;
  // Preserve the true skin before filling any gaps in the styling curve.
  // A bridge across a grille opening is not a place to fasten the bumper.
  const skin = samples.slice();
  // A duct, grille slot or plate pocket can expose a much deeper surface
  // for a few columns. Span the opening only if the adjacent sheets agree.
  // Keep wider openings and the unconnected ends on the fallback contour.
  for (let i = 1; i < last - 1; i++) {
    const left = samples[i];
    if (!left || Math.abs(left - samples[i - 1]) > 0.033 || left - samples[i + 1] < 0.054) continue;
    for (let j = i + 2; j <= Math.min(i + 8, last - 1); j++) {
      const right = samples[j];
      if (!right || right - samples[j - 1] < 0.054) continue;
      const slope = (right - left) / (j - i);
      if (
        Math.abs(slope) > 0.026 ||
        Math.abs(slope - (left - samples[i - 1])) > 0.019 ||
        Math.abs(slope - (samples[j + 1] - right)) > 0.019
      )
        break;
      for (let k = i + 1; k < j; k++) samples[k] = left + (k - i) * slope;
      i = j - 1;
      break;
    }
  }
  const weight = (a: number, b: number) =>
    !a || !b ? 0 : 1 - T.MathUtils.smoothstep(Math.abs(a - b), 0.036, 0.093);
  const confidence = samples.map((x, i) => {
    const neighbour = (delta: number) => samples[T.MathUtils.clamp(i + delta, 0, last)];
    return Math.min(
      ...[-1, 1].map((side) => {
        const n = neighbour(side);
        return weight(x, n) * (0.5 + 0.5 * weight(n, neighbour(side * 2)));
      }),
    );
  });
  // A run across most of the car gives much stronger evidence for the
  // original mounting line than the nominal length of the vehicle.
  const broad =
    confidence[count] > 0.8 && confidence.reduce((sum, w) => sum + w, 0) > 0.59 * samples.length;
  // Returning to a nominal nose length near the arch can create a second
  // bulge. Follow a continuous receding quarter. Bridge a missing outer
  // strip to its known arch stop instead of turning towards the nose again.
  const corners = new Float64Array(samples.length);
  if (returns)
    for (const side of [-1, 1]) {
      const at = (i: number) => count + side * i;
      let start = 32;
      while (
        start >= 27 &&
        (!samples[at(start)] || confidence[at(start)] < 0.45 || samples[at(start)] < returns.stop)
      )
        start--;
      if (start < 27) continue;
      const first = samples[at(start)];
      if (first - returns.stop > 0.59 || first > samples[at(start - 2)] + 0.025) continue;
      let depth = first + 0.001,
        lastGood = start;
      for (let j = start; j < count; j++) {
        // Bridge a narrow pocket just before an exposed arch. A point on
        // its inner wall must not drag the folded edge through the fender.
        const value =
          Math.max(
            samples[at(j)],
            j < 39 ? samples[at(j + 1)] : 0,
            j < 38 ? samples[at(j + 2)] : 0,
          ) + 0.001;
        if (value > depth + 0.03 || value < depth - 0.106 || value < returns.stop - 0.025) break;
        corners[at(j)] = depth = T.MathUtils.clamp(
          value,
          returns.stop,
          Math.min(depth, returns.stop + 0.106 * (count - j)),
        );
        lastGood = j;
      }
      for (let j = lastGood + 1; j <= count; j++) {
        corners[at(j)] = T.MathUtils.lerp(depth, returns.stop, (j - lastGood) / (count - lastGood));
      }
    }
  function tangent(row: Float64Array, i: number) {
    if (!i || i === last) return 0;
    const prev = row[i] - row[i - 1],
      next = row[i + 1] - row[i];
    return prev * next > 0 ? (2 * prev * next) / (prev + next) : 0;
  }
  const profile = (z: number, fallback: number) => {
    const index = T.MathUtils.clamp(count + (z * count) / edge, 0, last);
    const a = Math.min(last - 1, Math.floor(index)),
      b = a + 1,
      t = index - a;
    const w = T.MathUtils.smoothstep(t, 0, 1);
    const interpolate = (row: Float64Array) =>
      T.MathUtils.lerp(row[a], row[b], w) +
      t * (1 - t) * ((1 - t) * tangent(row, a) - t * tangent(row, b));
    const valid = interpolate(confidence);
    const x = interpolate(samples);
    const measured = T.MathUtils.lerp(
      fallback,
      x + 0.001,
      valid *
        (1 -
          T.MathUtils.smoothstep(
            Math.abs(x - fallback),
            broad ? 0.265 : 0.091,
            broad ? 0.365 : 0.142,
          )),
    );
    if (!returns) return measured;
    const nominal = T.MathUtils.lerp(
      measured,
      fallback,
      T.MathUtils.smoothstep(Math.abs(z / edge), 0.83, 1),
    );
    return T.MathUtils.lerp(corners[a] || nominal, corners[b] || nominal, w);
  };
  function seat(u: number, x: number, z: number, reach = 0.04) {
    const i = Math.round(u * last);
    if (i < 2 || i > last - 2 || Math.abs(z - stations[i]) > 1e-6) return;
    const distance = sign * x - skin[i];
    // A deep pocket or a surface proud of the new skin would reverse the
    // return. Keep the old concealed flange there. Check both neighbours
    // against unfilled measurements so a projecting badge cannot become a seat.
    if (
      !skin[i] ||
      distance < 0.00015 ||
      distance > reach ||
      Math.abs(skin[i] - skin[i - 1]) > 0.046 ||
      Math.abs(skin[i] - skin[i + 1]) > 0.046
    )
      return;
    return sign * skin[i];
  }
  return Object.assign(profile, { seat });
}

// The 930's two rubber guards crest just below the stop lenses. The
// straight valance cut leaves their tips suspended. Trace each crown in
// the space behind the quarter panel, keeping the main ledge intact.
export function overriderCaps(body: T.Group, depth: number, base: number, lens: number) {
  const trim = body.getObjectByName('trim_0');
  if (!(trim instanceof T.Mesh) || !trim.visible) return [];
  body.updateWorldMatrix(true, true);
  const p = stockCoordinates(trim, body.matrixWorld.clone().invert());
  const ix = trim.geometry.index?.array;
  type Sample = { along: number; y: number };
  const sides: Sample[][] = [[], []];
  function record(x: number, y: number, z: number) {
    if (x < depth || y < base || y > lens) return;
    sides[z < 0 ? 0 : 1].push({ along: z, y: Math.min(lens, y + 0.0001) });
  }
  // Include the intersections with the old cut plane. The widest part of
  // the remaining rubber can lie halfway along a coarse triangle edge.
  for (let i = 0; i + 2 < (ix?.length ?? p.count); i += 3) {
    const a = ix?.[i] ?? i,
      b = ix?.[i + 1] ?? i + 1,
      c = ix?.[i + 2] ?? i + 2;
    if (
      Math.max(p.getX(a), p.getX(b), p.getX(c)) < depth ||
      Math.max(p.getY(a), p.getY(b), p.getY(c)) < base ||
      Math.min(p.getY(a), p.getY(b), p.getY(c)) > lens
    )
      continue;
    for (let j = 0; j < 3; j++) {
      const k = i + j,
        l = i + ((j + 1) % 3),
        u = ix?.[k] ?? k,
        v = ix?.[l] ?? l;
      const y = p.getY(u);
      record(p.getX(u), y, p.getZ(u));
      if ((y - base) * (p.getY(v) - base) >= 0) continue;
      const t = (base - y) / (p.getY(v) - y);
      record(
        T.MathUtils.lerp(p.getX(u), p.getX(v), t),
        base,
        T.MathUtils.lerp(p.getZ(u), p.getZ(v), t),
      );
    }
  }
  const rims = sides.map((points) => {
    const rim: Sample[] = [];
    for (const c of points.sort((a, b) => a.along - b.along || b.y - a.y)) {
      if (rim.at(-1)?.along === c.along) continue;
      // Upper convex chain encloses all referenced rubber without
      // extending a horizontal cut through the lens or engine lid.
      while (rim.length > 1) {
        const b = rim.at(-1)!,
          a = rim.at(-2)!;
        if ((b.y - a.y) * (c.along - b.along) > (c.y - b.y) * (b.along - a.along)) break;
        rim.pop();
      }
      rim.push(c);
    }
    return rim;
  });
  for (const rim of rims) {
    if (rim.length < 3) return [];
    const width = rim.at(-1)!.along - rim[0].along;
    if (width < 0.04 || width > 0.16) return [];
  }
  return rims;
}

// Some hand-fitted caps use a known top profile but a flat stock cut.
// Follow only supported portions of this profile. Keep the original lap
// over ducts, the end caps and isolated posts. The first return must
// land before the second ring turns down inside the car.
export function backedReturn(
  point: (u: number) => [number, number, number],
  sample: NonNullable<ReturnType<typeof shoulder>>,
  inner: number,
  base: number,
  overlap: number,
) {
  const row = Array.from({ length: 81 }, (_, i) => {
    const [x, y, z] = point(i / 40 - 1);
    const reach = Math.min(0.112, (Math.abs(x) - inner) * 0.58);
    const seat = sample.seat(i / 80, x, z, reach);
    return { along: z, top: y, seat };
  });
  const rim = row.map(({ along, top, seat }, i) => {
    const wall =
      seat !== undefined && row[i - 1]?.seat !== undefined && row[i + 1]?.seat !== undefined;
    return { along, y: wall ? T.MathUtils.clamp(top - overlap, base, base + 0.032) : base };
  });
  for (const step of [1, -1]) {
    for (let i = step > 0 ? 1 : 79; i >= 0 && i <= 80; i += step) {
      const near = rim[i - step];
      const span = Math.abs(rim[i].along - near.along);
      rim[i].y = Math.min(rim[i].y, near.y + 0.5 * span);
    }
  }
  return {
    seats: row.map((s) => s.seat),
    rim: rim.some((r) => r.y > base + 0.002)
      ? rim.filter((r, i) => !i || i === 80 || r.y !== rim[i - 1].y || r.y !== rim[i + 1].y)
      : undefined,
  };
}

// Follow gradual changes across the measured panel without drawing every
// grille bar into the painted finish. Keep the two arch returns fixed.
export function flangeCurve(sample: (u: number) => number) {
  const n = 80;
  const raw = Array.from({ length: n + 1 }, (_, i) => sample((i * 2) / n - 1));
  let row = raw;
  for (let pass = 0; pass < 5; pass++) {
    const next = row.slice();
    for (let i = 1; i < n; i++) {
      const mean = (row[i - 1] + row[i + 1]) * 0.5;
      const step = Math.abs(mean - row[i]);
      // Keep at most 2 mm of fairing error along a continuous run. Ease
      // across discontinuities where the scan crosses an aperture.
      const lock = 1 - T.MathUtils.smoothstep(step, 0.002, 0.016);
      const fair = T.MathUtils.lerp(row[i], mean, 0.42);
      next[i] = T.MathUtils.lerp(
        fair,
        T.MathUtils.clamp(fair, raw[i] - 0.002, raw[i] + 0.002),
        lock,
      );
    }
    row = next;
  }
  const slope = row.map((value, i) => {
    if (!i) return row[1] - value;
    if (i === n) return value - row[n - 1];
    const a = value - row[i - 1],
      b = row[i + 1] - value;
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  return (u: number) => {
    const k = T.MathUtils.clamp(((u + 1) * n) / 2, 0, n);
    const i = Math.min(n - 1, Math.floor(k)),
      t = k - i;
    return (
      T.MathUtils.lerp(row[i], row[i + 1], t * t * (3 - 2 * t)) +
      t * (1 - t) * ((1 - t) * slope[i] - t * slope[i + 1])
    );
  };
}

// Perimeter samples from both shoulders of the E36 shell at the panel
// joint. Arc-length stations follow the quarter even when rays along X
// would miss it. The main lamp strip starts at .655 m, above the joint.
// Horizontal section of the 760Li body_23 just below the kidneys and above
// the rub strip. Equal arc distances keep the outer ducts on the curved
// corners. Stop 16 mm before the arch so the rolled end can meet the cut.
export const e66Nose = {
  height: 0.558,
  archBase: 0.195,
  x: [
    2.56, 2.56, 2.557, 2.554, 2.549, 2.543, 2.539, 2.536, 2.531, 2.526, 2.518, 2.509, 2.502, 2.492,
    2.482, 2.473, 2.463, 2.452, 2.44, 2.428, 2.413, 2.399, 2.383, 2.365, 2.34, 2.311, 2.282, 2.249,
    2.213, 2.181, 2.147, 2.117, 2.104,
  ],
  z: [
    0, 0.035, 0.07, 0.105, 0.139, 0.173, 0.208, 0.242, 0.277, 0.311, 0.345, 0.378, 0.412, 0.446,
    0.479, 0.512, 0.546, 0.579, 0.611, 0.644, 0.676, 0.707, 0.738, 0.767, 0.792, 0.812, 0.828,
    0.841, 0.852, 0.862, 0.872, 0.883, 0.89,
  ],
};
const e36Nose = {
  x: [
    2.125, 2.124, 2.122, 2.117, 2.11, 2.098, 2.086, 2.073, 2.059, 2.045, 2.032, 2.018, 2.005, 1.983,
    1.949, 1.901, 1.85,
  ],
  z: [
    0, 0.055, 0.109, 0.164, 0.218, 0.271, 0.325, 0.378, 0.431, 0.484, 0.537, 0.59, 0.643, 0.693,
    0.734, 0.76, 0.779,
  ],
};
const e36Tail = {
  x: [
    2.151, 2.149, 2.147, 2.142, 2.136, 2.128, 2.119, 2.109, 2.093, 2.073, 2.028, 1.977, 1.92, 1.856,
    1.789, 1.722, 1.655,
  ],
  z: [
    0, 0.067, 0.135, 0.202, 0.269, 0.336, 0.403, 0.469, 0.535, 0.598, 0.659, 0.7, 0.724, 0.742,
    0.751, 0.757, 0.765,
  ],
};
export function e36Seam(front: boolean) {
  return front ? e36Nose : e36Tail;
}

// Measured lower edges of the primary lens assemblies. The 930 shares a
// lamp mesh with the two lower reflectors. The spare wheel on these Gs
// pushes the nominal rear plane beyond the real mounting panel.
export const turboLampEdge = 0.483;
const rearEdges: Partial<Record<string, number>> = {
  p930: turboLampEdge,
  bmwm6e63: 0.71,
  cmu000764: 0.625,
  cmu000690: 0.696,
};
export function rearLanding(id: string) {
  if (id === 'scsmart16') return smartLanding;
  if (id === 'bmwm3e36') return 0.596;
  const edge = rearEdges[id];
  // The Porsche uses a nearly flat seam. The G-Class corners rise 28 mm.
  return edge === undefined ? undefined : edge - (id === 'p930' ? 0.006 : 0.039);
}

// A fixed percentage of the beltline can engulf short headlamps or low
// taillights. Only let two complete, symmetrically seated fixtures
// reduce the height of a bumper. Ignore fog lamps and unused trim.
export function lampClearance(
  body: T.Group,
  front: boolean,
  nominal: number,
  floor: number,
  half: number,
  width: number,
) {
  const sign = front ? -1 : 1;
  const kind = front ? 'front' : 'rear';
  const guide = body.children.find(
    (o) => o.userData.lamp === kind && Number.isFinite(o.userData.bottom),
  );
  if (guide)
    return T.MathUtils.clamp(
      guide.userData.bottom - (front ? 0.009 : 0.037),
      Math.min(floor + 0.18, nominal),
      nominal,
    );
  const area = front ? /^headlight(?:_|$)/ : /^(?:taillight|rear_lamp)(?:_|$)/;
  const lamps = [Infinity, Infinity],
    hits = [0, 0];
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  const p = new T.Vector3();
  body.traverseVisible((o) => {
    if (!(o instanceof T.Mesh) || !area.test(o.name) || /fog|spot|rally|cover/i.test(o.name))
      return;
    const relative = inverse.clone().multiply(o.matrixWorld);
    const { position } = o.geometry.attributes;
    const ix = o.geometry.index;
    const count = ix?.count ?? position.count;
    for (let i = 0; i < count; i += Math.max(1, Math.floor(count / 3500))) {
      p.fromBufferAttribute(position, ix ? ix.getX(i) : i).applyMatrix4(relative);
      if (
        p.x * sign < half - 0.45 ||
        Math.abs(p.z) < width * 0.35 ||
        Math.abs(p.z) > width * 1.1 ||
        p.y < floor + 0.165 ||
        p.y > nominal + 0.07
      )
        continue;
      const s = p.z < 0 ? 0 : 1;
      lamps[s] = Math.min(lamps[s], p.y);
      hits[s]++;
    }
  });
  if (hits.some((n) => n < 3) || Math.abs(lamps[0] - lamps[1]) > 0.028) return nominal;
  const gap = front ? 0.009 : 0.037;
  return T.MathUtils.clamp(
    Math.min(...lamps) - gap,
    Math.max(floor + 0.206, nominal - 0.215),
    nominal,
  );
}

// Reviewed low fixtures where the usual bilateral sampling misses a lens.
// Names, not a baked-in height, identify the critical surface. This covers
// single lamps, inboard brake lights and long, sharply swept covers. Only
// triangles still present on this build count (a cut can share positions).
const lowFront: Partial<Record<string, string[]>> = {
  nisssilvias13: ['headlight_lenses', 'indicator_corner'],
  dmisagaris: ['headlight_lenses'],
  paghroadster: ['headlight_24'],
  hyunsonata09: ['headlight_18'],
  fordgt40mk2: ['headlight_22'],
  dmi355: ['headlight_lenses'],
  por907lh: ['headlight_lenses'],
  chap2d: ['headlight_lenses'],
  hyucreta: ['headlight_21'],
  toyzenix: ['headlight_21'],
  alfa33: ['headlight_projector'],
  paganizondac12: ['headlight_25'],
  fer250gto: ['headlight_1'],
  buigsx455: ['headlight_27'],
  mincountryman: ['headlight_10', 'headlight_11'],
  bmwm3e46: ['headlight_11', 'headlight_12', 'headlight_13'],
  nisaltima: ['headlight_44'],
  oxx6000: ['headlight_7', 'headlight_cover_30'],
  ponfierogt: ['headlight_34', 'headlight_35'],
  lamveneno: ['headlight_cover_veneno', 'headlight_62'],
  lamdiablosv: ['headlight_14'],
  lammiura: ['headlight_fog_miura', 'headlight_fog_miura_round'],
  alftipo33tt12: ['headlight_16'],
  rollcullinanstandard: ['headlight_9'],
  // The Granta's lower pair shares the main headlamp geometry.
  cmu000200: ['headlight_9'],
};
const lowRear: Partial<Record<string, string[]>> = {
  dmicosmo: ['taillight_rear', 'taillight_reverse'],
  dmi125p: ['taillight_reverse', 'taillight_rear'],
  dmisagaris: ['taillight_rear'],
  silver33: ['taillight_cover'],
  isetta57: ['taillight_cover'],
  porterbox: ['taillight_cover'],
  pv4saloon: ['taillight_cover'],
  cobra289: ['taillight_cover'],
  tudor30: ['taillight_cover'],
  fi500f: ['taillight_cover'],
  capri3: ['taillight_cover'],
  mcl765lt: ['taillight_25'],
  raf2203: ['taillight_cover'],
  multim25: ['taillight_cover'],
  aub851: ['taillight_cover'],
  ulster31: ['taillight_cover'],
  mercw123: ['taillight_cover'],
  fer296gtb: ['taillight_21'],
  carry19: ['taillight_cover'],
  must68cvt: ['taillight_22'],
  zil130: ['taillight_cover'],
  imp63: ['taillight_cover'],
  arinomad: ['taillight_cover'],
  twizy: ['taillight_lower'],
  lamrevuelto: ['taillight_18'],
  dkwmonza: ['taillight_cover'],
  dmi2cv: ['taillight_rear'],
  mer170s: ['taillight_13', 'taillight_15'],
  chevelcaminostandard: ['taillight_19', 'taillight_21'],
  oxdaily82: ['taillight_8', 'taillight_12'],
  formodelt: ['taillight_71'],
  peu404pickup: ['taillight_1', 'taillight_3'],
  catsuper7: ['taillight_11', 'taillight_12'],
  toyokijangkf60: ['taillight_7', 'taillight_12', 'taillight_13'],
  fiatstradastandard: ['taillight_14'],
  paganizondac12: ['taillight_26'],
  oxtitan92: ['taillight_7', 'taillight_11'],
  // The BJ40 spare extends past the lens plane. The Miller-Meteor's
  // vertical lamp tips sit below its inboard row of round lamps.
  cmu000907: ['taillight_60', 'taillight_64'],
  cmu000568: ['taillight_16', 'taillight_17'],
  cmu000598: ['taillight_36'],
  cmu000970: ['taillight_66'],
  // The KM420 spare projects 205 mm beyond the lower pair of stop lights.
  km420: ['taillight_cover'],
  starlight: ['taillight_cover'],
  // Side reflectors share the stop-lamp mesh on both cars. Probe the
  // lowest referenced edge before raising the corners around the arch.
  por907lh: ['taillight_cover'],
  forp69: ['taillight_cover'],
  mahthar3custom: ['taillight_15'],
  mahroxx: ['taillight_24'],
  hyucreta: ['taillight_26'],
  mustang05gt: ['taillight_20'],
  fer599gto: ['taillight_11'],
};

export function lampLimit(body: T.Group, model: string, front: boolean) {
  const names = (front ? lowFront : lowRear)[model];
  const kind = front ? 'front' : 'rear';
  if (!names && !(front && model === 'subcrosstrekbaja')) return;
  let bottom = Infinity;
  for (const o of body.children)
    if (o.visible && o.userData.lamp === kind && Number.isFinite(o.userData.bottom))
      bottom = Math.min(bottom, o.userData.bottom);
  if (names) {
    body.updateWorldMatrix(true, true);
    const inverse = body.matrixWorld.clone().invert();
    const p = new T.Vector3();
    body.traverseVisible((o) => {
      if (!(o instanceof T.Mesh) || !names.includes(o.name)) return;
      const m = inverse.clone().multiply(o.matrixWorld);
      const position = o.geometry.attributes.position;
      const index = o.geometry.index;
      const n = index?.count ?? position.count;
      for (let i = 0; i < n; i++) {
        p.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(m);
        bottom = Math.min(bottom, p.y);
      }
    });
  }
  if (!Number.isFinite(bottom)) return;
  // Rear corners rise another 28 mm at the wheel arch.
  return Math.max(0.244, bottom - (front ? 0.009 : 0.037));
}

// Lower the intake, outlet and accessory mounts together on shallow noses.
// Keep the top row below the lamp even with the additional Rally lift.
export function lampFloor(floor: number, limit: number | undefined, rally: boolean) {
  if (limit === undefined) return floor;
  return Math.min(floor, Math.max(0.111, limit - 0.201) - (rally ? 0.035 : 0));
}
