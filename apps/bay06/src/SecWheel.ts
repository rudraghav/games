import * as T from 'three';
import { buildBrakeKit } from './BrakeKit';
import type { Car } from './model';
import { lipMaterial, spokeMaterial } from './WheelStyles';

// The SEC export has four identical blank 24-sided discs. Scale a 7J x 15
// wheel and 215/65 tyre together to the model's measured rolling radius.
const radius = 369.17245;
const seat = (15 * 25.4) / 2;
const scale = radius / (seat + 215 * 0.65);
export const secSection: [number, number, number, number, number, number, number] = [
  radius,
  107.5 * scale,
  0,
  seat * scale,
  199 * scale,
  107 * scale,
  3,
];

export function secAssembly(hub: T.Object3D) {
  const matches = (prefix: string, count: number, indices: number) =>
    hub.children.some(
      (part) =>
        part instanceof T.Mesh &&
        part.name.startsWith(prefix) &&
        part.geometry.attributes.position.count === count &&
        part.geometry.index?.count === indices,
    );
  return matches('rim_', 249, 1116) && matches('tire_', 192, 1008);
}

// Model one pierced sector per instance. Sweep each opening out to a shared
// circular boundary so the vents look through to the brakes. The five
// round bolt wells have separate, deeper walls on the 112 mm bolt circle.
function piercedSector(count: 5 | 15) {
  const vent = count === 15;
  const [inner, outer, centre, width, height] = vent
    ? [95, 174, 143, 20, 14]
    : [37, 83, 56, 12, 12];
  const arc = (Math.PI * 2) / count;
  const step = vent ? 10 : 16;
  const power = vent ? 4 : 2;
  const points: number[] = [],
    colours: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  const normal = new T.Vector3(),
    wall = new T.Vector3();
  // Distance out from the wall, depth below the face, inward normal, shade.
  const bevel = [
    [0, vent ? 23 : 17, 1, 0.085],
    [0, 6, 1, 0.26],
    [0.6, 3, 0.79, 0.49],
    [2.1, 0.9, 0.48, 0.83],
    [4, 0, 0, 1],
  ];
  const rows = bevel.length + 5;
  const depth = (r: number) =>
    vent
      ? 101 - 19 * T.MathUtils.smoothstep(r, inner, outer)
      : 87 + 4 * T.MathUtils.smoothstep(r, 65, outer);
  for (let i = 0; i < 4 * step; i++) {
    const t = i / step;
    const r = T.MathUtils.lerp(outer, inner, Math.min(1, Math.max(0, Math.min(t - 1, 4 - t))));
    const a = arc * (T.MathUtils.clamp(Math.min(t, 3 - t), 0, 1) - 0.5);
    const x = r * Math.cos(a) - centre,
      y = r * Math.sin(a);
    const boundary = 1 / ((x / width) ** power + (y / height) ** power) ** (1 / power);
    const rim = boundary + 4 / Math.hypot(x, y);
    wall
      .set(-((x / width) ** (power - 1)) / width, -((y / height) ** (power - 1)) / height, 0)
      .normalize();
    for (let j = 0; j < rows; j++) {
      const [extra, drop, blend, shade] = bevel[j] ?? [0, 0, 0, 1];
      const s =
        j < bevel.length
          ? boundary + extra / Math.hypot(x, y)
          : T.MathUtils.lerp(rim, 1, (j - bevel.length + 1) / 5);
      const u = centre + x * s,
        v = y * s,
        radial = Math.hypot(u, v);
      points.push(u / 1000, v / 1000, (depth(radial) - drop) / 1000);
      const slope = (depth(radial + 0.1) - depth(radial - 0.1)) / 0.2;
      normal
        .set((-slope * u) / radial, (-slope * v) / radial, 1)
        .normalize()
        .lerp(wall, blend)
        .normalize();
      normals.push(normal.x, normal.y, normal.z);
      colours.push(shade, shade, shade);
      if (j === 0) continue;
      const here = i * rows + j,
        next = ((i + 1) % (4 * step)) * rows + j;
      indices.push(here - 1, here, next, next, next - 1, here - 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  return geometry;
}

export function fitSecWheel(hub: T.Object3D, c: Car, sign: number) {
  if (hub.getObjectByName('SEC alloy')) return;
  for (const part of hub.children) if (part.name.startsWith('rim_')) part.visible = false;
  const mount = new T.Group();
  mount.name = 'SEC alloy';
  mount.userData.tab = 'Wheels';
  mount.scale.setScalar(scale);
  if (sign < 0) mount.rotation.y = Math.PI;
  hub.add(mount);

  const face = spokeMaterial(c),
    lip = lipMaterial(c);
  const shadow = new T.MeshStandardMaterial({ color: '#1a1e23', metalness: 0.24, roughness: 0.55 });
  const bolts = new T.MeshStandardMaterial({ color: c.lug, metalness: 0.81, roughness: 0.23 });
  const machined = face.clone();
  machined.vertexColors = true;
  function add(name: string, geometry: T.BufferGeometry, mat: T.MeshStandardMaterial, count = 1) {
    mat.side = T.DoubleSide;
    const part =
      count === 1 ? new T.Mesh(geometry, mat) : new T.InstancedMesh(geometry, mat, count);
    if (part instanceof T.InstancedMesh)
      for (let i = 0; i < count; i++)
        part.setMatrixAt(i, new T.Matrix4().makeRotationZ((Math.PI * 2 * i) / count));
    part.name = name;
    part.userData.tab = 'Wheels';
    mount.add(part);
  }
  function turn(name: string, mat: T.MeshStandardMaterial, profile: [number, number][]) {
    const rim = new T.LatheGeometry(
      profile.map(([r, z]) => new T.Vector2(r / 1000, z / 1000)),
      120,
    );
    add(name, rim.rotateX(Math.PI / 2), mat);
  }
  turn('Factory rim seat', shadow, [
    [191, -99],
    [185, -102],
    [179, -99],
    [175, -91],
    [174, 63],
    [171, 79],
    [174, 82],
  ]);
  turn('Factory rim lip', lip, [
    [173, 81],
    [175, 82],
    [177, 84],
    [178, 93],
    [180, 96],
    [185, 98],
    [190, 100],
    [191, 104],
    [193, 106],
    [196, 107],
    [199, 106],
    [199, 103],
    [192, 94],
    [185, 89],
  ]);
  add('SEC vents', piercedSector(15), machined, 15);
  turn('Hub shoulder', face, [
    [82, 90.9],
    [84, 91],
    [86, 92],
    [88, 96],
    [90, 99],
    [93, 100.8],
    [95, 101],
    [96, 100.9],
  ]);
  add('SEC bolt wells', piercedSector(5), machined, 5);
  add(
    'Bolt seats',
    new T.CylinderGeometry(0.0123, 0.0123, 0.003, 24)
      .rotateX(Math.PI / 2)
      .translate(0.056, 0, 0.071),
    shadow,
    5,
  );
  add(
    'Wheel bolts',
    new T.CylinderGeometry(0.009, 0.0098, 0.01, 6).rotateX(Math.PI / 2).translate(0.056, 0, 0.077),
    bolts,
    5,
  );
  turn('Hub seal', shadow, [
    [33, 86],
    [37, 86],
    [38, 88],
    [38, 84],
    [33, 83],
  ]);
  turn('Centre cap', face, [
    [0, 95],
    [18, 94.5],
    [29, 93],
    [33, 92],
    [35, 90],
    [35, 85],
  ]);
  turn('Cap ring', lip, [
    [29, 93],
    [30, 94],
    [32, 94],
    [34, 92],
    [34, 90],
  ]);
  const kit = buildBrakeKit(
    mount,
    0.184,
    sign,
    hub.name.startsWith('wheel_r'),
    c.caliper,
    c.brakeRotor,
  );
  kit.position.z = 0.068;
}
