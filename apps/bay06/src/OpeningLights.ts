import * as T from 'three';
import { shoulderDepth } from './LampSeat';
import { isStockSurface, stockCoordinates } from './Replace';
import type { Contour } from './LensSurface';

type End = 'front' | 'rear';
type Section = [low: number, high: number];
type Point = [number, number, number];
type Aperture = {
  // Centre of the casting and opening dimensions in measured millimetres.
  centre: Point;
  size: [number, number];
  names: string[];
  outline?: (u: number) => Section;
  // Depth at the bottom and top lips when an empty centre or bumper
  // immediately behind a thin pane would pull the design into a crease.
  rails?: (u: number) => Section;
};
const { clamp, lerp } = T.MathUtils;

// The R34 cover rises towards the wing. Keep the second, smaller brake light
// inside the same smoked housing, narrowing across the strip between lenses.
const skylineNose: Section[] = [
  [572, 633],
  [560, 660],
  [562, 666],
  [564, 672],
  [565, 677],
  [567, 681],
  [568, 686],
  [570, 691],
  [572, 695],
  [574, 688],
  [584, 648],
];
const skylineTail: Section[] = [
  [801, 831],
  [763, 870],
  [752, 880],
  [767, 863],
  [779, 858],
  [765, 911],
  [746, 932],
  [742, 938],
  [750, 929],
  [772, 902],
  [820, 853],
];
function stations(rows: Section[]) {
  return (u: number): Section => {
    const t = clamp(u, 0, 1) * (rows.length - 1),
      i = Math.min(rows.length - 2, Math.floor(t));
    return [lerp(rows[i][0], rows[i + 1][0], t - i), lerp(rows[i][1], rows[i + 1][1], t - i)];
  };
}

const apertures: Record<string, Partial<Record<End, Aperture>>> = {
  // The Emira's two nested light pipes share a clear wraparound cover.
  // Trace the outer emitter every 20 mm rather than sampling the empty
  // centre of the loop, or using the bumper insert beneath the lamps.
  lotemira: {
    rear: {
      centre: [1960, 862, 560],
      size: [320, 120],
      names: ['taillight_emira', 'glass_tail_cover'],
      outline: stations([
        [906, 920],
        [904, 920],
        [901, 917],
        [898, 914],
        [895, 910],
        [892, 907],
        [844, 903],
        [829, 899],
        [823, 896],
        [819, 892],
        [816, 888],
        [812, 884],
        [809, 879],
        [806, 874],
        [804, 868],
        [804, 860],
        [816, 844],
      ]),
    },
  },
  // The GT86 lens wraps around an open centre and the Roadster is a
  // narrow wedge. One connected rectangular sample cannot trace either.
  toyogt86standard: {
    rear: {
      centre: [1910, 800, 610],
      size: [284, 129],
      names: ['glass_tail_cover'],
      rails: stations([
        [1962, 1964],
        [1958, 1959],
        [1954, 1952],
        [1949, 1941],
        [1943, 1926],
        [1933, 1908],
        [1919, 1890],
        [1900, 1871],
        [1877, 1852],
        [1850, 1834],
        [1828, 1821],
      ]),
      outline: stations([
        [805, 852],
        [777, 854],
        [774, 855],
        [765, 855],
        [751, 854],
        [739, 854],
        [728, 854],
        [723, 853],
        [725, 852],
        [740, 848],
        [766, 833],
      ]),
    },
  },
  tesroadster: {
    rear: {
      centre: [1800, 736, 585],
      size: [194, 40],
      names: ['taillight_55'],
      rails: stations([
        [1864, 1872],
        [1850, 1859],
        [1838, 1842],
        [1826, 1825],
        [1814, 1806],
        [1802, 1784],
        [1789, 1764],
        [1774, 1753],
        [1760, 1746],
        [1746, 1740],
        [1734, 1730],
      ]),
      outline: stations([
        [740, 753],
        [738, 754],
        [735, 752],
        [733, 750],
        [731, 749],
        [728, 748],
        [723, 748],
        [721, 748],
        [719, 748],
        [718, 748],
        [721, 746],
      ]),
    },
  },
  '458': {
    // The swept glass and separate DRL rail are retained. This opening is
    // the recessed round projector, 70 mm behind the previous flat socket.
    front: { centre: [1855, 608.71, 676.545], size: [60, 63], names: ['lamp'] },
    rear: { centre: [2032, 874, 772], size: [149, 151], names: ['rear_lamp'] },
  },
  r34: {
    front: {
      centre: [2108, 627.5, 589],
      size: [374, 135],
      names: ['headlight_front_light_glass_36'],
      outline: stations(skylineNose),
    },
    rear: {
      centre: [2185, 840, 545],
      size: [344, 196],
      names: ['taillight_rear_light_glassset_37'],
      outline: stations(skylineTail),
    },
  },
  defender: {
    // The centres of the round castings differ by 19 mm from side to side.
    // Use their common opening, leaving turn and marker lamps independent.
    front: {
      centre: [2249, 985.5, 612.5],
      size: [135, 145],
      names: ['headlight_frontleftheadlight_177', 'headlight_frontrightheadlightcover_214'],
    },
    rear: {
      centre: [2152, 822.5, 665],
      size: [131, 133],
      names: ['taillight_backleftlightcover_33', 'taillight_backrightlightcover_55'],
    },
  },
  cobra: {
    front: { centre: [1916, 621, 580], size: [185, 185], names: ['headlight_5'] },
    rear: { centre: [1909, 588, 580], size: [73, 73], names: ['taillight_5'] },
  },
  mustang: {
    front: { centre: [2063, 659.5, 837], size: [128, 128], names: ['headlight_headlight_001'] },
    rear: {
      centre: [2256, 766.5, 437],
      size: [603, 118],
      names: ['taillight_taillights_glass_001'],
      outline: stations([
        [728, 805],
        [708, 825],
        [708, 825],
        [708, 825],
        [708, 825],
        [708, 825],
        [708, 825],
        [708, 825],
        [708, 825],
        [708, 825],
        [735, 798],
      ]),
    },
  },
};

// The separate bezel, quarter panel and sometimes another lens back the
// opening. A cut, moved assembly or missing partner invalidates the sample.
const cache = new WeakMap<T.BufferGeometry, { inputs: unknown[]; result: Contour }>();
export function openingLens(
  body: T.Group,
  id: string,
  kind: End,
  lenses: T.Mesh[],
): Contour | undefined {
  if (!Object.hasOwn(apertures, id)) return;
  const spec = apertures[id][kind];
  if (!spec) return;
  const primary = lenses.filter((m) => m.visible && spec.names.includes(m.name));
  if (!spec.names.every((name) => primary.some((m) => m.name === name))) return;
  const key = primary[0].geometry;
  const visible = new Set(lenses);
  body.updateWorldMatrix(true, true);
  const inverse = body.matrixWorld.clone().invert();
  const inputs: unknown[] = [id, kind];
  body.traverseVisible((node) => {
    if (!(node instanceof T.Mesh) || (!visible.has(node) && !isStockSurface(node.name))) return;
    const position = stockCoordinates(node, inverse);
    inputs.push(
      position,
      'data' in position ? position.data.version : position.version,
      node.geometry.index,
      node.geometry.index?.version,
    );
  });
  const saved = cache.get(key);
  if (
    saved &&
    inputs.length === saved.inputs.length &&
    inputs.every((v, i) => v === saved.inputs[i])
  )
    return saved.result;
  const [x, y, z] = spec.centre.map((mm) => mm * 0.001);
  const [width, height] = spec.size.map((mm) => mm * 0.001);
  // Refuse to promote a matching material name on an unrelated part. The
  // original lens itself must span both halves of the reviewed opening.
  const bounds = [new T.Box2(), new T.Box2()];
  const uv = new T.Vector2();
  const sign = kind === 'front' ? -1 : 1;
  for (const mesh of primary) {
    const p = stockCoordinates(mesh, inverse),
      ix = mesh.geometry.index;
    for (let j = 0; j < (ix?.count ?? p.count); j++) {
      const i = ix ? ix.getX(j) : j;
      if (Math.abs(sign * p.getX(i) - x) > 0.23) continue;
      const dy = p.getY(i) - y,
        dz = Math.abs(p.getZ(i)) - z;
      if (Math.abs(dy) > height / 2 + 0.035 || Math.abs(dz) > width / 2 + 0.035) continue;
      bounds[p.getZ(i) < 0 ? 0 : 1].expandByPoint(uv.set(dz, dy));
    }
  }
  if (
    bounds.some(
      (b) =>
        b.min.x > -0.38 * width ||
        b.max.x < 0.38 * width ||
        b.min.y > -0.38 * height ||
        b.max.y < 0.38 * height,
    )
  )
    return;
  const section = (u: number): Section => {
    if (spec.outline) {
      const [lower, upper] = spec.outline(u);
      return [lower * 0.001 - y, upper * 0.001 - y];
    }
    const half = 0.5 * height * Math.sqrt(Math.max(0.002, 1 - (2 * u - 1) ** 2));
    return [-half, half];
  };

  // Project the real closed-body triangles, including supporting bezels.
  // A symmetrical replacement needs solid material under both sides. The
  // outermost sample leaves room for the few mm of casting asymmetry.
  const step = Math.max(0.0015, width / 64, height / 40);
  const grid = shoulderDepth(body, sign, y, z, x - 0.23, visible, step);
  const { data, address, rows, cols } = grid;
  const sample = (u: number, v: number) => {
    const [lo, hi] = section(u);
    const a = cols / 2 + ((u - 0.5) * width) / step,
      b = rows / 2 + lerp(lo, hi, v) / step;
    const i = Math.floor(a),
      j = Math.floor(b);
    let sum = 0,
      weight = 0;
    for (let col = i; col <= i + 1; col++)
      for (let row = j; row <= j + 1; row++) {
        const p = data[address(0, col, row)],
          q = data[address(1, col, row)];
        if (!p || !q || Math.abs(p - q) > 0.035) continue;
        const w = (1 - Math.abs(a - col)) * (1 - Math.abs(b - row));
        sum += Math.max(p, q) * w;
        weight += w;
      }
    return weight > 1e-5 ? sum / weight : 0;
  };
  const nx = Math.max(20, Math.ceil(width / 0.008)),
    ny = 10;
  const table: number[][] = [];
  for (let i = 0; i <= nx; i++) {
    const line: number[] = [];
    for (let j = 0; j <= ny; j++) {
      const value = sample(i / nx, j / ny);
      if (!value) return;
      if (spec.rails) {
        const [lower, upper] = spec.rails(i / nx);
        line.push(0.001 * lerp(lower, upper, j / ny) - x);
      } else line.push(value - x);
    }
    table.push(line);
  }
  // A shallow smoothing pass across triangulation creases keeps the
  // guides continuous without moving any seat by more than two millimetres.
  const surface = table.map((line, i) =>
    line.map((d, j) => {
      if (i === 0 || i === nx || j === 0 || j === ny) return d;
      const neighbours = table[i - 1][j] + table[i + 1][j] + line[j - 1] + line[j + 1];
      return d + clamp((neighbours - 4 * d) / 8, -0.002, 0.002);
    }),
  );
  const depth = (u: number, v: number) => {
    const a = clamp(u, 0, 1) * nx,
      b = clamp(v, 0, 1) * ny;
    const i = Math.min(nx - 1, Math.floor(a)),
      j = Math.min(ny - 1, Math.floor(b));
    const col = (k: number) => lerp(surface[k][j], surface[k][j + 1], b - j);
    return lerp(col(i), col(i + 1), a - i);
  };
  const contour: Contour = {
    x,
    y,
    z,
    width,
    height,
    bottom: y - height / 2,
    point(u, v, relief): Point {
      const [low, high] = section(u);
      return [depth(u, v) + relief, lerp(low, high, v), (u - 0.5) * width];
    },
    inside(dx, dy, dz) {
      const u = dz / width + 0.5;
      if (u < 0.005 || u > 0.995) return false;
      const [low, high] = section(u);
      const v = (dy - low) / (high - low);
      return v > 0.02 && v < 0.98 && Math.abs(dx - depth(u, v)) < 0.045;
    },
  };
  if (key.userData.shared) cache.set(key, { inputs, result: contour });
  return contour;
}
