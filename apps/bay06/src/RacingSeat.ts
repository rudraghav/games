import * as T from 'three';
import type { Car } from './model';

// Face x/y, shell x/y, half-width and bolster rise in the local millimetre
// section of seat_20. Keep the shoulder clear of the hoop's tapered uprights.
type Row = [number, number, number, number, number, number];
const rows: Row[] = [
  [-273, 249, -273, 238, 199, 1],
  [-269, 261, -269, 222, 211, 4],
  [-256, 268, -256, 214, 220, 9],
  [-227, 270, -227, 213, 222, 14],
  [-128, 271, -128, 213, 222, 21],
  [-12, 267, -12, 213, 222, 29],
  [118, 263, 118, 213, 222, 36],
  [224, 267, 232, 213, 222, 40],
  [273, 276, 305, 213, 221, 42],
  [310, 296, 367, 228, 219, 43],
  [331, 325, 392, 302, 214, 46],
  [341, 358, 396, 358, 207, 51],
  [346, 391, 400, 391, 199, 52],
  [351, 443, 406, 443, 190, 48],
  [359, 505, 413, 505, 175, 42],
  [370, 566, 421, 566, 164, 36],
  [384, 603, 427, 603, 156, 28],
  [395, 629, 430, 629, 149, 16],
  [403, 640, 428, 640, 141, 7],
  [411, 646, 418, 646, 129, 1],
];

// Each row includes seven raised pleats, rolled edges and the shell below,
// so there is no exposed plane at the rear or under the cushion.
function crossSection(row: Row) {
  const [x, y, bx, by, w, rise] = row;
  const out = new T.Vector3(x - bx, y - by, 0).normalize();
  // The old rectangular pad intersected the boat-shaped floor. The lower
  // tub closes from +/-219 at y=280 to +/-110 at y=213 and necks further
  // under the instruments. Taper the whole underside, not just its lip.
  function widthAt(x: number, y: number) {
    const tub = y < 280 ? 104 + (y - 213) * 1.65 : 214 + (y - 280) * 0.35;
    return Math.min(w, tub - 0.65 * Math.max(0, -x - 210));
  }
  const top = widthAt(x, y),
    underside = widthAt(bx, by);
  const points: { p: T.Vector3; shade: number; trim: boolean }[] = [];
  function sample(u: number, d: number, lift: number, shade: number, trim = true) {
    const p = new T.Vector3(
      x + d * (bx - x),
      y + d * (by - y),
      u * T.MathUtils.lerp(top, underside, d),
    ).addScaledVector(out, lift);
    points.push({ p: p.multiplyScalar(0.001), shade, trim });
  }
  const edge = [
    [0.71, 0, -0.3, 0.45],
    [0.725, 0, 0.1, 0.7],
    [0.759, 0, 0.28, 0.93],
    [0.82, 0, 0.77, 1],
    [0.878, 0, 0.98, 1],
    [0.92, 0, 1, 1],
    [0.957, 0, 0.84, 0.95],
    [0.985, 0, 0.53, 0.85],
    [1, 0.06, 0.16, 0.77],
    [1, 0.73, 0, 0.7],
    [0.982, 0.93, 0, 0.63],
    [0.927, 1, 0, 0.63],
  ];
  for (const side of [-1, 1]) {
    if (side > 0)
      for (let i = 0; i <= 56; i++) {
        const u = (i - 28) / 40;
        const crown = Math.sin((Math.PI * (i % 8)) / 8) ** 0.65;
        sample(u, 0, Math.min(9, rise) * crown, 0.48 + 0.52 * crown, false);
      }
    for (const [u, d, h, shade] of side < 0 ? [...edge].reverse() : edge)
      sample(u * side, d, h < 0 ? -Math.min(2, rise) : h * rise, shade);
  }
  return { points, out };
}

function seat(root: T.Group, c: Car) {
  const face = new T.Color(c.seats),
    trim = new T.Color(c.leather);
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const seams: T.Vector3[][] = [[], []];
  for (const [i, row] of rows.entries()) {
    const { points, out } = crossSection(row);
    const n = points.length,
      first = positions.length / 3;
    for (const [j, { p, shade, trim: side }] of points.entries()) {
      const color = side ? trim : face;
      positions.push(p.x, p.y, p.z);
      colors.push(color.r * shade, color.g * shade, color.b * shade);
      if (i === 0) continue;
      const k = first + j,
        l = first + ((j + 1) % n);
      indices.push(k - n, l - n, k, k, l - n, l);
    }
    for (const [s, j] of [7, n - 8].entries())
      seams[s].push(points[j].p.clone().addScaledVector(out, 0.00055));
    if (!i || i === rows.length - 1) {
      const section = points.map(({ p }) => new T.Vector2(p.z, p.dot(out)));
      for (const [a, b, d] of T.ShapeUtils.triangulateShape(section, []))
        if (i) indices.push(first + a, first + d, first + b);
        else indices.push(first + a, first + b, first + d);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const fabric = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: c.fabric === 'Leather' ? 0.43 : c.fabric === 'Suede' ? 0.89 : 0.71,
  });
  const cushion = new T.Mesh(g, fabric);
  cushion.name = 'Pleated bucket';
  root.add(cushion);
  stitches(root, seams, c.stitch);
}

function stitches(root: T.Group, lines: T.Vector3[][], color: string) {
  const mats: T.Matrix4[] = [];
  const y = new T.Vector3(0, 1, 0);
  for (const line of lines) {
    let phase = 0.002;
    for (let j = 1; j < line.length; j++) {
      const a = line[j - 1],
        b = line[j],
        tangent = b.clone().sub(a);
      const length = tangent.length();
      tangent.normalize();
      const q = new T.Quaternion().setFromUnitVectors(y, tangent);
      for (; phase < length; phase += 0.008) {
        const p = a.clone().addScaledVector(tangent, phase);
        mats.push(new T.Matrix4().makeRotationFromQuaternion(q).setPosition(p));
      }
      phase -= length;
    }
  }
  const thread = new T.InstancedMesh(
    new T.CapsuleGeometry(0.00066, 0.004, 2, 5),
    new T.MeshStandardMaterial({ color, roughness: 0.74 }),
    mats.length,
  );
  thread.name = 'Saddle stitching';
  mats.forEach((m, i) => thread.setMatrixAt(i, m));
  root.add(thread);
}

function steering(root: T.Group, c: Car) {
  const hub = new T.Group();
  hub.name = '312 steering wheel';
  // Best-fit plane of the seven cap vertices. Local X runs across the
  // dashboard, +Z points along the column towards the driver.
  hub.position.set(-0.28272, 0.52285, 0);
  hub.rotation.order = 'ZYX';
  hub.rotation.z = T.MathUtils.degToRad(21.494);
  hub.rotation.y = Math.PI / 2;
  hub.rotateZ(T.MathUtils.degToRad(c.steer * 3));
  root.add(hub);

  const hide = new T.MeshStandardMaterial({ color: c.steering, roughness: 0.46 });
  const alloy = new T.MeshStandardMaterial({
    color: new T.Color('#8c8984').lerp(hide.color, 0.29),
    roughness: 0.33,
    metalness: 0.78,
  });
  const steel = new T.MeshStandardMaterial({ color: '#bbb7b0', metalness: 0.89, roughness: 0.23 });
  const black = new T.MeshStandardMaterial({ color: '#242225', roughness: 0.41, metalness: 0.52 });
  function mount(name: string, g: T.BufferGeometry, m: T.Material, z = 0) {
    const obj = new T.Mesh(g, m);
    obj.name = name;
    obj.position.z = z;
    hub.add(obj);
    return obj;
  }
  function turned(name: string, material: T.Material, r: number, z: number, length: number) {
    mount(name, new T.CylinderGeometry(r, r, length, 48).rotateX(Math.PI / 2), material, z);
  }
  turned('Steering column', black, 0.016, -0.072, 0.066);
  turned('Column sleeve', alloy, 0.022, -0.027, 0.036);
  turned('Wheel boss', black, 0.033, -0.005, 0.013);
  turned('Boss trim', steel, 0.0225, 0.002, 0.003);
  turned('Boss insert', hide, 0.0205, 0.003, 0.003);
  mount('Leather rim', new T.TorusGeometry(0.124, 0.014, 18, 96), hide);
  mount(
    'Inside seam',
    new T.TorusGeometry(0.113, 0.00088, 6, 96),
    new T.MeshStandardMaterial({ color: c.stitch, roughness: 0.72 }),
    0.0085,
  );

  // Three pierced alloy spokes, with genuine lightening holes.
  const shape = new T.Shape();
  shape.moveTo(0.023, -0.0155);
  shape.lineTo(0.109, -0.011);
  shape.quadraticCurveTo(0.115, -0.011, 0.12, -0.016);
  shape.lineTo(0.12, 0.016);
  shape.quadraticCurveTo(0.115, 0.011, 0.109, 0.011);
  shape.lineTo(0.023, 0.0155);
  shape.closePath();
  for (const [x, r] of [
    [0.048, 0.0074],
    [0.071, 0.0062],
    [0.092, 0.005],
  ]) {
    const hole = new T.Path();
    hole.absarc(x, 0, r, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const spoke = new T.ExtrudeGeometry(shape, {
    depth: 0.003,
    bevelThickness: 0.00064,
    bevelSize: 0.00064,
    bevelSegments: 2,
    curveSegments: 10,
  });
  for (const a of [8, 172, 270])
    mount('Pierced spoke', spoke, alloy, -0.005).rotation.z = T.MathUtils.degToRad(a);
  const bolts = new T.InstancedMesh(
    new T.CylinderGeometry(0.00225, 0.0028, 0.0022, 6)
      .rotateX(Math.PI / 2)
      .translate(0, 0.027, 0.0023),
    steel,
    6,
  );
  bolts.name = 'Boss bolts';
  for (let i = 0; i < 6; i++)
    bolts.setMatrixAt(i, new T.Matrix4().makeRotationZ((i * Math.PI) / 3));
  hub.add(bolts);
}

export function dressRacingSeat(body: T.Group, c: Car) {
  if (c.model !== 'ferr312f1' || body.getObjectByName('312 upholstery')) return;
  const parts = ['seat_20', 'steering_21', 'steering_gp_rim'].map((name) =>
    body.getObjectByName(name),
  );
  if (
    parts.some(
      (mesh, i) => !(mesh instanceof T.Mesh) || mesh.geometry.index?.count !== [90, 5, 211][i] * 3,
    )
  )
    return;
  const root = new T.Group();
  root.name = '312 upholstery';
  seat(root, c);
  steering(root, c);
  root.traverse((o) => {
    if (o instanceof T.Mesh) o.userData.tab = 'Cabin';
  });
  for (const part of parts) part!.visible = false;
  body.add(root);
}
