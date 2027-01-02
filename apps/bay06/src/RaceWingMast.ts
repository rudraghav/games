import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { obstructed, shellParts } from './WingBacking';
import type { Hardware } from './hardware';

// The top of the gearbox pylon is an open tube in the engine mesh. A
// downward ray at its centre hits the transmission far below the rim.
const masts = {
  mclm23: { signature: 1119702114, count: 54, crest: 0.723 },
  lot72: { signature: 955608159, count: 36, crest: 0.771 },
};
type MastModel = keyof typeof masts | 'honra300f1';
export function hasRaceMast(id?: string): id is MastModel {
  return id === 'mclm23' || id === 'lot72' || id === 'honra300f1';
}

const thickness = 0.034;
type Ledge = { z: number; y: number; slope: number };

// RA300. Four exposed exhaust pipes occupy the normal rear-wing seat.
// Each pair leaves a 38 mm slot above the gearbox. The two ledges are
// 59 mm apart in height and slope at different angles.
function gearboxMast(parent: T.Group, feet: number) {
  const x = 1.762,
    y = 0.926;
  const parts = shellParts(parent, 'trim_11');
  const casing = parts.find((part) => part.backing);
  if (!casing?.index) return;
  const p = casing.position,
    indices = casing.index.array;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    hit = new T.Vector3();
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0));
  const ledges: Ledge[] = [];
  const ducts = parts.filter((part) => !part.backing);
  for (const side of [-1, 1]) {
    const z = side * 0.082;
    const heights = new Float64Array(45);
    for (let i = 0; i < indices.length; i += 3) {
      a.fromBufferAttribute(p, indices[i]);
      b.fromBufferAttribute(p, indices[i + 1]);
      c.fromBufferAttribute(p, indices[i + 2]);
      if (Math.max(a.x, b.x, c.x) < x - 0.056 || Math.min(a.x, b.x, c.x) > x + 0.056) continue;
      for (let j = -4; j <= 4; j++)
        for (let k = -2; k <= 2; k++) {
          const t = (j + 4) * 5 + k + 2;
          ray.origin.set(x + j * 0.014, 1, z + k * 0.004);
          if (ray.intersectTriangle(a, b, c, false, hit)) heights[t] = Math.max(heights[t], hit.y);
        }
    }
    const centre = heights[22],
      slope = (heights[24] - heights[20]) / 0.016;
    if (
      Math.abs(centre - (side < 0 ? 0.372 : 0.431)) > 0.003 ||
      Math.abs(slope - (side < 0 ? 0.575 : -0.268)) > 0.04 ||
      heights.some((h, i) => Math.abs(h - centre - ((i % 5) - 2) * 0.004 * slope) > 0.001)
    )
      return;
    // Test the swept volume of the two stays and diagonal. Keep 2 mm
    // clear of the collectors beyond the full width of the machined foot.
    if (
      obstructed(ducts, [
        new T.Box3(
          new T.Vector3(x - 0.058, centre - 0.009, z - 0.01),
          new T.Vector3(x + 0.058, y, z + 0.01),
        ),
      ])
    )
      return;
    ledges.push({ z, y: centre, slope });
  }
  if (
    obstructed(parts, [
      new T.Box3(new T.Vector3(x - 0.245, y - 0.085, -1.05), new T.Vector3(x + 0.3, y + 1.2, 1.05)),
    ])
  )
    return;
  const pad = { y, dx: 0, dz: 0 };
  return { x, y, feet, left: pad, right: pad, adjusted: true, rim: undefined, ledges };
}

export function mastContact(parent: T.Group, id: MastModel, feet: number) {
  if (!(feet >= 0.078 && feet <= 0.17) || parent.getObjectByName('body_wing')) return;
  if (id === 'honra300f1') return gearboxMast(parent, feet);
  const parts = shellParts(parent, 'trim_engine');
  const tube = parts.find((part) => part.backing);
  if (!tube?.index) return;
  const spec = masts[id],
    p = tube.position,
    indices = tube.index.array;
  const crown = new Uint8Array(p.count);
  const points = new Map<string, T.Vector3>();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    if (x < 1.51 || y < 0.66 || Math.abs(z) > 0.08) continue;
    crown[i] = 1;
    points.set([x, y, z].map((t) => Math.round(t * 1e5)).join(','), new T.Vector3(x, y, z));
  }
  const rim = [...points.values()];
  if (rim.length !== spec.count) return;
  // Sign every triangle supporting the crown. An intake may have cut
  // other faces further forward in the very same engine mesh.
  let hash = 0x811c9dc5;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    if (!crown[a] && !crown[b] && !crown[c]) continue;
    for (const index of [a, b, c]) hash = Math.imul(hash ^ index, 16777619);
  }
  if (hash >>> 0 !== spec.signature) return;
  const { min, max } = new T.Box3().setFromPoints(rim);
  const x = (min.x + max.x) / 2,
    y = max.y + 0.01 + thickness;
  if (Math.abs(max.y - spec.crest) > 0.002 || Math.abs(x - 1.729) > 0.004) return;
  // Require the complete crown, including the sloping leading edge of
  // the Lotus post. No raised corner or gap may be hidden under the cap.
  const slope = id === 'lot72' ? 0.33 : 0;
  if (rim.some((v) => Math.abs(max.y - v.y - (max.x - v.x) * slope) > 0.003)) return;
  const angle = (v: T.Vector3) => Math.atan2(v.z, v.x - x);
  rim.sort((a, b) => angle(a) - angle(b));
  if (
    obstructed(parts, [
      new T.Box3(
        new T.Vector3(x - 0.245, max.y + 0.005, -1.05),
        new T.Vector3(x + 0.3, y + 1.2, 1.05),
      ),
    ])
  )
    return;
  const pad = { y, dx: 0, dz: 0 };
  return { x, y, feet, left: pad, right: pad, adjusted: true, rim, ledges: undefined };
}

function collarGeometry(base: T.Group, rim: T.Vector3[], top: number) {
  const positions: number[] = [],
    faces: number[] = [];
  for (const [i, p] of rim.entries()) {
    // Overlap each rim sample by 8 mm. The upper flange runs 2 mm
    // into the horizontal crosspiece under both feet.
    const x = (p.x - base.position.x) * 1.035,
      z = p.z * 1.08;
    positions.push(x, p.y - base.position.y - 0.008, z, x, top - thickness + 0.002, z);
    const a = 2 * i,
      b = 2 * ((i + 1) % rim.length);
    faces.push(a, a + 1, b, b, a + 1, b + 1);
    if (i > 0 && b > 0) faces.push(0, a, b, 1, b + 1, a + 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export function mountMast(
  base: T.Group,
  seat: NonNullable<ReturnType<typeof mastContact>>,
  hw: Hardware,
  graphite: T.Material,
  steel: T.Material,
) {
  const { feet } = seat;
  const top = seat.y - base.position.y;
  const mount = (mesh: T.Mesh, name: string) => {
    mesh.name = name;
    mesh.userData.tab = 'Body';
    mesh.castShadow = mesh.receiveShadow = true;
    base.add(mesh);
  };
  if (seat.ledges) {
    for (const { z, y, slope } of seat.ledges) {
      const cap = y - base.position.y + 0.024;
      const geometry = new T.BoxGeometry(0.112, 1, 0.016);
      const p = geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const lower = y - base.position.y - 0.003 + slope * p.getZ(i);
        p.setY(i, p.getY(i) < 0 ? lower : cap);
      }
      geometry.computeVertexNormals();
      const foot = new T.Mesh(geometry, graphite);
      foot.position.z = z;
      mount(foot, 'Gearbox foot');
      for (const [a, b] of [
        [-0.041, -0.057],
        [0.041, 0.057],
        [0.041, -0.057],
      ]) {
        const rise = top - thickness - cap;
        hw.rod(steel, [(a + b) / 2, cap + rise / 2, z], 0.0065, Math.hypot(rise, b - a) + 0.008, [
          0,
          0,
          -Math.atan2(b - a, rise),
        ]);
      }
    }
  } else {
    mount(new T.Mesh(collarGeometry(base, seat.rim, top), graphite), 'Pylon collar');
  }
  const bridge = new T.Mesh(
    new RoundedBoxGeometry(0.17, thickness, 2 * (feet + 0.056), 2, 0.005),
    graphite,
  );
  bridge.position.y = top - thickness / 2;
  mount(bridge, 'Pylon bridge');
  for (const side of [-1, 1]) hw.rod(steel, [side * 0.058, top, 0], 0.009, 0.009);
}
