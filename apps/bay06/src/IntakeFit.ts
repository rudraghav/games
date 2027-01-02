import { Mesh, type Group, type BufferAttribute, type InterleavedBufferAttribute } from 'three';
import { stockCoordinates } from './Replace';
import { glazed } from './GlassPrint';
import type { Vehicle } from './model';

export type Skin = {
  position: BufferAttribute | InterleavedBufferAttribute;
  index: BufferAttribute | null;
  trim?: boolean;
};

// Cast a regular grid of parallel rays onto the actual triangles. A single
// triangle may span the entire bonnet, so interpolating neighbouring vertices
// from the roof, grille or wing is unreliable. Missing samples stay empty.
export function panelMap(
  parts: Skin[],
  length: number,
  halfWidth: number,
  height: number,
  side = 0,
  sideMinimum = 0.68,
) {
  const cols = 192,
    rows = side ? 96 : 48;
  const scaleX = cols / length;
  const extent = side ? height : halfWidth * 1.1;
  const scaleV = rows / extent;
  const middle = side ? 0 : rows / 2;
  const values = new Float32Array((cols + 1) * (rows + 1));
  const minimum = side ? halfWidth * sideMinimum : height * 0.27;
  const maximum = side ? halfWidth * 1.11 : height * 1.035;
  for (const { position: p, index } of parts) {
    const indices = index?.array;
    const count = indices?.length ?? p.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const a = indices?.[i] ?? i,
        b = indices?.[i + 1] ?? i + 1,
        c = indices?.[i + 2] ?? i + 2;
      const ha = side ? side * p.getZ(a) : p.getY(a);
      const hb = side ? side * p.getZ(b) : p.getY(b);
      const hc = side ? side * p.getZ(c) : p.getY(c);
      if (Math.max(ha, hb, hc) < minimum || Math.min(ha, hb, hc) > maximum) continue;
      const va = (side ? p.getY(a) : p.getZ(a)) * scaleV + middle;
      const vb = (side ? p.getY(b) : p.getZ(b)) * scaleV + middle;
      const vc = (side ? p.getY(c) : p.getZ(c)) * scaleV + middle;
      const vMin = Math.max(0, Math.ceil(Math.min(va, vb, vc)));
      const vMax = Math.min(rows, Math.floor(Math.max(va, vb, vc)));
      if (vMin > vMax) continue;
      const xa = p.getX(a) * scaleX + cols / 2,
        xb = p.getX(b) * scaleX + cols / 2,
        xc = p.getX(c) * scaleX + cols / 2;
      const xMin = Math.max(0, Math.ceil(Math.min(xa, xb, xc)));
      const xMax = Math.min(cols, Math.floor(Math.max(xa, xb, xc)));
      if (xMin > xMax) continue;
      const ux = xb - xa,
        uy = vb - va,
        vx = xc - xa,
        vy = vc - va;
      const det = ux * vy - uy * vx;
      if (Math.abs(det) < 1e-10) continue;
      for (let y = vMin; y <= vMax; y++) {
        const row = y * (cols + 1);
        for (let x = xMin; x <= xMax; x++) {
          const u = ((x - xa) * vy - (y - va) * vx) / det;
          const v = ((y - va) * ux - (x - xa) * uy) / det;
          if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
          const h = ha + (hb - ha) * u + (hc - ha) * v;
          if (h >= minimum && h <= maximum && h > values[row + x]) values[row + x] = h;
        }
      }
    }
  }
  return (x: number, v: number) => {
    const col = x * scaleX + cols / 2,
      row = v * scaleV + middle;
    if (col < 0 || col > cols || row < 0 || row > rows) return 0;
    const i = Math.min(cols - 1, Math.floor(col)),
      j = Math.min(rows - 1, Math.floor(row));
    const start = i + j * (cols + 1),
      u = col - i,
      t = row - j;
    const a = values[start],
      b = values[start + 1],
      c = values[start + cols + 1],
      d = values[start + cols + 2];
    // Never interpolate between a roof and the floor of an open cabin.
    if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > 0.075)
      return values[Math.round(col) + Math.round(row) * (cols + 1)];
    return (a * (1 - u) + b * u) * (1 - t) + (c * (1 - u) + d * u) * t;
  };
}

// Panoramic roofs can be the only continuous surface over a cabin. Keep
// their triangles separate from cuttable panels, even for a flush fit.
const supportMaps = new WeakMap<
  Skin['position'],
  { parts: Skin[]; sample: ReturnType<typeof panelMap> }
>();
export function bondedRoof(body: Group, info: Vehicle) {
  const parts: Skin[] = [];
  body.traverseVisible((o) => {
    if (!(o instanceof Mesh)) return;
    // This Challenger's black vinyl hardtop shares its upholstery mesh.
    const vinyl = info.id === 'dodchallengerfirstgener' && o.name === 'interior_15';
    if (!vinyl && !glazed(o.name)) return;
    if (vinyl) body.updateWorldMatrix(true, true);
    const position = vinyl
      ? stockCoordinates(o, body.matrixWorld.clone().invert())
      : o.geometry.attributes.localCar;
    if (position) parts.push({ position, index: o.geometry.index });
  });
  if (!parts.length) return;
  const key = parts[0].position;
  const cached = supportMaps.get(key);
  if (
    cached &&
    cached.parts.length === parts.length &&
    parts.every(
      ({ position, index }, i) =>
        position === cached.parts[i].position && index === cached.parts[i].index,
    )
  )
    return cached.sample;
  const sample = panelMap(parts, info.length, info.width / 2, info.height);
  supportMaps.set(key, { parts, sample });
  return sample;
}

type Deck = {
  height: number;
  half: number;
  sample: (x: number, z: number) => number;
  cover?: (x: number, z: number) => number;
  fallback: (x: number) => number;
};
type Placement = {
  start: number;
  length: number;
  offset: number;
  width: number;
  roof: boolean;
  rear: boolean;
  hinge?: number;
  rearThroat?: boolean;
  bounds?: [number, number];
};

// Choose one continuous mounting patch across the entire intake. Keep the
// selected side and hinge intact. Only shorten the intake if it otherwise
// overlaps an opening, the glass or an abrupt change of slope.
export function intakeSeat(deck: Deck, placement: Placement) {
  const { roof, rear, hinge } = placement;
  let offset = placement.offset;
  const canopy = roof && !rear;
  const cover = canopy ? deck.cover : undefined;
  const sample = cover
    ? (x: number, z: number) => Math.max(deck.sample(x, z), cover(x, z))
    : deck.sample;
  // Antennas and roll hoops can reach far above the real roof. Estimate
  // the roof line from three nearby rays so a lone antenna cannot set it.
  let peak = 0;
  if (canopy) {
    for (let x = -deck.half * 0.85; x < deck.half * 0.6; x += 0.06) {
      const d = placement.width * 0.5;
      const a = sample(x, offset - d),
        b = sample(x, offset),
        c = sample(x, offset + d);
      peak = Math.max(peak, Math.min(a, b), Math.min(b, c), Math.min(a, c));
    }
  }
  // The cabin starts directly behind the radiator on cab-over vans.
  const cab =
    !roof && sample(placement.start + placement.length * 0.3, offset) > deck.height * 0.88;
  const low = canopy
    ? Math.max(deck.height * 0.46, Math.min(deck.height * 0.76, peak * 0.88))
    : deck.height * (cab ? 0.45 : 0.32);
  const high = deck.height * (canopy ? 1.03 : cab ? 0.78 : 0.91);
  let firewall = deck.half - 0.03;
  if (cab) {
    for (let x = -deck.half + 0.1; x < placement.start + placement.length; x += 0.02) {
      if (
        x > -deck.half + 0.17 + placement.length * 0.32 &&
        (sample(x, offset) > high || (deck.cover?.(x, offset) ?? 0) > deck.height * 0.63)
      ) {
        firewall = x - 0.025;
        break;
      }
    }
  }
  // A dashboard behind the glass may appear to be a continuous extension
  // of the bonnet. Locate the leading edge of the screen from a band of
  // raised samples, ignoring isolated lamps, vents and window trim.
  if (!roof && !cab && deck.cover) {
    const first = Math.max(-deck.half + 0.24, placement.start - 0.57);
    const end = Math.min(placement.start + placement.length + 0.26, -0.05);
    const probe = Math.min(0.17, placement.width * 0.66);
    let run = 0;
    for (let x = first; x < end; x += 0.016) {
      let glass = 0;
      for (const z of [-probe, 0, probe]) {
        const y = deck.cover(x, z);
        if (y > deck.height * 0.47 && y > sample(x, z) + 0.004) glass++;
      }
      run = glass >= 2 ? run + 1 : 0;
      if (run === 3 && x > -deck.half + 0.38) {
        firewall = x - 0.087;
        break;
      }
    }
  }
  if (placement.bounds) firewall = Math.min(firewall, placement.bounds[1]);
  let start = placement.start,
    length = placement.length,
    width = placement.width;
  let best = -Infinity,
    bridge = false;
  const shortNose = !roof && firewall < placement.start + 0.1;
  const left =
    placement.bounds?.[0] ??
    (canopy
      ? -deck.half * 0.85
      : Math.max(
          -deck.half + (shortNose ? 0.06 : 0.105),
          placement.start - (rear ? 0.32 : cab || shortNose ? deck.half : 0.78),
        ));
  const right = canopy
    ? (placement.bounds?.[1] ?? deck.half * 0.26)
    : placement.start + (rear ? 0.55 : 0.23);
  // A cab-over bonnet may have only a handspan of mounting depth.
  // Scale the width too, so short decks and narrow noses get a smaller duct.
  for (const scale of [1, 0.81, 0.65, 0.48, 0.32]) {
    const radius = placement.width * Math.min(1, scale * 1.32);
    const span = placement.length * scale;
    // Short sloping tails may have only one or two grid cells in which a
    // mount clears both the roll hoop and the drop at the end of the deck.
    for (let a = left; a <= right; a += rear ? 0.016 : 0.032) {
      if (a + span > firewall) continue;
      if (hinge !== undefined && (rear ? a < hinge + 0.02 : a + span > hinge - 0.025)) continue;
      let supported = 0,
        min = Infinity,
        max = -Infinity;
      let sideStep = 0,
        covered = 0,
        spine = 0,
        steep = 0,
        previous = 0,
        steps = 0,
        open = 0;
      for (let i = 0; i <= 8; i++) {
        const x = a + span * (i / 8);
        const center = sample(x, offset);
        for (let j = -2; j <= 2; j++) {
          const y = j === 0 ? center : sample(x, offset + radius * 0.46 * j);
          if (y < low || y > high) {
            open++;
            continue;
          }
          if (Math.abs(center - y) > 0.058) steps++;
          if (j !== 0 && center >= low && center <= high)
            sideStep = Math.max(sideStep, Math.abs(center - y));
          if (cover && cover(x, offset + radius * 0.46 * j) >= y) covered++;
          min = Math.min(min, y);
          max = Math.max(max, y);
          supported += (placement.rearThroat ? i >= 6 : i >= 3 && i <= 5) ? 1.35 : 0.825;
        }
        if (center >= low && center <= high) {
          spine++;
          if (previous) steep = Math.max(steep, Math.abs(previous - center));
          previous = center;
        }
      }
      if (!supported) continue;
      const variation = max - min;
      const score =
        supported / 45 -
        Math.max(0, 0.7 - supported / 45) * 2 -
        (9 - spine) * 0.045 +
        (canopy ? 0.42 * min : 0) -
        0.5 * variation -
        // Prefer a painted landing over glazing and keep raised longitudinal
        // spines out from under a broad, otherwise flat intake mouth.
        // A full painted land can be slightly shorter than the preferred
        // size. Keep the gasket if reaching paint would mean crossing a
        // drop, a window edge or the lower part of the windscreen.
        (covered ? 0.085 + (covered / 45) * 0.135 : 0) -
        (open / 45) * 0.8 -
        (steps / 45) * 1.15 -
        Math.max(0, sideStep - 0.055) * 4 -
        Math.max(0, variation / span - 0.46) * 0.25 -
        (placement.rearThroat ? 3.7 : 1.8) * steep -
        Math.abs(a - placement.start) * (canopy ? 0.08 : rear ? 0.225 : 0.37) -
        0.37 * (1 - scale);
      if (score > best) {
        best = score;
        start = a;
        length = span;
        width = radius;
        bridge = cab && spine < 4;
      }
    }
    if (best > 0.94 + (canopy ? 0.38 * deck.height : 0)) break;
  }

  // A few sparse bays look continuous at the first nine stations. Check
  // for a step between them before generating the fairing. Narrow it or
  // bring a side duct inboard only if its lip would overhang a drop.
  function contact(a: number, l: number, r: number, z: number, limit = 7) {
    let misses = 0,
      last = 0;
    // Never step over a complete grid cell on long panels.
    const rows = Math.max(14, Math.ceil((l * 98) / deck.half));
    const columns = Math.max(4, Math.ceil(r / 0.015));
    for (let i = 0; i <= rows; i++) {
      if (misses >= limit) break;
      const x = a + (l * i) / rows;
      const center = sample(x, z);
      if (center < low || center > high) {
        misses += 9;
        continue;
      }
      if (last && Math.abs(center - last) > 0.056) misses += 5;
      last = center;
      for (let j = -columns; j <= columns; j++) {
        if (!j) continue;
        const h = sample(x, z + (j / columns) * r * 0.96);
        if (h < low || h > high || Math.abs(h - center) > 0.053) misses++;
      }
    }
    return misses;
  }
  if (!bridge && contact(start, length, width, offset) > 6) {
    const original = start;
    let quality = Infinity;
    // The rear panels on early open racers can taper into a single rib.
    // Retain a visible separation between left, centre and right.
    for (const shift of rear && offset ? [1, 0.74, 0.5] : [1]) {
      const z = placement.offset * shift;
      for (const size of [1, 0.8, 0.61, 0.45, 0.32, 0.24, 0.18, 0.14, 0.1]) {
        const span = placement.length * size;
        if (span < (cab || shortNose ? 0.069 : 0.106)) continue;
        for (const factor of [Math.min(1, size * 1.32), size * 0.77]) {
          const r = placement.width * factor;
          if (r < 0.041) continue;
          const penalty = (1 - shift) * 9 + (1 - size) * 8 + (1 - factor) * 7;
          if (penalty >= quality) continue;
          const radius = rear ? 0.38 : 0.32;
          for (let j = -Math.floor(radius / 0.012); j <= radius / 0.012; j++) {
            const a = original + j * 0.012;
            if (a < left || a > right || a + span > firewall) continue;
            if (hinge !== undefined && (rear ? a < hinge + 0.02 : a + span > hinge - 0.025))
              continue;
            const move = Math.abs(j) * 0.18;
            if (penalty + move >= quality) continue;
            const cost = penalty + move + contact(a, span, r, z, quality - penalty - move);
            if (cost >= quality) continue;
            quality = cost;
            start = a;
            length = span;
            width = r;
            offset = z;
          }
        }
      }
    }
  }

  // Recover a smooth centreline through short grille slots. A transverse
  // sample then applies the actual crown and the selected off-centre rake.
  const stations = 20;
  const centerline: number[] = [];
  for (let i = 0; i <= stations; i++) {
    const x = start + (length * i) / stations;
    const row = [-1, -0.5, 0, 0.5, 1]
      .map((t) => sample(x, offset + width * t))
      .filter((h) => h >= low && h <= high)
      .sort((a, b) => a - b);
    const middle = sample(x, offset);
    const median = row[Math.floor(row.length / 2)] ?? 0;
    centerline.push(
      Math.abs(median - middle) < 0.048 && middle >= low && middle <= high ? middle : median,
    );
  }
  for (let i = 0; i <= stations; i++) {
    if (centerline[i]) continue;
    let j = i;
    while (j < stations && !centerline[j]) j++;
    const next = centerline[j];
    const before = centerline[i - 1];
    centerline[i] =
      before && next
        ? before + (next - before) / (j - i + 1)
        : before ||
          next ||
          Math.max(
            canopy ? deck.height * 0.92 : low,
            deck.fallback(start + (length * i) / stations),
          );
  }
  const smooth = centerline.map((y, i) => {
    if (!i || i === stations) return y;
    const around = (centerline[i - 1] + centerline[i + 1]) / 2;
    return Math.abs(y - around) > 0.065 ? around : (y + around) / 2;
  });
  function level(x: number, z = offset) {
    const t = Math.min(stations, Math.max(0, ((x - start) * stations) / length));
    const i = Math.min(stations - 1, Math.floor(t));
    const reference = smooth[i] + (smooth[i + 1] - smooth[i]) * (t - i);
    const actual = sample(x, z);
    return actual >= low && actual <= high && Math.abs(actual - reference) < 0.065
      ? actual
      : reference;
  }
  // A glass-backed scoop has a bonded mounting pad. Never send a cut
  // through a transparent pane to a hidden panel or cabin floor below.
  function onCover(x: number, z: number) {
    if (!cover) return false;
    const pane = cover(x, z);
    return pane >= low && pane >= deck.sample(x, z) && Math.abs(pane - level(x, z)) < 0.03;
  }
  return { start, length, width, offset, level, onCover, bridge };
}
