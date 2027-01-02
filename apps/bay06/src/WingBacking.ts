import * as T from 'three';
import { isStockSurface, stockCoordinates } from './Replace';

type Info = {
  length: number;
  width: number;
  height: number;
  deck: number;
  type: string;
  id?: string;
  edition?: string;
};
// These rear assemblies have no usable boot. Limit each fixture to its
// measured component, never the hoist, cargo cover, headers or a light bar.
type Fixture = {
  panel: string;
  station: number;
  rise?: number;
  // Narrow gearbox saddle and its measured height limits (metres).
  compact?: [min: number, max: number];
} & (
  | { kind: 'cab' | 'flatbed'; maxFeet?: number }
  | { kind: 'bank' | 'cowling' | 'gearbox' | 'deck' | 'rear'; halfSpacing: number; setback: number }
);
const fixtures: Partial<Record<string, Fixture>> = {
  // The Model T's fabric top cannot carry the wing. Bolt through
  // the exposed back panel either side of the spare below the roof.
  formodelt: { panel: 'trim_62', kind: 'rear', station: 1.312, halfSpacing: 0.43, setback: 0.415 },
  // Avoid the Baja's spare and deck hardware. The cab ends just behind
  // the 126 mm station, leaving two verified flats on the metal roof.
  'forf-150baja': { panel: 'body_14', kind: 'cab', station: 0.126, rise: 0.145 },
  // The Nomad carrier lands either side of the spare on the engine
  // cover. Keep the stay feet outboard of the tyre, inside the cage.
  arinomad: {
    panel: 'trim_engine',
    kind: 'deck',
    station: 1.192,
    halfSpacing: 0.395,
    setback: 0.063,
    rise: 0.41,
    compact: [0.902, 0.95],
  },
  // Use the Speedster's narrow central tail, clear of the rear rack.
  fordmodeltspeedster: {
    panel: 'body_3',
    kind: 'deck',
    station: 1.242,
    halfSpacing: 0.095,
    setback: 0.086,
    rise: 0.18,
    compact: [1.09, 1.14],
  },
  // After removing the 037 lip the glass ends at x=1.662 on the
  // centreline. The reinforced shoulder is wider outboard of the glass.
  lancrally037classic: {
    panel: 'body_0',
    kind: 'deck',
    station: 1.682,
    halfSpacing: 0.395,
    setback: 0.075,
    rise: 0.1,
    compact: [0.812, 0.86],
  },
  // Place the blade aft of the R18's retained dorsal fin.
  audr18: {
    panel: 'body_8',
    kind: 'deck',
    station: 2.034,
    halfSpacing: 0.325,
    setback: 0.335,
    rise: 0.526,
    compact: [0.35, 0.43],
  },
  // The Silverado's height puts the usual truck threshold well
  // above its 917 mm deck. Fit only the measured rear plate.
  cmu000598: { panel: 'trim_1', station: 2.99, kind: 'flatbed' },
  cmu000420: { panel: 'body_2', station: -0.785, kind: 'cab' },
  cmu000989: { panel: 'body_35', station: -1.675, kind: 'cab' },
  cmu000930: { panel: 'trim_31', station: -1.02, kind: 'cab' },
  // The X6000 tractor has a fifth wheel instead of a bed. The forward
  // crown clears the roof intake and needs a taller saddle for its rake.
  oxx6000: { panel: 'body_0', station: -1.935, kind: 'cab', maxFeet: 0.67, rise: 0.125 },
  // The stand bolt pattern follows the engine banks or tail spine even
  // when the blade is wider than the entire tail. Dimensions in metres.
  ferr312f1: { panel: 'trim_6', station: 1.15, kind: 'bank', halfSpacing: 0.21, setback: 0.275 },
  fer246f1: { panel: 'body_0', station: 1.84, kind: 'cowling', halfSpacing: 0.11, setback: 0.12 },
  land50f1: { panel: 'body_18', station: 1.78, kind: 'cowling', halfSpacing: 0.05, setback: 0.13 },
  auttypec: { panel: 'body_10', station: 1.78, kind: 'cowling', halfSpacing: 0.05, setback: 0.18 },
  fer375f1: {
    panel: 'body_trim_8',
    station: 1.54,
    kind: 'cowling',
    halfSpacing: 0.06,
    setback: 0.19,
  },
  merw196: { panel: 'body_0', station: 1.72, kind: 'cowling', halfSpacing: 0.12, setback: 0.154 },
  ferr512trstandard: {
    panel: 'body_0',
    kind: 'deck',
    station: 1.964,
    halfSpacing: 0.435,
    setback: 0.07,
    rise: 0.24,
    compact: [0.799, 0.822],
  },
  // The 919 fin rises to 1.078 m. Clear it with a raised shelf aft
  // of the stays. The GT-One's mounting surface slopes toward the tail.
  p919: {
    panel: 'body_12',
    kind: 'deck',
    station: 2.154,
    halfSpacing: 0.31,
    setback: 0.24,
    rise: 0.77,
    compact: [0.34, 0.4],
  },
  'toyogt-onets020': {
    panel: 'body_0',
    kind: 'deck',
    station: 2.1,
    halfSpacing: 0.2,
    setback: 0.15,
    rise: 0.48,
    compact: [0.3, 0.53],
  },
  // Exposed tail flats after the factory wing and stays are removed.
  renars19f1: {
    panel: 'trim_2',
    kind: 'gearbox',
    station: 2.016,
    halfSpacing: 0.345,
    setback: 0.46,
    rise: 0.5,
    compact: [0.32, 0.38],
  },
  mclamcl36gulf: {
    panel: 'trim_5',
    kind: 'gearbox',
    station: 2.328,
    halfSpacing: 0.125,
    setback: 0.172,
    rise: 0.49,
    compact: [0.32, 0.398],
  },
  fordgtlemans: {
    panel: 'body_8',
    kind: 'deck',
    station: 1.914,
    halfSpacing: 0.145,
    setback: 0.245,
    rise: 0.28,
    compact: [0.69, 0.75],
  },
  audr8lmp: {
    panel: 'body_8',
    kind: 'deck',
    station: 1.945,
    halfSpacing: 0.24,
    setback: 0.25,
    rise: 0.48,
    compact: [0.407, 0.47],
  },
  renar26f1: {
    panel: 'body_0',
    kind: 'gearbox',
    station: 1.872,
    halfSpacing: 0.12,
    setback: 0.275,
    rise: 0.26,
    compact: [0.47, 0.53],
  },
  mclmp46f1: {
    panel: 'body_0',
    kind: 'gearbox',
    station: 1.99,
    halfSpacing: 0.16,
    setback: 0.19,
    rise: 0.22,
    compact: [0.47, 0.53],
  },
  rbrb19: {
    panel: 'body_2',
    station: 2.06,
    kind: 'gearbox',
    halfSpacing: 0.1,
    setback: 0.32,
    rise: 0.4,
    compact: [0.46, 0.49],
  },
  merw14study: {
    panel: 'body_0',
    station: 2.15,
    kind: 'gearbox',
    halfSpacing: 0.085,
    setback: 0.32,
    rise: 0.4,
    compact: [0.32, 0.36],
  },
  fersf23: {
    panel: 'body_4',
    station: 2.1,
    kind: 'gearbox',
    halfSpacing: 0.1,
    setback: 0.32,
    rise: 0.43,
    compact: [0.27, 0.3],
  },
  mclmcl60: {
    panel: 'body_2',
    station: 2.1,
    kind: 'gearbox',
    halfSpacing: 0.08,
    setback: 0.32,
    rise: 0.3,
    compact: [0.39, 0.55],
  },
  lotus97t: {
    panel: 'body_19',
    station: 1.605,
    kind: 'gearbox',
    halfSpacing: 0.13,
    setback: 0.373,
    compact: [0.39, 0.43],
  },
  sauberc34: {
    panel: 'body_12',
    station: 2.336,
    kind: 'gearbox',
    halfSpacing: 0.07,
    setback: 0.199,
    compact: [0.57, 0.63],
  },
  brawnbgp001: {
    panel: 'trim_20',
    station: 2.059,
    kind: 'gearbox',
    halfSpacing: 0.17,
    setback: 0.176,
    compact: [0.37, 0.4],
  },
  alpa522: {
    panel: 'body_16',
    station: 2.191,
    // Lift the lowest blade sweep above the 598 mm exhaust outlet.
    rise: 0.34,
    kind: 'gearbox',
    halfSpacing: 0.11,
    setback: 0.17,
    compact: [0.3, 0.36],
  },
  // The exposed lower rear plates remain in place after factory removal.
  lote21: { panel: 'body_main', station: 1.96, kind: 'gearbox', halfSpacing: 0.05, setback: 0.32 },
  renr28: { panel: 'body_main', station: 1.85, kind: 'gearbox', halfSpacing: 0.06, setback: 0.32 },
  mclmp44: {
    panel: 'body_main',
    station: 1.73,
    kind: 'gearbox',
    halfSpacing: 0.16,
    setback: 0.258,
  },
};

export function raceWingSpacing(id: string) {
  const fixture = fixtures[id];
  if (fixture && 'halfSpacing' in fixture) return fixture.halfSpacing;
}
type Surface = {
  position: T.BufferAttribute | T.InterleavedBufferAttribute;
  index: T.BufferAttribute | null;
  version: number;
  indexVersion: number;
  backing: number;
};

// The 120 x 60 mm sole is milled to the actual sampled contact patch. For
// rear brackets these axes become vertical and lateral on the tailgate.
// Both sizes retain all 63 sample points per foot. The smaller footprint
// fits the 48 x 30 mm flats beside the narrow race transmission.
const shoePitch = (compact?: boolean) =>
  compact ? { du: 0.006, dz: 0.005 } : { du: 0.015, dz: 0.01 };
const nu = 4,
  nz = 3;
type Pad = { height: number; low: number; high: number; samples: number[] };
export type Adapter = {
  compact?: boolean;
  rear: boolean;
  x: number;
  y: number;
  feet: number;
  station: number;
  left: Pad;
  right: Pad;
  fixture?: Fixture['kind'];
  landing?: number;
};
type Grid = {
  du: number;
  dz: number;
  mid: number;
  stride: number;
  origin: number;
  rows: number;
  level: Float32Array;
  backing: Uint8Array;
  rear: boolean;
};
const cache = new WeakMap<T.Group, { parts: Surface[]; size: string; deck: Grid; gate?: Grid }>();

export function shellParts(parent: T.Group, panel?: string) {
  const parts: Surface[] = [];
  parent.updateWorldMatrix(true, true);
  const pose = parent.matrixWorld.clone().invert();
  parent.traverseVisible((node) => {
    if (!(node instanceof T.Mesh)) return;
    // A light, window or exhaust can cover a perfectly flat panel. Count
    // these as obstructions but never as a structural mounting surface.
    const backing =
      isStockSurface(node.name) && /^(body|trim|metal)/i.test(node.name)
        ? /^body/i.test(node.name)
          ? 2
          : 1
        : 0;
    if (
      !backing &&
      // A fitted guide can extend past the factory lens into a rear
      // plate footprint. It obstructs the plate but cannot carry it.
      node.name !== 'Guide pane' &&
      !/^(window|glass|chrome|interior|cargo|rack|headlight|taillight|exhaust|spoiler|wing_)/i.test(
        node.name,
      )
    )
      return;
    const g: T.BufferGeometry = node.geometry;
    const p = g.attributes.localCar ?? (g.attributes.position && stockCoordinates(node, pose));
    if (!p) return;
    parts.push({
      position: p,
      index: g.index,
      backing: panel && node.name !== panel ? 0 : backing,
      version: 'data' in p ? p.data.version : p.version,
      indexVersion: g.index?.version ?? 0,
    });
  });
  return parts;
}

// Some steep hatchbacks and short tails have no horizontal plate-sized
// deck. Allow the same rear-facing gussets used on trucks only on a
// reviewed outer panel. Trim, glass and lamps still occlude the rays.
const rearPanels: Partial<Record<string, string>> = {
  bmw320igranturismo: 'body_0',
  catsuper7: 'body_0',
  tesmodelx: 'body_17',
};
function readShell(parent: T.Group, info: Info, fixture?: Fixture) {
  const parts = shellParts(parent, fixture?.panel);
  if (!parts.some((p) => p.backing)) return;
  const size = [info.id, info.width, info.height, info.length, info.type, fixture?.panel].join('/');
  const saved = cache.get(parent);
  if (
    saved?.size === size &&
    saved.parts.length === parts.length &&
    parts.every((p, i) => {
      const a = saved.parts[i];
      return (
        a.position === p.position &&
        a.index === p.index &&
        a.backing === p.backing &&
        a.version === p.version &&
        a.indexVersion === p.indexVersion
      );
    })
  )
    return saved;
  const rearPanel = rearPanels[info.id ?? ''];
  const entry = {
    size,
    parts,
    deck: project(parts, info, fixture?.kind === 'rear', fixture),
    gate:
      !fixture && info.type === 'Truck'
        ? project(parts, info, true)
        : rearPanel
          ? project(shellParts(parent, rearPanel), info, true)
          : undefined,
  };
  cache.set(parent, entry);
  return entry;
}

// Fire orthographic rays into the visible fixed shell. Vertical and downward
// projections share the same triangle test, never a nearest-vertex estimate.
function project(parts: Surface[], info: Info, rear: boolean, fixture?: Fixture): Grid {
  const { du, dz } = shoePitch(!!fixture?.compact);
  const mid = Math.ceil((info.width * 0.46) / dz),
    stride = 2 * mid + 1;
  const origin = fixture
    ? fixture.station - nu * du
    : rear
      ? // Move the BMW grid 5 mm up to seat the 120 mm backplate
        // between the trim and the lower edge of the hatch glass.
        info.height * 0.42 + (info.id === 'bmw320igranturismo' ? 0.005 : 0)
      : info.length * 0.5 - Math.min(1.36, Math.max(0.98, 0.28 * info.length));
  const end = rear ? info.height * 0.87 : info.length * 0.5;
  const rows = fixture ? 2 * nu + 1 : Math.ceil((end - origin) / du);
  const level = new Float32Array(rows * stride),
    backing = new Uint8Array(level.length);
  for (const { position: p, index, backing: kind } of parts) {
    const indices = index?.array,
      n = indices?.length ?? p.count;
    for (let i = 0; i + 2 < n; i += 3) {
      const a = indices?.[i] ?? i,
        b = indices?.[i + 1] ?? i + 1,
        c = indices?.[i + 2] ?? i + 2;
      const ax = p.getX(a),
        bx = p.getX(b),
        cx = p.getX(c);
      if (Math.max(ax, bx, cx) < (rear ? info.length / 2 - 0.33 : origin)) continue;
      const ay = p.getY(a),
        by = p.getY(b),
        cy = p.getY(c);
      const sa = ((rear ? ay : ax) - origin) / du,
        sb = ((rear ? by : bx) - origin) / du,
        sc = ((rear ? cy : cx) - origin) / du;
      const first = Math.max(0, Math.ceil(Math.min(sa, sb, sc))),
        last = Math.min(rows - 1, Math.floor(Math.max(sa, sb, sc)));
      if (first > last) continue;
      const za = p.getZ(a) / dz + mid,
        zb = p.getZ(b) / dz + mid,
        zc = p.getZ(c) / dz + mid;
      const lo = Math.max(0, Math.ceil(Math.min(za, zb, zc))),
        hi = Math.min(stride - 1, Math.floor(Math.max(za, zb, zc)));
      const ab = sb - sa,
        ac = sc - sa,
        zb0 = zb - za,
        zc0 = zc - za;
      const det = ab * zc0 - ac * zb0;
      if (Math.abs(det) < 1e-8) continue;
      for (let r = first; r <= last; r++) {
        for (let col = lo; col <= hi; col++) {
          const b = ((r - sa) * zc0 - (col - za) * ac) / det,
            c = ((col - za) * ab - (r - sa) * zb0) / det;
          if (b < -1e-6 || c < -1e-6 || b + c > 1.000001) continue;
          const h = rear ? ax * (1 - b - c) + bx * b + cx * c : ay * (1 - b - c) + by * b + cy * c;
          const k = r * stride + col;
          if (h > level[k]) {
            level[k] = h;
            backing[k] = kind;
          }
        }
      }
    }
  }
  return { du, dz, mid, stride, origin, rows, level, backing, rear };
}
function patch(grid: Grid, k: number, minimum: number, bankSide?: number) {
  const { du, dz, level, backing, stride, rear } = grid;
  const height = level[k];
  if (height < minimum || !backing[k]) return;
  let high = height,
    low = height;
  const samples: number[] = [];
  for (let i = -nu; i <= nu; i++) {
    for (let j = -nz; j <= nz; j++) {
      const index = k + i * stride + j;
      const y = level[index];
      // All 63 contacts must be present. Reject seams, abrupt steps and
      // highly curved strips that would not support the machined foot.
      if (!backing[index] || y < minimum) return;
      if (i > -nu && Math.abs(y - level[index - stride]) > du * (rear ? 0.51 : 1.55)) return;
      if (j > -nz) {
        const slope = (y - level[index - 1]) / dz;
        // The two exposed banks have opposite 52° faces. The wedge is
        // machined for this specific angle; a flat or broken strip fails.
        if (
          bankSide
            ? Math.abs(slope * bankSide + 1.29) > 0.09
            : Math.abs(slope) > (rear ? 0.4 : 0.79)
        )
          return;
      }
      if (
        i > -nu &&
        i < nu &&
        Math.abs(2 * y - level[index - stride] - level[index + stride]) > 0.005
      )
        return;
      if (j > -nz && j < nz && Math.abs(2 * y - level[index - 1] - level[index + 1]) > 0.004)
        return;
      high = Math.max(high, y);
      low = Math.min(low, y);
      samples.push(y);
    }
  }
  // Avoid adding a second wing to the upswept lip of a built-in ducktail.
  if (!rear && level[k + nu * stride] - level[k - nu * stride] > 0.038) return;
  return { height, high, low, samples };
}

function locate(grid: Grid, info: Info, nominal: number) {
  const { du, dz } = grid;
  const { rear, level, mid, stride, rows, origin } = grid;
  const truck = info.type === 'Truck';
  const minimum = rear
    ? info.length / 2 - 0.3
    : truck
      ? info.height * 0.87
      : Math.max(info.height * 0.46, info.deck * 0.68);
  const max = Math.min(mid - nz, Math.floor((nominal * 1.2 + 1e-7) / dz));
  let best: Adapter | undefined,
    cost = Infinity;
  for (let i = nu; i < rows - nu; i++) {
    const station = origin + du * i;
    if (rear && (station < info.height * 0.5 || station > info.height * 0.74)) continue;
    const row = i * stride + mid;
    for (let span = Math.ceil((nominal * 0.8 - 1e-7) / dz); span <= max; span++) {
      if (level[row + span] < minimum || level[row - span] < minimum) continue;
      const left = patch(grid, row - span, minimum);
      if (!left) continue;
      const right = patch(grid, row + span, minimum);
      if (!right || Math.abs(left.height - right.height) > 0.033) continue;
      const peak = Math.max(left.high, right.high),
        low = Math.min(left.low, right.low);
      if (peak - low > (rear ? 0.071 : 0.191)) continue;
      const feet = span * dz;
      let x = station,
        y = peak + 0.044;
      if (rear) {
        // Project the top of the same outer wall. The steel shelf extends
        // beyond that face before turning upwards, clear of the gate cap.
        let obstacle = peak;
        const tops = [-span, span].map((offset) => {
          let end = i + nu;
          for (let j = i + nu; j < rows; j++) {
            const k = j * stride + mid + offset;
            if (level[k] < peak - 0.105) break;
            end = j;
            for (let z = -nz; z <= nz; z++) obstacle = Math.max(obstacle, level[k + z]);
          }
          return end;
        });
        const end = Math.max(...tops);
        if (
          Math.abs(tops[0] - tops[1]) > 2 ||
          end === rows - 1 ||
          end - i > 15 ||
          obstacle > peak + 0.012
        )
          continue;
        y = origin + end * du + 0.055;
        x = peak + 0.108;
      } else {
        // A raised roof must be a broad, continuous panel rather than
        // isolated cargo racks, vertical posts or bonnet trim.
        if (truck || peak > info.deck + 0.302) {
          let good = true;
          for (let z = -span; z <= span; z += 2) {
            if (
              level[row + z] < low - 0.052 ||
              level[row + z] > peak + 0.055 ||
              !grid.backing[row + z]
            ) {
              good = false;
              break;
            }
          }
          if (!good) continue;
        }
        // Avoid lifting a low plate through an exhaust or an existing
        // upright between the feet.
        let clear = true;
        for (let u = -nu; u <= nu && clear; u++)
          for (let j = -span; j <= span; j++) {
            if (level[row + u * stride + j] > peak + 0.046) {
              clear = false;
              break;
            }
          }
        if (!clear) continue;
      }
      const score =
        Math.abs(x - (info.length / 2 - 0.259)) +
        0.8 * Math.abs(nominal - feet) +
        1.6 * (peak - low) +
        Math.abs(right.height - left.height) +
        (rear ? y - station : Math.abs(info.deck - y) * 0.14);
      if (score < cost) {
        cost = score;
        best = { rear, x, y, station, feet, left, right };
      }
    }
  }
  return best;
}

// Even a vertical sheet or a very thin tube between the rays must
// prevent a bracket from running through a beacon, header or upright.
export function obstructed(parts: Pick<Surface, 'position' | 'index'>[], boxes: T.Box3[]) {
  const tri = new T.Triangle();
  const minX = Math.min(...boxes.map((b) => b.min.x)),
    maxX = Math.max(...boxes.map((b) => b.max.x));
  const low = Math.min(...boxes.map((b) => b.min.y));
  for (const { position: p, index } of parts) {
    const indices = index?.array,
      n = indices?.length ?? p.count;
    for (let i = 0; i + 2 < n; i += 3) {
      const a = indices?.[i] ?? i,
        b = indices?.[i + 1] ?? i + 1,
        c = indices?.[i + 2] ?? i + 2;
      if (
        Math.max(p.getX(a), p.getX(b), p.getX(c)) < minX ||
        Math.min(p.getX(a), p.getX(b), p.getX(c)) > maxX ||
        Math.max(p.getY(a), p.getY(b), p.getY(c)) < low
      )
        continue;
      tri.a.fromBufferAttribute(p, a);
      tri.b.fromBufferAttribute(p, b);
      tri.c.fromBufferAttribute(p, c);
      if (boxes.some((box) => box.intersectsTriangle(tri))) return true;
    }
  }
  return false;
}
function fixtureSeat(
  f: Fixture,
  info: Info,
  grid: Grid,
  parts: Surface[],
  nominal: number,
): Adapter | undefined {
  const station = f.station,
    compact = !!f.compact,
    { dz } = grid;
  const bank = f.kind === 'bank';
  const cowling = f.kind === 'cowling';
  const gearbox = f.kind === 'gearbox' || f.kind === 'deck';
  const span = Math.round(
    ('halfSpacing' in f ? f.halfSpacing : Math.min(nominal, f.maxFeet ?? nominal)) / dz,
  );
  const feet = span * dz;
  if (feet < nominal * 0.8 - 1e-7 || feet > nominal * 1.2 + 1e-7 || span + nz > grid.mid) return;
  const row = nu * grid.stride + grid.mid;
  const min =
    f.kind === 'rear'
      ? info.length / 2 - 0.19
      : bank
        ? 0.49
        : cowling
          ? info.height * 0.55
          : gearbox
            ? (f.compact?.[0] ?? 0.415)
            : f.kind === 'flatbed'
              ? 0.907
              : info.height * 0.9;
  const left = patch(grid, row - span, min, bank ? -1 : undefined);
  const right = patch(grid, row + span, min, bank ? 1 : undefined);
  if (!left || !right || Math.abs(left.height - right.height) > 0.016) return;
  const peak = Math.max(left.high, right.high),
    low = Math.min(left.low, right.low);
  if (peak - low > (bank ? 0.087 : cowling ? 0.14 : compact ? 0.035 : 0.025)) return;
  if (f.kind === 'flatbed' && peak > 0.927) return;
  if (gearbox && peak > (f.compact?.[1] ?? 0.49)) return;
  const box = (a: number, b: number, low: number, lateral: number, half: number) =>
    new T.Box3(
      new T.Vector3(a, low, lateral - half),
      new T.Vector3(b, info.height + 0.85, lateral + half),
    );
  // Swept envelope includes end plates at the lowest ride height,
  // full 205 cm span, maximum pitch and the riser's rear offset.
  const blade = (x: number, y: number) => box(x - 0.245, x + 0.3, y - 0.085, 0, 1.05);
  if (f.kind === 'rear') {
    const x = peak + f.setback,
      y = station + 0.12;
    const envelopes = [blade(x, y)];
    for (const side of [-1, 1]) {
      // Check the full twin-rail run beneath the overhanging fabric
      // separately from the outer shelf, gussets and upright above it.
      const z = side * feet;
      envelopes.push(
        new T.Box3(
          new T.Vector3(peak + 0.008, station - 0.06, z - 0.03),
          new T.Vector3(x - 0.09, station + 0.06, z + 0.03),
        ),
        box(x - 0.1, x + 0.09, station - 0.062, z, 0.042),
      );
    }
    if (obstructed(parts, envelopes)) return;
    return { fixture: f.kind, rear: true, x, y, station, feet, left, right };
  }
  if (!('halfSpacing' in f)) {
    // Require an unbroken deck or cab crown, with a separate clearance
    // envelope including the twin-plane blade behind the mount.
    for (let j = -span; j <= span; j++) {
      if (
        !grid.backing[row + j] ||
        grid.level[row + j] < low - 0.02 ||
        grid.level[row + j] > peak + 0.035
      )
        return;
    }
    const y = Math.max(peak, grid.level[row]) + (f.rise ?? 0.106);
    if (obstructed(parts, [blade(station, y)])) return;
    return { fixture: f.kind, rear: false, x: station, y, station, feet, left, right };
  }
  // The taper dictates a stepped sole. Carry the wing aft on stays so
  // the leading edge clears the raised centreline of the tail.
  const landing = peak + (compact ? 0.043 : 0.018);
  const x = station + f.setback,
    y = cowling
      ? landing + 0.15
      : gearbox
        ? landing + (f.rise ?? 0.26)
        : Math.max(info.height + 0.061, landing + 0.21);
  const envelopes = [blade(x, y)];
  for (const side of [-1, 1])
    envelopes.push(
      box(station - (compact ? 0.025 : 0.058), x + 0.082, landing - 0.011, side * feet, 0.017),
    );
  if (obstructed(parts, envelopes)) return;
  return { compact, fixture: f.kind, landing, rear: false, x, y, station, feet, left, right };
}

// Only after the normal deck search and the pickup crossbar both fail.
// Keep the original span setting and the same ±20% limit on foot spacing.
export function adapterContact(parent: T.Group, info: Info, feet: number) {
  // These non-rigid covers are labelled as painted body in the mesh.
  // The Model T's fabric canopy isn't identified by its edition string.
  const fixture = fixtures[info.id ?? ''];
  if (
    !fixture &&
    (info.id === 'formodelt' || /tarpaulin|soft[ -]?top|canvas/i.test(info.edition ?? ''))
  )
    return;
  // The narrowest reviewed spine has 100 mm between centres. This
  // leaves 19 mm between the 81 mm stand bases. Other shoes keep
  // their existing 160 mm minimum centre distance.
  const minimum =
    fixture?.kind === 'cowling' || fixture?.kind === 'gearbox' ? fixture.halfSpacing : 0.08;
  if (feet < minimum || !Number.isFinite(feet)) return;
  const source = readShell(parent, info, fixture);
  if (!source) return;
  if (fixture) return fixtureSeat(fixture, info, source.deck, source.parts, feet);
  return locate(source.deck, info, feet) ?? (source.gate && locate(source.gate, info, feet));
}

// Build both the structural face and its visible return from the same
// car-space samples. The rear plate uses the YZ plane instead of XZ.
// Vertex order starts with the 63 contacts, then the 63 flat outer points.
export function shoeGeometry(pair: Adapter, pad: Pad) {
  const points: number[] = [],
    uv: number[] = [],
    triangles: number[] = [];
  const { samples } = pad;
  const { du, dz } = shoePitch(pair.compact);
  const stride = 2 * nz + 1;
  const plate =
    pair.fixture === 'rear' ? Math.max(pair.left.high, pair.right.high) + 0.015 - pair.x : -0.093;
  for (const outer of [false, true]) {
    for (let i = 0; i <= 2 * nu; i++)
      for (let j = 0; j <= 2 * nz; j++) {
        const a = (i - nu) * du,
          z = (j - nz) * dz;
        const surface = samples[i * stride + j] - 0.003;
        if (pair.rear)
          points.push(outer ? plate : surface - pair.x, pair.station + a - pair.y + 0.009, z);
        else
          points.push(
            a + (pair.station - pair.x),
            outer
              ? pair.landing === undefined
                ? -0.015
                : pair.landing - pair.y + 0.009
              : surface - pair.y + 0.009,
            z,
          );
        uv.push(i / (nu * 2), j / (nz * 2));
      }
  }
  const face = (a: number, b: number, c: number, d: number) => {
    if (pair.rear) triangles.push(a, c, b, a, d, c);
    else triangles.push(a, b, c, a, c, d);
  };
  const n = samples.length;
  for (let i = 0; i <= 2 * nu; i++)
    for (let j = 0; j <= 2 * nz; j++) {
      const a = i * stride + j,
        b = a + stride,
        u = a + n,
        v = b + n;
      if (i < 2 * nu && j < 2 * nz) {
        face(a, b, b + 1, a + 1);
        face(u, u + 1, v + 1, v);
      }
      if (j < 2 * nz) {
        if (i === 0) face(a, a + 1, u + 1, u);
        if (i === 2 * nu) face(a, u, u + 1, a + 1);
      }
      if (i < 2 * nu) {
        if (j === 0) face(a, u, v, b);
        if (j === 2 * nz) face(a, b, v, u);
      }
    }
  if (pair.fixture === 'rear') {
    // A pair of rails bridges the gap to the existing tailgate gussets.
    // Keep the 63 body contacts and the machined outer face separate.
    const centre = pair.station - pair.y + 0.009;
    const section = (x: number, y: number, length: number, height: number, width: number) => {
      const block = new T.BoxGeometry(length, height, width);
      block.translate(x, y, 0);
      const start = points.length / 3;
      points.push(...block.attributes.position.array);
      uv.push(...block.attributes.uv.array);
      for (const i of block.index!.array) triangles.push(start + i);
      block.dispose();
    };
    for (const dy of [-0.036, 0.036])
      section((plate - 0.1) / 2, centre + dy, -0.096 - plate, 0.026, 0.032);
    section(-0.1, centre, 0.014, 0.12, 0.06);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}
