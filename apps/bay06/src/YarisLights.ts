import * as T from 'three';
import type { Contour } from './LensSurface';
import type { Car } from './model';

const tau = 2 * Math.PI;
const chrome = () =>
  new T.MeshStandardMaterial({
    color: '#c8d1da',
    metalness: 0.87,
    roughness: 0.2,
    side: T.DoubleSide,
  });
function finish(tint: T.ColorRepresentation, glow: number, roughness = 0.21, metalness = 0.28) {
  return new T.MeshStandardMaterial({
    color: tint,
    emissive: tint,
    emissiveIntensity: glow,
    metalness,
    roughness,
    side: T.DoubleSide,
  });
}
function put(root: T.Group, name: string, g: T.BufferGeometry, mat: T.Material) {
  const m = new T.Mesh(g, mat);
  m.name = name;
  m.userData.tab = 'Lights';
  root.add(m);
  return m;
}
function wire(root: T.Group, name: string, points: T.Vector3[], r: number, material: T.Material) {
  const path = new T.CatmullRomCurve3(points, true);
  put(root, name, new T.TubeGeometry(path, points.length * 2, r, 6, true), material);
}
// The structural cover has one unbroken boundary per side. Trace actual
// edges, including the long return around the sides of the fenders.
function edge(g: T.BufferGeometry) {
  const index = g.index!,
    n = g.attributes.position.count;
  const exterior = new Set<number>();
  for (let i = 0; i < index.count; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = index.getX(i + j),
        b = index.getX(i + ((j + 1) % 3));
      const k = Math.min(a, b) * n + Math.max(a, b);
      if (!exterior.delete(k)) exterior.add(k);
    }
  const links = new Map<number, number[]>();
  for (const k of exterior) {
    const i = Math.floor(k / n),
      j = k % n;
    for (const [a, b] of [
      [i, j],
      [j, i],
    ])
      links.set(a, [...(links.get(a) ?? []), b]);
  }
  const loops: T.Vector3[][] = [];
  for (const start of links.keys()) {
    const loop: T.Vector3[] = [];
    let next = start;
    while (links.has(next)) {
      const adjacent = links.get(next)!;
      if (adjacent.length !== 2) return;
      links.delete(next);
      loop.push(new T.Vector3().fromBufferAttribute(g.attributes.position, next));
      next = links.has(adjacent[0]) ? adjacent[0] : adjacent[1];
      if (!links.has(next) && !adjacent.includes(start)) return;
    }
    loops.push(loop);
  }
  if (loops.length === 2 && loops.every((loop) => loop.length === 133)) return loops;
}

type Section = [radius: number, depth: number, gain: number][];
// Sweep the turned optical section in millimetres. Each inclination was
// measured at the actual cover and inner reflector on both sides.
export function turnedReflector(
  mount: [number, number, number, number, number],
  sign: number,
  profile: Section,
) {
  const [x, y, z, dy, dz] = mount;
  const pos: number[] = [],
    idx: number[] = [],
    rgb: number[] = [];
  const n = 72;
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n;
    for (const [r, depth, gain] of profile) {
      const du = r * Math.sin(a),
        dv = r * Math.cos(a);
      pos.push((x + dy * du + dz * dv + depth) / 1000, (y + du) / 1000, (sign * (z + dv)) / 1000);
      const value = gain * (r > 22 ? (i % 3 === 0 ? 0.68 : 1) : 1);
      rgb.push(value, value, value);
    }
    for (let j = 1; j < profile.length; j++) {
      const a = i * profile.length + j,
        b = ((i + 1) % n) * profile.length + j;
      idx.push(a - 1, b - 1, a, a, b - 1, b);
    }
  }
  const g = new T.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  g.computeVertexNormals();
  return g;
}

export function sedanLens(cover: T.Mesh, c: Car) {
  const tinted = c.lensTint !== 'Clear';
  // buildOptics resolves the selected lens dye before the stock fittings.
  const tint = tinted
    ? (cover.material as T.MeshStandardMaterial).color.clone()
    : new T.Color(c.light);
  const glass = new T.MeshPhysicalMaterial({
    color: tinted ? tint : '#e1ebfa',
    roughness: 0.065,
    metalness: 0.08,
    clearcoat: 1,
    ior: 1.5,
    transparent: true,
    opacity: tinted ? 0.38 : 0.145,
    depthWrite: false,
    side: T.DoubleSide,
  });
  glass.forceSinglePass = true;
  return { glass, tint: tint as T.Color };
}

function front(body: T.Group, c: Car) {
  const cover = body.getObjectByName('headlight_cover'),
    back = body.getObjectByName('headlight_reflector');
  if (
    !(cover instanceof T.Mesh && back instanceof T.Mesh && cover.visible && back.visible) ||
    cover.geometry.attributes.position.count !== 2196 ||
    cover.geometry.index?.count !== 12366 ||
    back.geometry.attributes.position.count !== 6162 ||
    back.geometry.index?.count !== 35208
  )
    return;
  const loops = edge(cover.geometry);
  if (!loops) return;
  const root = new T.Group();
  root.name = 'Yaris headlights';
  const { glass, tint } = sedanLens(cover, c);
  cover.material = glass;
  back.material = finish('#62707d', 0, 0.29, 0.8);
  const seal = finish('#1a1c20', 0, 0.55);
  for (const loop of loops) wire(root, 'Cover seal', loop, 0.004, seal);
  const bowl = chrome();
  bowl.vertexColors = true;
  const black = finish('#141a23', 0, 0.27, 0.48);
  const glassBulb = finish(tint, c.lamps ? 3.4 : 0.05, 0.12, 0.5);
  const amber = finish('#ff851b', c.lamps ? 0.48 : 0.05, 0.26, 0.38);
  for (const s of [-1, 1]) {
    for (const outer of [false, true]) {
      const radius = outer ? 45 : 62;
      const ring = (name: string, material: T.Material, rows: Section) =>
        put(
          root,
          name,
          turnedReflector(
            outer ? [-1719, 744, 731, 0.62, 0.99] : [-1803, 722, 629, 0.35, 0.55],
            s,
            rows,
          ),
          material,
        );
      ring('Lamp cup', black, [
        [radius, outer ? 48 : 66, 1],
        [radius, 1, 1],
        [radius - 3, -1, 1],
        [radius - 7, 1, 1],
        [radius - 8, 32, 1],
        [0, 36, 1],
      ]);
      ring('Fluted reflector', bowl, [
        [radius - 1, 1, 0.38],
        [radius - 3, -2, 1],
        [radius - 7, -2, 0.84],
        [radius - 8, 1, 0.4],
        [radius - 10, 5, 1],
        [radius * 0.59, 15, 0.74],
        [radius * 0.32, 22, 1],
        [radius * 0.24, 24, 0.6],
      ]);
      if (outer) {
        ring('Indicator prism', amber, [
          [0, 9, 1],
          [12, 11, 1],
          [16, 16, 1],
          [17, 23, 1],
        ]);
        ring('Amber return', amber, [
          [35, 2, 1],
          [34, 2, 1],
          [33, 4, 1],
        ]);
      } else {
        ring('Projector seat', black, [
          [33, 18, 1],
          [32, 2, 1],
          [28, 0, 1],
          [22, 2, 1],
          [20, 20, 1],
        ]);
        ring('Projector bezel', bowl, [
          [31, 2, 0.6],
          [30, -1, 1],
          [28, -2, 1],
          [25, -2, 0.8],
          [23, 1, 0.5],
          [22, 8, 0.7],
        ]);
        ring('Low beam', glassBulb, [
          [0, -8, 1],
          [8, -7, 1],
          [14, -5, 1],
          [19, -1, 1],
          [22, 3, 1],
          [23, 10, 1],
        ]);
      }
    }
  }
  body.add(root);
}

// Measured aperture sections between the boot edge and the quarter-panel
// return. A bowed cover spans the two open bulb sockets in each steel tub.
// Each row is height, inboard x/z, outboard x/z and the crown at midspan.
const stations = [
  [753, 2011, 463, 1880, 721, 57],
  [776, 2012, 466, 1878, 722, 58],
  [810, 2011, 477, 1875, 721, 59],
  [847, 2007, 494, 1873, 718, 59],
  [881, 1999, 511, 1870, 708, 58],
  [910, 1990, 529, 1869, 698, 53],
  [931, 1982, 545, 1871, 683, 47],
  [944, 1970, 561, 1874, 672, 31],
  [953, 1959, 581, 1883, 659, 12],
  [959, 1936, 608, 1903, 641, 3],
];
function tailPoint(s: number, u: number, h: number, inset = 0) {
  const i = Math.max(
    1,
    stations.findIndex((row) => row[0] >= h),
  );
  const a = stations[i - 1],
    b = stations[i];
  const t = (h - a[0]) / (b[0] - a[0]);
  const at = (j: number) => T.MathUtils.lerp(a[j], b[j], t);
  const x = T.MathUtils.lerp(at(1), at(3), u) + 4 * at(5) * u * (1 - u);
  const z =
    T.MathUtils.lerp(at(2), at(4), u) + 4 * Math.min(27, (at(4) - at(2)) * 0.22) * u * u * (1 - u);
  return new T.Vector3((x - inset) / 1000, h / 1000, (s * z) / 1000);
}

// The engineering deck ends at the bulb sockets. The same sealed lens
// backs the stock prisms and supplies the measured station grid for swaps.
export function bindYarisLens(body: T.Group) {
  const tub = body.getObjectByName('taillight_rear');
  if (
    !(tub instanceof T.Mesh) ||
    tub.geometry.attributes.position.count !== 2842 ||
    tub.geometry.index?.count !== 15780 ||
    body.getObjectByName('taillight_aperture')
  )
    return;
  const vertices: number[] = [],
    triangles: number[] = [];
  for (const s of [-1, 1]) {
    for (let j = 0; j <= 28; j++)
      for (let i = 0; i <= 36; i++) {
        const k = vertices.length / 3;
        vertices.push(...tailPoint(s, i / 36, 753 + (206 * j) / 28, 2).toArray());
        if (i && j) triangles.push(k - 38, k - 37, k, k - 38, k, k - 1);
      }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  geometry.userData.shared = true;
  const seal = new T.Mesh(geometry, tub.material);
  seal.name = 'taillight_aperture';
  body.add(seal);
}

// This triangle-shaped opening narrows by almost 90% towards the top.
// Fit each row to the measured width rather than stretching a rectangle.
export const yarisRearSeat: Contour = {
  x: 1.98,
  y: 0.856,
  z: 0.592,
  width: 0.259,
  height: 0.206,
  bottom: 0.753,
  point(u, v, relief) {
    const p = tailPoint(1, u, 753 + 206 * v, 2);
    return [p.x - 1.98 + relief, p.y - 0.856, p.z - 0.592];
  },
  inside(dx, dy, dz) {
    const h = 856 + 1000 * dy;
    if (h < 756 || h > 956) return false;
    const z = 0.592 + dz;
    if (z < tailPoint(1, 0.012, h).z || z > tailPoint(1, 0.988, h).z) return false;
    let a = 0,
      b = 1;
    for (let i = 0; i < 9; i++) {
      const u = (a + b) / 2;
      if (tailPoint(1, u, h).z < z) a = u;
      else b = u;
    }
    return Math.abs(tailPoint(1, (a + b) / 2, h, 2).x - 1.98 - dx) < 0.033;
  },
};

function tail(root: T.Group, s: number, c: Car, sealed: boolean) {
  const shell = finish('#25161e', 0, 0.29);
  const ruby = finish('#b00610', c.lamps ? 1.55 : 0.034, 0.19, 0.34);
  const clear = finish('#d7e3ea', 0.015, 0.24, 0.63);
  const indicator = finish('#f59829', c.lamps ? 0.35 : 0.04, 0.25);
  const red = finish('#ff2124', c.lamps ? 2.35 : 0.09, 0.18, 0.29);
  const trim = chrome();
  const batches = new Map<string, { pos: number[]; idx: number[]; mat: T.Material }>();
  const sample = (
    name: string,
    mat: T.Material,
    h0: number,
    h1: number,
    u0: number,
    u1: number,
    inset = 0,
    n = 5,
  ) => {
    if (!batches.has(name)) batches.set(name, { pos: [], idx: [], mat });
    const { pos, idx } = batches.get(name)!;
    const width = 36;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= width; i++) {
        const u = T.MathUtils.lerp(u0, u1, i / width),
          h = T.MathUtils.lerp(h0, h1, j / n);
        const v = tailPoint(s, u, h, inset);
        pos.push(v.x, v.y, v.z);
        if (i && j) {
          const k = pos.length / 3 - 1;
          idx.push(k - width - 2, k - width - 1, k, k - width - 2, k, k - 1);
        }
      }
  };
  if (!sealed) sample('Sealed rear housing', shell, 753, 959, 0, 1, 2, 28);
  sample('Lower reflector', ruby, 756, 802, 0.016, 0.986, 0, 8);
  sample('Backup lens', clear, 805, 846, 0.016, 0.5);
  sample('Signal lens', indicator, 805, 846, 0.509, 0.986);
  sample('Brake lens', ruby, 849, 957, 0.016, 0.986, 0, 24);
  for (const y of [767, 779, 791, 861, 873, 885, 897, 909, 921, 933, 945]) {
    sample('Reflector flute', red, y, y + 2.8, 0.036, 0.958, -1.2, 1);
  }
  for (const y of [810, 818, 826, 834, 842])
    sample('Prismatic rib', trim, y, y + 1.55, 0.026, 0.964, -1, 1);
  for (const [name, { pos, idx, mat }] of batches) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    put(root, name, g, mat);
  }
  const border: T.Vector3[] = [];
  for (let i = 0; i < 20; i++) border.push(tailPoint(s, i / 20, 754));
  for (const [h] of stations) border.push(tailPoint(s, 1, h));
  for (const [h] of [...stations].reverse()) border.push(tailPoint(s, 0, h));
  // Fold the perimeter back into the lamp tub. The flange remains
  // behind the glazing even from the side or with a modified valance.
  const pos: number[] = [],
    idx: number[] = [];
  for (const [i, v] of border.entries()) {
    pos.push(v.x, v.y, v.z, v.x - 0.038, v.y, v.z - s * 0.014);
    const a = i * 2,
      b = (a + 2) % (border.length * 2);
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const flange = new T.BufferGeometry();
  flange.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  flange.setIndex(idx);
  flange.computeVertexNormals();
  put(root, 'Rear return', flange, shell);
  wire(root, 'Rear seal', border, 0.0034, shell);
}

export function dressYarisLights(body: T.Group, c: Car) {
  if (c.model !== 'toyaris10') return;
  if (c.headlightStyle === 'Stock' && !body.getObjectByName('Yaris headlights')) front(body, c);
  const rear = body.getObjectByName('taillight_rear');
  if (
    c.tailStyle === 'Stock' &&
    rear instanceof T.Mesh &&
    rear.visible &&
    rear.geometry.attributes.position.count === 2842 &&
    rear.geometry.index?.count === 15780 &&
    !body.getObjectByName('Yaris rear lenses')
  ) {
    rear.material = finish('#2b161c', 0, 0.41);
    const root = new T.Group();
    root.name = 'Yaris rear lenses';
    const seal = body.getObjectByName('taillight_aperture');
    if (seal instanceof T.Mesh) seal.material = rear.material;
    for (const s of [-1, 1]) tail(root, s, c, !!seal);
    body.add(root);
  }
}
