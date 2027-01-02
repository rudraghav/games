import * as T from 'three';
import profiles from './linerProfiles.json';
import type { Car } from './model';

export const linings = ['Original', 'Felt', 'Satin alloy', 'Body colour'] as const;
type Profile = [
  start: number,
  lx: number,
  ly: number,
  lz: number,
  rx: number,
  ry: number,
  rz: number,
  left: number[],
  right: number[],
  reachL: number,
  reachR: number,
];
type Axle = 'f' | 'r';
// Derived from the shipped vehicle meshes by benchmark/liner-study.mjs.
const liners = profiles as unknown as Record<string, Partial<Record<Axle, Profile>>>;
export function hasLiners(id: string) {
  return Object.hasOwn(liners, id);
}

function housing(hub: T.Vector3, first: number, contour: number[], reachMm: number) {
  const xyz: number[] = [],
    shade: number[] = [],
    triangles: number[] = [];
  const r = hub.y,
    side = Math.sign(hub.z),
    half = Math.abs(hub.z);
  // The stock tread sweeps a sphere around the pivot. Keep the barrel
  // outside it and recess the back shield far enough that even its flat
  // triangles clear that sphere between the rim and the centre.
  const reach = Math.max(r, reachMm / 1000) + 0.005;
  const centreDepth = half - 1.28 * reach;
  const back = half - 0.65 * reach;
  const vertex = (x: number, y: number, z: number, ao: number) => {
    xyz.push(hub.x + x, hub.y + y, z * side);
    shade.push(ao, ao, ao);
  };
  const width = 8;
  for (let j = 0; j < contour.length; j += 2) {
    const overhang = j === 0 ? -0.019 : j === contour.length - 2 ? 0.019 : 0;
    const a = Math.PI * ((first + j / 2) / 64 - 1 / 8) + overhang;
    const u = Math.cos(a),
      v = Math.sin(a);
    const lip = contour[j] / 1000;
    const radius = Math.max(lip, reach);
    const edge = contour[j + 1] / 1000 - Math.min(0.04, 0.55 * (radius - lip));
    const strip = (distance: number, z: number, ao: number) =>
      vertex(u * distance, v * distance, z, ao);
    // Seat the outer return just inside the painted flange. Wrap the
    // moulding up into the arch, then round over to a recessed back wall.
    // High-sided bodies can have a brightly painted bulkhead between
    // the tyre and the opposite side of the well. Bring the upper shield
    // forward of that wall down to the top of the tread's swept sphere.
    const shield = Math.max(back + 0.018, Math.min(edge - 0.094, half - 0.29 * reach));
    const depth = Math.min(edge - 0.066, shield + 0.034);
    strip(radius + 0.009, edge - 0.012, 0.39);
    strip(radius + 0.003, edge - 0.019, 0.7);
    strip(radius + 0.005, edge - 0.044, 0.58);
    strip(radius + 0.042, depth, 0.24);
    strip(radius + 0.026, shield + 0.009, 0.14);
    strip(reach + 0.005, shield, 0.19);
    // Curve behind the shoulder before dropping to the rear shield.
    // The nearest point of this bend is still outside the swept radius.
    strip(0.946 * reach, Math.min(shield - 0.012, half - 0.36 * reach), 0.15);
    strip(0.946 * reach, back, 0.12);
    if (!j) continue;
    for (let k = 0; k < width - 1; k++) {
      const a = (j / 2 - 1) * width + k,
        b = a + width;
      triangles.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const count = contour.length / 2;
  const centre = count * width;
  // Finish the back shield behind the hub. A straight chord between the
  // two ends leaves the openings of high square arches partly exposed.
  vertex(0, 0, centreDepth, 0.07);
  for (let i = 1; i < count; i++) triangles.push(centre, i * width - 1, (i + 1) * width - 1);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(shade, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}

export function installLiners(body: T.Group, car: Pick<Car, 'model' | 'arches' | 'paint'>) {
  if (car.arches.lining === 'Original' || !hasLiners(car.model)) return 0;
  let installed = 0;
  const alloy = car.arches.lining === 'Satin alloy',
    painted = car.arches.lining === 'Body colour';
  for (const key of ['f', 'r'] as const) {
    const row = liners[car.model][key];
    if (!row) continue;
    const fitted = body.children.filter((n) => n.userData.linedAxle === key);
    if (fitted.length) {
      // On a reshaped body, retain the rolled lip's own insert. Its base
      // material also belongs to the painted lip, so never mutate it.
      if (alloy || painted)
        for (const part of fitted) {
          if (part.name !== 'inner_liner' || !(part instanceof T.Mesh)) continue;
          part.material = new T.MeshStandardMaterial({
            color: painted ? car.paint : '#969da4',
            metalness: alloy ? 0.75 : 0.32,
            roughness: alloy ? 0.44 : 0.39,
            side: T.DoubleSide,
            envMapIntensity: alloy ? 0.55 : 0.34,
          });
          part.userData.tab = 'Body';
        }
      continue;
    }
    const [first, lx, ly, lz, rx, ry, rz, left, right, lReach, rReach] = row;
    const hubs = ['l', 'r'].map((s) => body.getObjectByName('wheel_' + key + s));
    const pivots = [
      [lx, ly, lz],
      [rx, ry, rz],
    ];
    if (
      !hubs.every(
        (hub, i) =>
          hub && hub.position.toArray().every((v, k) => Math.abs(v * 1000 - pivots[i][k]) < 1),
      )
    )
      continue;
    const material = new T.MeshStandardMaterial({
      color: painted ? car.paint : alloy ? '#969da4' : '#343436',
      vertexColors: true,
      metalness: alloy ? 0.75 : painted ? 0.32 : 0.02,
      roughness: alloy ? 0.44 : painted ? 0.39 : 0.95,
      side: T.DoubleSide,
      envMapIntensity: alloy ? 0.55 : 0.34,
    });
    for (const [i, hub] of hubs.entries()) {
      const mesh = new T.Mesh(
        housing(hub!.position, first, i ? right : left, i ? rReach : lReach),
        material,
      );
      mesh.name = 'arch_liner_' + hub!.name.slice(-2);
      mesh.userData = { tab: 'Body', linedAxle: key };
      mesh.receiveShadow = true;
      body.add(mesh);
      installed++;
    }
  }
  return installed;
}

// Read the rest-pose lip even when the player switches the inner liner off.
// The wheel may already be steered, lowered or moved outboard at this stage.
export function flareSeat(id: string, x: number, side: number) {
  const row = hasLiners(id) ? liners[id][x < 0 ? 'f' : 'r'] : undefined;
  if (!row) return;
  const [first, lx, ly, , rx, ry, , left, right] = row;
  const cx = (side > 0 ? lx : rx) * 0.001,
    cy = (side > 0 ? ly : ry) * 0.001;
  if (Math.abs(cx - x) > 0.001) return;
  const profile = side > 0 ? left : right;
  const count = profile.length / 2;
  return Array.from({ length: count }, (_, i) => {
    const a = Math.PI * ((first + i) / 64 - 0.125);
    // Suppress pixel steps in the reflection without rounding a corner
    // by more than one raster cell. Average in the side plane and project
    // onto this ray, so straight horizontal sections stay straight.
    const raw = profile[2 * i];
    const radius =
      i && i < count - 1
        ? 0.001 *
          (raw +
            T.MathUtils.clamp(
              ((profile[2 * i - 2] + profile[2 * i + 2]) * Math.cos(Math.PI / 64) - 2 * raw) * 0.32,
              -5,
              5,
            ))
        : raw * 0.001;
    return { cx, cy, u: Math.cos(a), v: Math.sin(a), radius, z: profile[2 * i + 1] * 0.001 };
  });
}
