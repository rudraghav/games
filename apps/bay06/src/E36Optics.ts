import * as T from 'three';
import type { Car } from './model';
import { stockCoordinates } from './Replace';

// Measured in the closed E36 shell. The front of the glass sweeps back
// 79 mm across each aperture, and a further 22 mm up the lens.
const paneX = (y: number, z: number) => -2.016 + 0.245 * (Math.abs(z) - 0.493) + 0.19 * (y - 0.569);
const centres = [0.4158, 0.5414];
type Points = T.BufferAttribute | T.InterleavedBufferAttribute;

function split(p: Points, index: T.BufferAttribute | null) {
  const glass: number[] = [],
    indicator: number[] = [];
  const complete = new Set<number>();
  const count = index?.count ?? p.count;
  // There is a 3 mm clear seam between the two disconnected islands.
  // Do not cut across a triangle if the source geometry changes.
  for (let i = 0; i < count; i += 3) {
    const face = [i, i + 1, i + 2].map((k) => index?.getX(k) ?? k);
    let out = 0;
    for (const j of face) {
      const y = p.getY(j),
        z = p.getZ(j),
        x = p.getX(j);
      if (Math.abs(z) > 0.6485 + 0.061 * (y - 0.511)) out++;
      else if (Math.abs(x - paneX(y, z)) > 0.009 || y < 0.509 || y > 0.629) return;
    }
    if (out !== 0 && out !== 3) return;
    (out ? indicator : glass).push(...face);
    complete.add(Math.sign(p.getZ(face[0])) * (out ? 2 : 1));
  }
  if (complete.size !== 4) return;
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(1, 0, 0));
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    hit = a.clone();
  // Require the actual cover across both lamp rims before hiding anything.
  for (const side of [-1, 1])
    for (const centre of centres)
      for (let j = 0; j < 24; j++) {
        const angle = (j * Math.PI) / 12;
        const y = 0.569 + 0.05 * Math.sin(angle),
          z = side * (centre + 0.05 * Math.cos(angle));
        ray.origin.set(-2.2, y, z);
        let found = false;
        for (let i = 0; i < glass.length; i += 3) {
          a.fromBufferAttribute(p, glass[i]);
          b.fromBufferAttribute(p, glass[i + 1]);
          c.fromBufferAttribute(p, glass[i + 2]);
          if (ray.intersectTriangle(a, b, c, false, hit) && Math.abs(hit.x - paneX(y, z)) < 0.002) {
            found = true;
            break;
          }
        }
        if (!found) return;
      }
  return { glass, indicator };
}

// A revolved reflector, crimped trim and bulb share the same inclined
// face. All depths run from the front glass into the original recess.
function optic(z: number, profile: number[][]) {
  const pos: number[] = [],
    color: number[] = [],
    idx: number[] = [];
  const n = 48;
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n;
    for (const [radius, depth, level] of profile) {
      const y = 0.569 + radius * Math.sin(angle),
        u = z + radius * Math.cos(angle);
      pos.push(paneX(y, u) + depth, y, u);
      const gain = level * (i % 2 ? 0.83 : 1);
      color.push(gain, gain, gain);
    }
    for (let j = 0; j < profile.length - 1; j++) {
      const k = i * profile.length + j,
        l = ((i + 1) % n) * profile.length + j;
      // The projector cap closes at a point, not another ring.
      if (profile[j][0] > 0) idx.push(k, l, k + 1);
      idx.push(k + 1, profile[j][0] === 0 ? 0 : l, l + 1);
    }
  }
  return shape(pos, color, idx);
}
function shape(pos: number[], color: number[], idx: number[]) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Pressed vertical prisms of the circular inner diffuser.
function reeds(z: number) {
  const pos: number[] = [],
    color: number[] = [],
    idx: number[] = [];
  for (let i = 0; i <= 36; i++) {
    const offset = 0.044 * (i / 18 - 1);
    const h = Math.sqrt(Math.max(0, 0.044 ** 2 - offset ** 2));
    for (const y of [0.569 - h, 0.569 + h]) {
      const u = z + offset,
        level = i % 2 ? 0.65 : 1;
      pos.push(paneX(y, u) + 0.004 + 0.0008 * (i % 2), y, u);
      color.push(level, level, level);
    }
    const k = 2 * i;
    if (i > 1) idx.push(k - 2, k - 1, k);
    if (i && i < 36) idx.push(k, k - 1, k + 1);
  }
  return shape(pos, color, idx);
}

export function dressE36(body: T.Group, c: Car) {
  if (
    c.model !== 'bmwm3e36' ||
    c.headlightStyle !== 'Stock' ||
    body.getObjectByName('E36 headlights')
  )
    return;
  const lens = body.getObjectByName('headlight_0'),
    bulbs = body.getObjectByName('headlight_1');
  if (!(lens instanceof T.Mesh) || !(bulbs instanceof T.Mesh) || !lens.visible || !bulbs.visible)
    return;
  body.updateWorldMatrix(true, true);
  const p = stockCoordinates(lens, body.matrixWorld.clone().invert());
  const islands = split(p, lens.geometry.index);
  if (!islands) return;
  const group = new T.Group();
  group.name = 'E36 headlights';
  const add = (name: string, g: T.BufferGeometry, m: T.Material) => {
    const mesh = new T.Mesh(g, m);
    mesh.name = name;
    mesh.userData.tab = 'Lights';
    group.add(mesh);
    return mesh;
  };
  // Reuse the authored UVs and indicator map. buildOptics supplies the
  // selected tint on the stock lamp before this pass.
  const tint = c.lensTint !== 'Clear';
  const light = tint ? lens.material.color.clone() : new T.Color(c.light);
  const corner = lens.geometry.clone();
  corner.userData = {};
  corner.setIndex(islands.indicator);
  const marker = add(
    'E36 indicator pair',
    corner,
    tint || c.lamps
      ? new T.MeshStandardMaterial({
          color: '#ff9227',
          emissive: '#ff720a',
          emissiveIntensity: c.lamps ? 0.75 : 0.08,
          side: T.DoubleSide,
        })
      : lens.material,
  );
  marker.matrix.copy(body.matrixWorld).invert().multiply(lens.matrixWorld);
  marker.matrixAutoUpdate = false;
  lens.visible = bulbs.visible = false;
  const cover = new T.BufferGeometry();
  cover.setAttribute('position', p.clone());
  cover.setIndex(islands.glass);
  cover.computeVertexNormals();
  const backing = cover.clone().translate(0.02, 0, 0);
  add(
    'E36 buckets',
    backing,
    new T.MeshStandardMaterial({ color: '#171b21', roughness: 0.41, side: T.DoubleSide }),
  );
  const glass = add(
    'E36 cover',
    cover,
    new T.MeshPhysicalMaterial({
      color: tint ? light : '#b6d3e9',
      transparent: true,
      opacity: tint ? 0.32 : 0.115,
      roughness: 0.085,
      clearcoat: 1,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
  );
  glass.renderOrder = 2;
  const chrome = new T.MeshStandardMaterial({
    color: tint ? light : '#c2cdd6',
    vertexColors: true,
    metalness: 0.68,
    roughness: 0.24,
    emissive: light,
    emissiveIntensity: c.lamps ? 0.57 : 0,
    side: T.DoubleSide,
  });
  const trim = new T.MeshStandardMaterial({
    color: '#88939f',
    vertexColors: true,
    metalness: 0.68,
    roughness: 0.26,
    side: T.DoubleSide,
  });
  const core = new T.MeshPhysicalMaterial({
    color: tint ? light : '#52677d',
    vertexColors: true,
    metalness: 0.41,
    roughness: 0.12,
    emissive: light,
    emissiveIntensity: c.lamps ? 3.2 : 0,
    side: T.DoubleSide,
  });
  const diffuser = new T.MeshStandardMaterial({
    color: tint ? light : '#cfdeed',
    vertexColors: true,
    metalness: 0.24,
    roughness: 0.2,
    transparent: true,
    opacity: 0.26,
    flatShading: true,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
  });
  for (const side of [-1, 1])
    for (const centre of centres) {
      const z = side * centre;
      const r = centre === centres[0] ? 0.011 : 0.022;
      add(
        'E36 bezel',
        optic(z, [
          [0.043, 0.009, 0.11],
          [0.045, 0.003, 1.1],
          [0.047, 0.003, 0.6],
          [0.05, 0.006, 0.08],
          [0.05, 0.021, 0.05],
        ]),
        trim,
      );
      add(
        'E36 reflector',
        optic(z, [
          [r, 0.016, 0.38],
          [r + 0.004, 0.017, 0.89],
          [0.036, 0.014, 1.35],
          [0.0435, 0.008, 0.52],
        ]),
        chrome,
      );
      add(
        'E36 projector',
        optic(z, [
          [0, 0.006, 1.85],
          [r * 0.72, 0.009, 0.75],
          [r, 0.014, 0.15],
          [r, 0.017, 0.25],
        ]),
        core,
      );
      add('E36 fluted glass', reeds(z), diffuser).renderOrder = 1;
    }
  body.add(group);
}
