import * as T from 'three';
import { sedanLens, turnedReflector } from './YarisLights';
import type { Car } from './model';

type Mount = Parameters<typeof turnedReflector>[0];
type Section = Parameters<typeof turnedReflector>[2];
type Profile = {
  name: string;
  stamp: [vertices: number, faces: number, indices: number, positions: number];
  lamps: [Mount, number][];
  brow: [number, number, number][];
};

// X,Y,Z of the rim seat in millimetres, then dX/dY and dX/dZ around the
// measured circle. The F10's outer lens curves away fastest at the shoulder.
const seven: Profile = {
  name: 'headlight_34',
  stamp: [114, 166, 1852238937, 1266742609],
  lamps: [
    [[-2375, 650, 532, 0.207, 0.377], 47],
    [[-2323, 654, 662, 0.259, 0.426], 55],
    [[-2257, 662, 781, 0.265, 0.855], 21],
  ],
  brow: [
    [-2381, 700, 510],
    [-2360, 718, 550],
    [-2337, 722, 600],
    [-2314, 727, 650],
    [-2291, 732, 700],
    [-2265, 736, 750],
    [-2243, 737, 780],
    [-2224, 734, 800],
    [-2186, 728, 822],
    [-2176, 706, 831],
  ],
};
const five: Profile = {
  name: 'headlight_50',
  stamp: [309, 526, 3738963432, 1974206591],
  lamps: [
    [[-2292, 663, 557, 0.165, 0.386], 44],
    [[-2224, 670, 680, 0.324, 0.654], 50],
    [[-2129, 681, 780, 0.701, 1.397], 18],
  ],
  brow: [
    [-2318, 680, 510],
    [-2302, 702, 535],
    [-2280, 718, 566],
    [-2249, 726, 611],
    [-2215, 735, 655],
    [-2172, 741, 700],
    [-2128, 746, 735],
    [-2097, 740, 763],
    [-2077, 722, 790],
    [-2064, 702, 811],
  ],
};

function stockCover(body: T.Group, profile: Profile) {
  const cover = body.getObjectByName(profile.name);
  if (!(cover instanceof T.Mesh)) return;
  for (let node: T.Object3D | null = cover; node && node !== body; node = node.parent) {
    if (
      !node.visible ||
      node.position.lengthSq() ||
      Math.abs(node.quaternion.w) !== 1 ||
      node.scale.x !== 1 ||
      node.scale.y !== 1 ||
      node.scale.z !== 1
    )
      return;
  }
  const [count, faces, topology, shape] = profile.stamp;
  const g: T.BufferGeometry = cover.geometry;
  const p = g.attributes.position;
  if (!g.index || g.index.count !== faces * 3 || p?.count !== count) return;
  let hash = 0x811c9dc5;
  for (const i of g.index.array) hash = Math.imul(hash ^ i, 16777619);
  if (hash >>> 0 !== topology) return;
  hash = 0x811c9dc5;
  for (let i = 0; i < p.count; i++)
    for (let j = 0; j < 3; j++)
      hash = Math.imul(hash ^ Math.round(p.getComponent(i, j) * 10000), 16777619);
  if (hash >>> 0 === shape) return cover;
}

// Fold the actual boundary into a closed-back housing. Exclude the two
// F10 fog lenses that happen to share the headlight glass node.
function housing(g: T.BufferGeometry) {
  const p = g.attributes.position;
  const index = g.index!;
  const edges = new Map<number, [number, number]>();
  const pos: number[] = [],
    triangles: number[] = [];
  const nodes = new Map<number, number>();
  function vertex(i: number) {
    const known = nodes.get(i);
    if (known !== undefined) return known;
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k = pos.length / 3;
    pos.push(x + 0.002, y, z, x + 0.052, y, z);
    nodes.set(i, k);
    return k;
  }
  for (let i = 0; i < index.count; i += 3) {
    if (p.getY(index.getX(i)) < 0.55) continue;
    const face = [0, 1, 2].map((j) => vertex(index.getX(i + j)));
    triangles.push(face[0] + 1, face[1] + 1, face[2] + 1);
    for (let j = 0; j < 3; j++) {
      const a = face[j],
        b = face[(j + 1) % 3];
      const k = Math.min(a, b) * 2 * p.count + Math.max(a, b);
      if (!edges.delete(k)) edges.set(k, [a, b]);
    }
  }
  for (const [a, b] of edges.values()) triangles.push(a, b, b + 1, a, b + 1, a + 1);
  const result = new T.BufferGeometry();
  result.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  result.setIndex(triangles);
  result.computeVertexNormals();
  return result;
}

function metal(color: string, metalness: number, roughness: number) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });
}

export function dressBMWSedanLights(body: T.Group, c: Car) {
  const profile = c.model === 'cmu000680' ? seven : c.model === 'cmu000759' ? five : undefined;
  if (!profile || c.headlightStyle !== 'Stock' || body.getObjectByName('BMW headlights')) return;
  const cover = stockCover(body, profile);
  if (!cover) return;
  const { glass, tint } = sedanLens(cover, c);
  cover.material = glass;
  cover.userData.tab = 'Lights';
  const root = new T.Group();
  root.name = 'BMW headlights';
  body.add(root);
  const shell = metal('#141922', 0.42, 0.33);
  const silver = metal('#d8e2f0', 0.88, 0.18);
  silver.vertexColors = true;
  const trim = metal('#96a1af', 0.83, 0.24);
  if (profile === five) {
    // Keep the original metal strips, cups and fog sockets behind the lens.
    for (const name of ['headlight_19', 'headlight_23', 'headlight_38']) {
      const m = body.getObjectByName(name);
      if (m instanceof T.Mesh) {
        m.material = trim;
        m.userData.tab = 'Lights';
      }
    }
  }
  function put(name: string, geometry: T.BufferGeometry, material: T.Material) {
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.userData.tab = 'Lights';
    root.add(mesh);
  }
  function lamp(color: T.ColorRepresentation, on: number, off: number) {
    return new T.MeshPhysicalMaterial({
      color,
      emissive: color,
      emissiveIntensity: c.lamps ? on : off,
      roughness: 0.14,
      metalness: 0.34,
      clearcoat: 1,
      side: T.DoubleSide,
    });
  }
  const bulb = lamp(tint, 3.15, 0.04);
  const ring = lamp(tint, 1.95, 0.23);
  const amber = lamp('#f38420', 0.6, 0.095);
  put('Lamp housing', housing(cover.geometry), shell);
  for (const sign of [-1, 1]) {
    const path = new T.CatmullRomCurve3(
      profile.brow.map(
        ([x, y, z]) =>
          new T.Vector3((x + (z >= 650 ? 14 : 10)) / 1000, y / 1000, (sign * z) / 1000),
      ),
    );
    put(
      'Upper light guide',
      new T.TubeGeometry(path, 40, 0.003, 8, false),
      profile === five ? ring : trim,
    );
    for (const [i, [mount, r]] of profile.lamps.entries()) {
      function lathe(name: string, material: T.Material, rows: Section) {
        put(name, turnedReflector(mount, sign, rows), material);
      }
      lathe('Projector shroud', shell, [
        [r, 29, 1],
        [r, 1, 1],
        [r - 2, 0, 1],
        [r - 4, 1, 1],
        [r - 5, 22, 1],
        [0, 24, 1],
      ]);
      lathe('Fluted reflector', silver, [
        [r - 1, 1, 0.62],
        [r - 3, -1, 1],
        [r - 6, 0, 0.94],
        [r - 8, 4, 0.43],
        [r * 0.58, 11, 1],
        [r * 0.39, 14, 0.59],
        [0, 20, 0.95],
      ]);
      if (i === 2) {
        lathe('Amber indicator', amber, [
          [0, -1, 1],
          [7, 0, 1],
          [r - 7, 2, 1],
          [r - 6, 9, 1],
        ]);
        continue;
      }
      const aperture = i === 0 ? 18 : 23;
      lathe('Projector bezel', shell, [
        [aperture + 8, 14, 1],
        [aperture + 7, 4, 1],
        [aperture + 5, 2, 1],
        [aperture, 2, 1],
        [aperture, 13, 1],
      ]);
      lathe('Polished collar', silver, [
        [aperture + 6, 3, 0.7],
        [aperture + 5, 1, 1],
        [aperture + 2, 1, 1],
        [aperture, 3, 0.45],
      ]);
      lathe('Projector lens', bulb, [
        [0, -3, 1],
        [aperture * 0.4, -2, 1],
        [aperture * 0.76, 0, 1],
        [aperture, 4, 1],
        [aperture, 9, 1],
      ]);
      lathe('Corona ring', ring, [
        [r - 4, 1, 1],
        [r - 5, -1, 1],
        [r - 8, -1.5, 1],
        [r - 10, 0, 1],
        [r - 10, 4, 1],
      ]);
    }
  }
}
