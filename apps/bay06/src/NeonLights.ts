import * as T from 'three';
import type { Car } from './model';
import { sedanLens, turnedReflector } from './YarisLights';

function insert(root: T.Object3D, name: string, geometry: T.BufferGeometry, material: T.Material) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.userData.tab = 'Lights';
  root.add(mesh);
}

// The moulded cover has a rolled edge and an 80 mm return. Follow its
// original 32 stations, then transition into a circular reflector mouth.
// Radius in the two axes, depth along X and facet brightness, all lengths in mm.
type Ring = [number, number, number, number];
function housing(side: number, profile: Ring[]) {
  const xyz: number[] = [],
    rgb: number[] = [],
    faces: number[] = [];
  const round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.83;
  for (let j = 0; j < 32; j++) {
    const y = Math.cos((j * Math.PI) / 16),
      z = Math.sin((j * Math.PI) / 16);
    for (const [i, [height, width, depth, intensity]] of profile.entries()) {
      const dy = height * (height === width ? y : round(y));
      const dz = width * (height === width ? z : round(z));
      const x = -1993 + 0.57 * dy + 0.45 * dz + depth;
      xyz.push(x / 1000, (633 + dy) / 1000, (side * (586 + dz)) / 1000);
      const shade = intensity * (j % 2 ? 1 : 0.77);
      rgb.push(shade, shade, shade);
      if (i) {
        const a = j * profile.length + i,
          b = ((j + 1) % 32) * profile.length + i;
        faces.push(a - 1, b - 1, a, a, b - 1, b);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// X, lower and upper edge Y, and the outboard Z at the bumper lip.
// The right recess sits ~1.5 mm lower and ~0.8 mm further forward.
const recess = [
  [-1870, 483, 499, 774],
  [-1864, 473, 508, 774],
  [-1855, 468, 514, 775],
  [-1843, 466, 517, 778],
  [-1820, 467, 518, 784],
  [-1796, 468, 518, 790],
  [-1773, 468, 520, 796],
  [-1751, 470, 520, 802],
  [-1730, 472, 522, 807],
  [-1709, 475, 523, 812],
  [-1699, 480, 523, 815],
  [-1691, 491, 524, 817],
  [-1685, 506, 523, 818],
  [-1682, 513, 519, 819],
];
function marker(side: number, lens: boolean) {
  const g = new T.BoxGeometry(1, 1, 1, 4 * (recess.length - 1), 6, 1);
  const p = g.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const u = (0.5 + p.getX(i)) * (recess.length - 1);
    const left = Math.min(recess.length - 2, Math.floor(u));
    const [x, low, high, lip] = recess[left].map((a, k) =>
      T.MathUtils.lerp(a, recess[left + 1][k], u - left),
    );
    const v = p.getY(i) * 2,
      face = p.getZ(i) > 0;
    const y = (low + high) / 2 + (high - low) * v * (lens ? 0.415 : 0.51);
    const depth = lens ? (face ? 3.2 + 1.3 * (1 - v * v) : 0) : face ? 1 : -13;
    const z = lip + depth - 1.6 * v;
    const dx = lens ? (x + 1776) * 0.974 - 1776 : x;
    p.setXYZ(
      i,
      (dx - (side < 0 ? 0.8 : 0)) / 1000,
      (y - (side < 0 ? 1.5 : 0)) / 1000,
      (side * z) / 1000,
    );
    const gain = Math.round(u * 4) % 2 ? 0.59 : 1;
    colors.push(gain, gain, gain);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function hasPocket(geometry: T.BufferGeometry, side: number) {
  const p = geometry.attributes.position,
    index = geometry.index;
  const anchors = [
    [-1864, 487, 774],
    [-1814, 498, 776],
    [-1750, 487, 794],
    [-1687, 524, 814],
  ];
  // Some kits leave all the original vertices but retire triangles. Only
  // referenced points on the remaining upper corners can support a lens.
  for (let i = 0; i < (index?.count ?? p.count); i++) {
    const k = index ? index.getX(i) : i;
    const z = p.getZ(k) * side;
    if (z < 0.77 || z > 0.82) continue;
    const x = p.getX(k) * 1000,
      y = p.getY(k) * 1000;
    for (let j = anchors.length - 1; j >= 0; j--) {
      const [a, b, c] = anchors[j];
      if (Math.abs(a - x) < 3 && Math.abs(b - y) < 3 && Math.abs(c - z * 1000) < 3)
        anchors.splice(j, 1);
    }
    if (!anchors.length) return true;
  }
  return false;
}

// Each loft ends in a tiny open 32-point ring. Close it using the existing
// vertices so a centre ray always meets glass before the bulb.
function closeLensCentres(cover: T.Mesh) {
  const source = cover.geometry as T.BufferGeometry;
  const p = source.attributes.position;
  const indices = Array.from(source.index!.array);
  for (const side of [-1, 1]) {
    const points = [];
    for (let i = 0; i < p.count; i++) {
      const dy = p.getY(i) - 0.633,
        dz = p.getZ(i) - side * 0.586;
      if (Math.hypot(dy, dz) < 0.00025) points.push({ i, angle: Math.atan2(dz, dy) });
    }
    if (points.length !== 32) return;
    points.sort((a, b) => a.angle - b.angle);
    // Quantisation merges some neighbours. Triangulate in projection so
    // coincident points do not introduce zero-area faces into the cap.
    const outline = points.map(({ i }) => new T.Vector2(p.getY(i), p.getZ(i)));
    for (const [a, b, d] of T.ShapeUtils.triangulateShape(outline, []))
      indices.push(points[a].i, points[d].i, points[b].i);
  }
  const g = source.clone();
  g.userData.shared = false;
  g.setIndex(indices);
  cover.geometry = g;
}

function removeFrontSeals(body: T.Group) {
  // The front and rear seals share one source mesh. Keep the tail seals
  // on their original vertices without touching the cached index buffer.
  const seals = body.getObjectByName('trim_lamp_gaskets');
  if (!(seals instanceof T.Mesh)) return;
  const g = seals.geometry as T.BufferGeometry;
  if (g.attributes.position.count !== 792 || g.index?.count !== 4608) return;
  const keep = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const a = g.index.getX(i);
    if (g.attributes.position.getX(a) > 0) keep.push(a, g.index.getX(i + 1), g.index.getX(i + 2));
  }
  if (keep.length !== 2304) return;
  const copy = g.clone();
  copy.userData.shared = false;
  copy.setIndex(keep);
  seals.geometry = copy;
}

export function dressNeonLights(body: T.Group, c: Car) {
  if (c.model !== 'neon' || body.getObjectByName('Neon front fittings')) return;
  const cover = body.getObjectByName('headlight_cover');
  if (!(cover instanceof T.Mesh) || cover.geometry.attributes.position.count !== 320) return;
  const stock = c.headlightStyle === 'Stock';
  if (stock && (!cover.visible || cover.geometry.index?.count !== 1536)) return;
  const root = new T.Group();
  root.name = 'Neon front fittings';
  body.add(root);
  const dark = new T.MeshStandardMaterial({
    color: '#171b21',
    side: T.DoubleSide,
    roughness: 0.48,
  });
  const bumper = body.getObjectByName('body_front_bumper');
  if (bumper instanceof T.Mesh && bumper.visible) {
    for (const side of [-1, 1]) {
      if (!hasPocket(bumper.geometry, side)) continue;
      const amber = new T.MeshPhysicalMaterial({
        color: '#ff8d18',
        emissive: '#ff6309',
        emissiveIntensity: c.lamps ? 0.74 : 0.045,
        vertexColors: true,
        side: T.DoubleSide,
        clearcoat: 1,
        roughness: 0.26,
      });
      insert(bumper, 'Neon marker seal', marker(side, false), dark);
      insert(bumper, 'Neon amber marker', marker(side, true), amber);
    }
  }
  if (!stock) {
    cover.visible = false;
    removeFrontSeals(body);
    // A shallow blank closes the body aperture behind a replacement unit.
    for (const side of [-1, 1])
      insert(
        root,
        'Neon socket liner',
        housing(side, [
          [97, 141, 72, 1],
          [1, 1, 73, 1],
        ]),
        dark,
      );
    return;
  }
  const { glass, tint } = sedanLens(cover, c);
  closeLensCentres(cover);
  cover.material = glass;
  cover.userData.tab = 'Lights';
  const bright = new T.MeshStandardMaterial({
    color: '#e3e7ed',
    emissive: tint,
    emissiveIntensity: c.lamps ? 0.51 : 0,
    metalness: 0.9,
    roughness: 0.18,
    vertexColors: true,
    side: T.DoubleSide,
  });
  const bulb = new T.MeshPhysicalMaterial({
    color: tint,
    emissive: tint,
    emissiveIntensity: c.lamps ? 3.7 : 0.045,
    roughness: 0.14,
    metalness: 0.24,
    clearcoat: 1,
    side: T.DoubleSide,
  });
  for (const side of [-1, 1]) {
    insert(
      root,
      'Neon lamp tub',
      housing(side, [
        [94, 138, 79, 1],
        [90, 132, 3, 1],
        [86, 128, -1, 1],
        [74, 74, 15, 1],
        [72, 72, 64, 1],
        [1, 1, 64, 1],
      ]),
      dark,
    );
    insert(
      root,
      'Neon reflector surround',
      housing(side, [
        [86, 126, 2, 0.28],
        [83, 124, -3, 1],
        [80, 120, -4, 0.88],
        [78, 110, 1, 0.65],
        [76, 91, 5, 0.52],
        [74, 74, -4, 0.72],
      ]),
      bright,
    );
    const ring = (name: string, material: T.Material, rows: [number, number, number][]) =>
      insert(root, name, turnedReflector([-1993, 633, 586, 0.57, 0.45], side, rows), material);
    ring('Neon fluted reflector', bright, [
      [75, -3, 0.37],
      [73, -7, 1],
      [70, -8, 0.96],
      [67, -6, 0.37],
      [65, -1, 0.66],
      [59, 8, 1],
      [47, 18, 0.8],
      [33, 26, 0.61],
      [21, 30, 1],
      [18, 31, 0.3],
    ]);
    ring('Neon bulb seat', dark, [
      [19, 34, 1],
      [19, 16, 1],
      [16, 13, 1],
      [13, 14, 1],
      [12, 31, 1],
    ]);
    ring('Neon low beam', bulb, [
      [0, 4, 1],
      [7, 5, 1],
      [11, 9, 1],
      [14, 16, 1],
      [14, 25, 1],
    ]);
  }
}
