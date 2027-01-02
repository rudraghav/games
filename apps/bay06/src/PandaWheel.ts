import * as T from 'three';
import { buildBrakeKit } from './BrakeKit';
import type { Car } from './model';
import { spokeMaterial, lipMaterial } from './WheelStyles';

// The 1984 manual specifies a 4 B x 13 rim. Preserve the rolling radius
// of the source and form the dished pressing between a separate dark hub
// and the rolled bead. All dimensions in the profiles are millimetres.
function pressedFace() {
  // Give each vent a sector. Rings run from its rolled edge out to
  // the neighbouring sectors, hub and flange. The curve then has samples
  // through the dish instead of a single triangle across the pressing.
  const xyz: number[] = [],
    normal: number[] = [],
    shades: number[] = [],
    index: number[] = [];
  const step = 10,
    around = step * 4,
    rows = 10;
  const span = Math.PI / 6,
    smooth = T.MathUtils.smoothstep;
  const height = (r: number) => 29 + 10 * smooth(r, 75, 96) - 19 * smooth(r, 98, 144);
  const v = new T.Vector3(),
    edge = new T.Vector3();
  for (let sector = 0; sector < 12; sector++) {
    const rotation = sector * span,
      cs = Math.cos(rotation),
      sn = Math.sin(rotation);
    const base = xyz.length / 3;
    for (let i = 0; i < around; i++) {
      const t = i / step;
      const r = t < 1 ? 144 : t < 2 ? 144 - (t - 1) * 68 : t < 3 ? 76 : 76 + (t - 3) * 68;
      const a = span * (t < 1 ? t - 0.5 : t < 2 ? 0.5 : t < 3 ? 2.5 - t : -0.5);
      const x = r * Math.cos(a) - 112,
        y = r * Math.sin(a);
      const ellipse = 1 / Math.hypot(x / 10.5, y / 18);
      for (let j = 0; j < rows; j++) {
        const blend = j < 3 ? 0 : (j - 2) / (rows - 3);
        const s = ellipse + (1 - ellipse) * blend;
        const u = 112 + x * s,
          w = y * s,
          radius = Math.hypot(u, w);
        const z = height(radius) - (j === 0 ? 5 : j === 1 ? 1.75 : j === 2 ? 0.7 : 0);
        xyz.push((cs * u - sn * w) / 1000, (sn * u + cs * w) / 1000, z / 1000);
        const slope = (height(radius + 0.1) - height(radius - 0.1)) / 0.2;
        v.set((-slope * u) / radius, (-slope * w) / radius, 1).normalize();
        if (j < 3)
          v.lerp(
            edge.set(-x / 10.5 ** 2, -y / 18 ** 2, 0).normalize(),
            [1, 0.84, 0.4][j],
          ).normalize();
        normal.push(cs * v.x - sn * v.y, sn * v.x + cs * v.y, v.z);
        const shade = j === 0 ? 0.12 : j === 1 ? 0.34 : j === 2 ? 0.76 : 1;
        shades.push(shade, shade, shade);
        if (!j) continue;
        const row = base + i * rows + j,
          next = base + ((i + 1) % around) * rows + j;
        index.push(row - 1, row, next, next, next - 1, row - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  g.setIndex(index);
  return g;
}

export function fitPandaDisc(wheel: T.Object3D, c: Car, sign: number) {
  const mount = new T.Group();
  mount.name = 'Panda steel wheel';
  mount.userData.tab = 'Wheels';
  if (sign < 0) mount.rotation.y = Math.PI;
  wheel.add(mount);
  for (const part of wheel.children) if (part.name.startsWith('rim_')) part.visible = false;
  const steel = spokeMaterial(c),
    lip = lipMaterial(c);
  const graphite = new T.MeshStandardMaterial({
    color: '#222326',
    metalness: 0.2,
    roughness: 0.46,
  });
  const recess = new T.MeshStandardMaterial({ color: '#0f1014', metalness: 0.21, roughness: 0.66 });
  const bolts = new T.MeshStandardMaterial({ color: c.lug, metalness: 0.78, roughness: 0.31 });
  function add(name: string, g: T.BufferGeometry, mat: T.MeshStandardMaterial) {
    const node = new T.Mesh(g, mat);
    node.name = name;
    node.userData.tab = 'Wheels';
    mount.add(node);
  }
  function turn(name: string, mat: T.MeshStandardMaterial, points: [number, number][]) {
    mat.side = T.DoubleSide;
    const ring = new T.LatheGeometry(
      points.map(([r, z]) => new T.Vector2(r / 1000, z / 1000)),
      96,
    );
    add(name, ring.rotateX(Math.PI / 2), mat);
  }
  turn('Inner barrel', recess, [
    [164, -55],
    [155, -51],
    [149, -39],
    [148, 13],
    [145, 18],
    [142, 18],
  ]);
  turn('Recessed flange', steel, [
    [141, 17],
    [144, 17],
    [147, 19],
    [148, 25],
    [148, 37],
    [150, 43],
    [156, 46],
    [162, 47],
    [166, 52],
    [167, 54],
  ]);
  turn('Factory rim lip', lip, [
    [161, 46],
    [162, 53],
    [164, 56],
    [169, 58],
    [174, 58],
    [176, 56],
    [176, 53],
    [174, 52],
    [165, 51],
  ]);
  const face = steel.clone();
  face.vertexColors = true;
  face.side = T.DoubleSide;
  add('Ventilated pressing', pressedFace(), face);
  turn('Hub land', steel, [
    [24, 17],
    [58, 17],
    [64, 19],
    [69, 23],
    [72, 28],
    [75, 30],
    [78, 30],
    [78, 26],
    [70, 16],
    [25, 12],
  ]);
  turn('Hub shadow', recess, [
    [0, 9],
    [36, 9],
    [36, 19],
    [30, 19],
    [0, 20],
  ]);
  turn('Dust cap', graphite, [
    [0, 39],
    [16, 39],
    [23, 38],
    [26, 36],
    [27, 33],
    [27, 24],
    [30, 23],
    [30, 18],
    [27, 16],
  ]);
  turn('Hub trim ring', lip, [
    [21, 38],
    [22, 39],
    [24, 39],
    [24, 37],
  ]);
  const studs = new T.InstancedMesh(
    new T.CylinderGeometry(0.0095, 0.0105, 0.014, 6).rotateX(Math.PI / 2),
    bolts,
    4,
  );
  const sockets = new T.InstancedMesh(
    new T.CylinderGeometry(0.015, 0.015, 0.004, 24).rotateX(Math.PI / 2),
    recess,
    4,
  );
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * (i / 2 + 0.25);
    const x = 0.049 * Math.cos(a),
      y = 0.049 * Math.sin(a);
    studs.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, 0.026));
    sockets.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, 0.018));
  }
  studs.name = 'Wheel bolts';
  sockets.name = 'Bolt wells';
  studs.userData.tab = sockets.userData.tab = 'Wheels';
  mount.add(studs, sockets);
  // Keep the entire brake envelope behind the dish and inside the barrel.
  const kit = buildBrakeKit(
    mount,
    0.148,
    sign,
    wheel.name.startsWith('wheel_r'),
    c.caliper,
    c.brakeRotor,
  );
  kit.position.z = 0.025;
}
