import * as T from 'three';
import { carById, type Car } from './model';
import { stockCoordinates } from './Replace';

// Only reviewed role corrections. In this shell headlight_11 is a narrow
// lower grille bar, while trim_23 holds the two moulded covers.
export function frontLensNode(id: string): string | undefined {
  return id === 'cmu001168' ? 'trim_23' : undefined;
}

type Vertex = T.Vector3;
type Lens = { centre: Vertex; radius: number; ring: Vertex[]; skin: T.Triangle[] };
const pi = Math.PI;
const rise = (a: Vertex, b: Vertex) => Math.hypot(a.z - b.z, a.y - b.y);

// Unwrap a single, forward-facing disc in the YZ plane. A perimeter must
// be a closed loop around the centre, with every segment present in the
// actual index buffer. Reject handles, paired pods and wraparound lights.
function aperture(skin: T.Triangle[]): Lens | undefined {
  if (skin.length < 6 || skin.length > 900) return;
  const counts = new Map<Vertex, Map<Vertex, number>>();
  for (const tri of skin) {
    const vs = [tri.a, tri.b, tri.c];
    const normal = tri.getNormal(new T.Vector3());
    if (Math.abs(normal.x) < 0.08) return;
    for (const v of vs) {
      let row = counts.get(v);
      if (!row) counts.set(v, (row = new Map()));
      for (const w of vs) if (w !== v) row.set(w, (row.get(w) ?? 0) + 1);
    }
  }
  const rim: Vertex[] = [];
  for (const [v, edges] of counts) {
    const list = [...edges.values()];
    if (list.some((n) => n > 2)) return;
    const count = list.filter((n) => n === 1).length;
    if (count === 2) rim.push(v);
    else if (count) return;
  }
  if (rim.length < 8 || rim.length > 120 || skin.length !== 2 * counts.size - rim.length - 2)
    return;
  const bounds = new T.Box3().setFromPoints(rim);
  const centre = bounds.getCenter(new T.Vector3());
  const width = bounds.max.z - bounds.min.z,
    height = bounds.max.y - bounds.min.y;
  if (
    width < 0.082 ||
    height < 0.076 ||
    width > 0.36 ||
    height > 0.3 ||
    width / height > 2 ||
    height / width > 1.7
  )
    return;
  const angle = (v: Vertex) => Math.atan2(v.y - centre.y, v.z - centre.z);
  rim.sort((a, b) => angle(a) - angle(b));
  const ring: Vertex[] = [];
  const edge = new T.Line3(),
    q = new T.Vector3();
  let radius = Infinity;
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i],
      b = rim[(i + 1) % rim.length];
    if (counts.get(a)?.get(b) !== 1) return;
    const arc = (angle(b) - angle(a) + 2 * pi) % (2 * pi);
    if (arc < 0.001 || arc > 1.4) return;
    edge.set(a, b);
    edge.start.x = edge.end.x = centre.x;
    radius = Math.min(radius, rise(centre, edge.closestPointToPoint(centre, true, q)));
    const n = Math.ceil((arc * 56) / (2 * pi));
    for (let j = 0; j < n; j++) ring.push(a.clone().lerp(b, j / n));
  }
  if (radius < 0.038 || radius < Math.max(width, height) * 0.25) return;
  return { centre, radius, ring, skin };
}

function measure(node: T.Mesh, pose: T.Matrix4, id: string) {
  const g = node.geometry as T.BufferGeometry,
    ix = g.index;
  const count = ix?.count ?? g.attributes.position.count;
  if (count < 36 || count > 5400 || count % 3) return;
  const p = stockCoordinates(node, pose);
  const info = carById(id);
  const vertices = new Map<string, Vertex>();
  function point(i: number) {
    const v = new T.Vector3().fromBufferAttribute(p, ix?.getX(i) ?? i);
    const key = v
      .toArray()
      .map((n) => n.toFixed(5))
      .join('/');
    if (!vertices.has(key)) vertices.set(key, v);
    return vertices.get(key)!;
  }
  const a: T.Triangle[] = [],
    b: T.Triangle[] = [];
  for (let i = 0; i < count; i += 3) {
    const tri = new T.Triangle(point(i), point(i + 1), point(i + 2));
    const side = Math.sign(tri.a.z);
    for (const v of [tri.a, tri.b, tri.c])
      if (
        !Number.isFinite(v.x + v.y + v.z) ||
        v.z * side < info.width * 0.13 ||
        v.y < 0.36 ||
        v.y > info.height * 0.86 ||
        v.x > -info.length / 2 + 0.74
      )
        return;
    // The Trabant lens also has a thin perpendicular return. The 72
    // edge faces stay on the transparent cover, outside the optical disc.
    if (id === 'tra601' && Math.abs(tri.getNormal(new T.Vector3()).x) < 0.2) continue;
    (side < 0 ? a : b).push(tri);
  }
  const left = aperture(a),
    right = aperture(b);
  if (!left || !right || Math.abs(left.radius - right.radius) > 0.004) return;
  const delta = left.centre.clone();
  delta.z *= -1;
  if (delta.distanceTo(right.centre) > 0.012) return;
  for (const v of left.ring)
    if (!right.ring.some((w) => Math.hypot(v.x - w.x, v.y - w.y, v.z + w.z) < 0.012)) return;
  return [left, right];
}

// The lens assignment is deliberately narrower than the topology test.
// Keep fog lamps, isolated marker lights and hidden secondary bulbs out.
const reviewed: Record<string, number> = {
  tra601: 601,
  volbeetle: 4,
  formodelt: 69,
  mer170s: 16,
  suzcarryvan: 18,
  toycrownsuperdeluxe: 8,
  cadieldoradoconvertible: 8,
  mercsskclassic: 23,
  volvtp21classic: 8,
  cmu000525: 47,
  cmu000041: 26,
  volvopv654: 17,
};

function nearby(body: T.Group, node: T.Mesh, pose: T.Matrix4, lens: Lens) {
  const bounds = new T.Box3().setFromPoints(lens.ring);
  bounds.min.x = -Infinity;
  bounds.max.x += 0.05;
  const result: T.Triangle[] = [];
  body.traverseVisible((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o === node ||
      !/^(body|trim|chrome|headlight|glass|aero_bumper)/i.test(o.name)
    )
      return;
    const p = stockCoordinates(o, pose),
      ix = o.geometry.index;
    const n = ix?.count ?? p.count;
    for (let i = 0; i + 2 < n; i += 3) {
      const a = ix?.getX(i) ?? i,
        b = ix?.getX(i + 1) ?? i + 1,
        c = ix?.getX(i + 2) ?? i + 2;
      if (
        Math.min(p.getX(a), p.getX(b), p.getX(c)) > bounds.max.x ||
        Math.min(p.getY(a), p.getY(b), p.getY(c)) > bounds.max.y ||
        Math.max(p.getY(a), p.getY(b), p.getY(c)) < bounds.min.y ||
        Math.min(p.getZ(a), p.getZ(b), p.getZ(c)) > bounds.max.z ||
        Math.max(p.getZ(a), p.getZ(b), p.getZ(c)) < bounds.min.z
      )
        continue;
      result.push(
        new T.Triangle(...[a, b, c].map((j) => new T.Vector3().fromBufferAttribute(p, j))),
      );
    }
  });
  return result;
}

type Section = Array<[number, number, number]>;
// Fractions of measured radius, available depth, and reflectance. Above
// 1 the circular retaining ring transitions into the original outline.
const sections = {
  shroud: [
    [0.87, 0.29, 0.18],
    [0.895, 0.16, 0.28],
    [0.91, 0.115, 1.24],
    [0.95, 0.115, 0.85],
    [0.99, 0.28, 0.15],
    [1, 0.45, 0.09],
    [1.35, 0.31, 0.095],
    [2, 0, 0.06],
  ],
  bowl: [
    [0.22, 0.86, 0.22],
    [0.28, 1, 0.71],
    [0.42, 0.95, 1],
    [0.63, 0.78, 0.68],
    [0.78, 0.55, 1.16],
    [0.87, 0.29, 0.57],
  ],
  bulb: [
    [0, 0.25, 1.16],
    [0.09, 0.28, 1.3],
    [0.19, 0.43, 0.38],
    [0.22, 0.55, 0.09],
    [0.22, 0.86, 0.055],
  ],
  glass: [
    [0.2, 0.15, 0.8],
    [0.38, 0.12, 1],
    [0.4, 0.17, 0.8],
    [0.56, 0.115, 1],
    [0.58, 0.185, 0.8],
    [0.71, 0.12, 1],
    [0.731, 0.184, 0.8],
    [0.86, 0.14, 1],
  ],
} satisfies Record<string, Section>;
type Piece = keyof typeof sections;
type Batch = { pos: number[]; colors: number[]; indices: number[] };
// Broad phase only. The final depth still comes from intersecting actual
// triangles, including the original moulding behind the clear cover.
function partition(triangles: T.Triangle[], lens: Lens) {
  const box = new T.Box3().setFromPoints(lens.ring);
  const cells = Array.from({ length: 100 }, () => [] as T.Triangle[]);
  const bin = (v: number, a: number, b: number) =>
    T.MathUtils.clamp(Math.floor((10 * (v - a)) / (b - a)), 0, 9);
  const row = (p: Vertex) => bin(p.y, box.min.y, box.max.y);
  const col = (p: Vertex) => bin(p.z, box.min.z, box.max.z);
  for (const t of triangles) {
    const y0 = Math.min(row(t.a), row(t.b), row(t.c)),
      y1 = Math.max(row(t.a), row(t.b), row(t.c));
    const z0 = Math.min(col(t.a), col(t.b), col(t.c)),
      z1 = Math.max(col(t.a), col(t.b), col(t.c));
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) cells[y * 10 + z].push(t);
  }
  return (p: Vertex) => cells[row(p) * 10 + col(p)];
}

function appendLens(lens: Lens, obstacles: T.Triangle[], output: Map<Piece, Batch>) {
  const { ring, centre, radius, skin } = lens;
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(1, 0, 0)),
    hit = new T.Vector3();
  const n = ring.length;
  const cover = partition(skin, lens),
    surrounds = partition(obstacles, lens);
  let depth = Math.min(0.033, radius * 0.4);
  const rows = new Map<number, Vertex[]>();
  for (const profile of Object.values(sections))
    for (const [r, scale] of profile) {
      if (r === 2 || rows.has(r)) continue;
      const row: Vertex[] = [];
      for (const rim of ring) {
        const fraction = (radius * 0.86) / rise(centre, rim);
        const p = centre
          .clone()
          .lerp(rim, r <= 1 ? r * fraction : T.MathUtils.lerp(fraction, 1, r - 1));
        ray.origin.copy(p);
        ray.origin.x = -10;
        let x = Infinity;
        for (const t of cover(p))
          if (ray.intersectTriangle(t.a, t.b, t.c, false, hit)) {
            if (Number.isFinite(x) && Math.abs(hit.x - x) > 0.0003) return false;
            x = hit.x;
          }
        if (!Number.isFinite(x)) return false;
        for (const t of surrounds(p)) {
          if (!ray.intersectTriangle(t.a, t.b, t.c, false, hit)) continue;
          const gap = hit.x - x;
          if (gap <= 0.0008) return false;
          depth = Math.min(depth, (gap - 0.0008) / (r < 0.87 ? 1 : scale));
        }
        p.x = x;
        row.push(p);
      }
      rows.set(r, row);
    }
  if (depth < 0.006) return false;
  rows.set(2, ring);
  for (const key of Object.keys(sections) as Piece[]) {
    const batch = output.get(key) ?? { pos: [], colors: [], indices: [] };
    const { pos, colors, indices } = batch;
    const profile = sections[key];
    const base = pos.length / 3;
    for (let j = 0; j < profile.length; j++) {
      const [r, d, reflectance] = profile[j],
        row = rows.get(r)!;
      for (let i = 0; i < n; i++) {
        const p = row[i];
        pos.push(p.x + d * depth, p.y, p.z);
        const gain = reflectance * (key === 'bowl' && i % 2 === 1 ? 0.64 : 1);
        colors.push(gain, gain, gain);
        if (!j) continue;
        const a = base + (j - 1) * n + i,
          b = base + (j - 1) * n + ((i + 1) % n);
        if (profile[j - 1][0] !== 0) indices.push(a, a + n, b);
        indices.push(a + n, b + n, profile[j - 1][0] === 0 ? base : b);
      }
    }
    output.set(key, batch);
  }
  return true;
}

// The DMC exports both rectangular lamps under one flat cover on each side.
// Fit four fluted glass cells in the measured 387 × 112 mm covers. The
// separate inner white cards sit 30 mm back, ahead of the original shell.
function sealedBeams(body: T.Group, cover: T.Mesh, pieces: Map<Piece, Batch>) {
  const source = cover.geometry;
  const cards = body.getObjectByName('headlight_14');
  if (
    !(cards instanceof T.Mesh) ||
    cards.geometry.attributes.position.count !== 16 ||
    source.attributes.position.count !== 72
  )
    return false;
  const bounds = new T.Box3(),
    vertex = new T.Vector3();
  for (let i = 0; i < source.attributes.position.count; i++)
    bounds.expandByPoint(vertex.fromBufferAttribute(source.attributes.position, i));
  if (
    bounds.min.distanceTo(new T.Vector3(-2.035, 0.585, -0.786)) > 0.002 ||
    bounds.max.distanceTo(new T.Vector3(-1.981, 0.697, 0.786)) > 0.002
  )
    return false;
  const n = 48;
  for (const part of Object.keys(sections) as Piece[]) {
    const batch: Batch = { pos: [], colors: [], indices: [] };
    const profile = sections[part];
    for (const side of [-1, 1])
      for (const slot of [0, 1]) {
        const base = batch.pos.length / 3;
        for (const [j, [radius, depth, tone]] of profile.entries())
          for (let i = 0; i < n; i++) {
            const angle = (i * Math.PI * 2) / n;
            const s = Math.sin(angle),
              t = Math.cos(angle);
            const power = radius < 0.32 ? 2 : radius > 1 ? 14 : 5;
            const r =
              (radius <= 1 ? radius : 0.94 + 0.06 * radius) /
              Math.hypot(Math.abs(s) ** (power / 2), Math.abs(t) ** (power / 2)) ** (2 / power);
            const y = 0.641 + 0.052 * r * s,
              z = 0.49575 + 0.1935 * slot + 0.091 * r * t;
            const surface = -2.035 + 0.225 * (y - 0.585) + 0.021 * (z - 0.399);
            batch.pos.push(surface + 0.0015 + 0.022 * depth, y, z * side);
            const gain = tone * (part === 'bowl' && i % 2 ? 0.59 : 1);
            batch.colors.push(gain, gain, gain);
            if (!j) continue;
            const a = base + (j - 1) * n + i,
              b = base + (j - 1) * n + ((i + 1) % n);
            if (profile[j - 1][0] !== 0) batch.indices.push(a, a + n, b);
            batch.indices.push(a + n, b + n, b);
          }
      }
    pieces.set(part, batch);
  }
  cards.visible = false;
  return true;
}

export function dressReflectors(body: T.Group, c: Car) {
  if (c.headlightStyle !== 'Stock') return;
  const rectangular = c.model === 'dmc12classic';
  const name = rectangular
    ? 'headlight_12'
    : (frontLensNode(c.model) ??
      (Object.hasOwn(reviewed, c.model) ? 'headlight_' + reviewed[c.model] : undefined));
  if (!name || body.getObjectByName('Stock reflector pair')) return;
  let source: T.Mesh | undefined;
  body.traverseVisible((o) => {
    if (o instanceof T.Mesh && (o.name === name || o.userData.original === name)) source = o;
  });
  if (!source) return;
  body.updateWorldMatrix(true, true);
  const pose = body.matrixWorld.clone().invert();
  const pieces = new Map<Piece, Batch>();
  if (rectangular) {
    if (!sealedBeams(body, source, pieces)) return;
  } else {
    const pair = measure(source, pose, c.model);
    if (!pair) return;
    for (const lens of pair)
      if (!appendLens(lens, nearby(body, source, pose, lens), pieces)) return;
  }
  const group = new T.Group();
  group.name = 'Stock reflector pair';
  const tint = c.lensTint !== 'Clear';
  const filter = source.name.startsWith('trim_') ? body.getObjectByName('headlight_11') : source;
  const light =
    tint && filter instanceof T.Mesh ? filter.material.color.clone() : new T.Color(c.light);
  const lensColor = tint ? light : '#c5d7ee';
  const materials = {
    shroud: new T.MeshStandardMaterial({ color: '#a2acb5', metalness: 0.72, roughness: 0.26 }),
    bowl: new T.MeshStandardMaterial({
      color: tint ? light : '#c5cfda',
      metalness: 0.81,
      roughness: 0.21,
      flatShading: true,
      emissive: light,
      emissiveIntensity: c.lamps ? 0.65 : 0,
    }),
    bulb: new T.MeshPhysicalMaterial({
      color: tint ? light : '#6385ad',
      metalness: 0.5,
      clearcoat: 1,
      roughness: 0.11,
      emissive: light,
      emissiveIntensity: c.lamps ? 4.1 : 0,
    }),
    glass: new T.MeshPhysicalMaterial({
      color: lensColor,
      metalness: 0.12,
      clearcoat: 1,
      roughness: 0.12,
      opacity: 0.19,
      transparent: true,
      depthWrite: false,
      flatShading: true,
      forceSinglePass: true,
    }),
  };
  for (const [key, batch] of pieces) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(batch.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(batch.colors, 3));
    g.setIndex(batch.indices);
    g.computeVertexNormals();
    const m = materials[key];
    m.vertexColors = true;
    m.side = T.DoubleSide;
    const part = new T.Mesh(g, m);
    part.name = 'Reflector ' + key;
    part.userData.tab = 'Lights';
    if (key === 'glass') part.renderOrder = 1;
    group.add(part);
  }
  body.add(group);
  // Keep the actual source cover, UVs and shape. This instance gets its
  // own material so switching vehicles cannot modify another shared build.
  source.material = new T.MeshPhysicalMaterial({
    color: lensColor,
    transparent: true,
    opacity: tint ? 0.32 : 0.125,
    depthWrite: false,
    roughness: 0.055,
    clearcoat: 1,
    ior: 1.5,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  source.userData = { ...source.userData, tab: 'Lights' };
  source.renderOrder = 2;
}
