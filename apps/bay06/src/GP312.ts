import * as T from 'three';
import type { Car } from './model';
import { buildBrakeKit } from './BrakeKit';

// Ferrari 312/67, https://www.flyinglap.com.br/ferrari-312-67/
// 15-inch five-spoke centre-locks at both ends, rear discs mounted inboard.
// Keep the original rig's staggered outer dimensions and suspension points.
const bead = 0.1905;
const tau = Math.PI * 2;
type Rubber = (
  wheel: T.Object3D,
  c: Car,
  sign: number,
  radius: number,
  halfWidth: number,
  offset: number,
  beadRatio: number,
) => void;
type Section = [radius: number, depth: number][];
const assembly = {
  wheel_fl: ['tire_0', 'rim_1'],
  wheel_fr: ['tire_22', 'rim_23'],
  wheel_rl: ['tire_2', 'rim_3', 'rim_4'],
  wheel_rr: ['tire_24', 'rim_25', 'rim_26'],
};

function part(
  parent: T.Object3D,
  name: string,
  geometry: T.BufferGeometry,
  material: T.Material,
  count = 1,
) {
  const mesh =
    count === 1 ? new T.Mesh(geometry, material) : new T.InstancedMesh(geometry, material, count);
  if (mesh instanceof T.InstancedMesh) {
    const matrix = new T.Matrix4();
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, matrix.makeRotationZ((tau * i) / count));
  }
  mesh.name = name;
  mesh.userData.tab = 'Wheels';
  parent.add(mesh);
  return mesh;
}

function turn(rows: Section, steps = 96) {
  return new T.LatheGeometry(
    rows.map(([r, z]) => new T.Vector2(r, z)),
    steps,
  ).rotateX(Math.PI / 2);
}

// One pitch of the bias-ply tread. Six staggered rows follow the round
// shoulders. Each land has a chamfer, a buried root and a tangent crown.
function tread(r: number, half: number, count: number) {
  const points: number[] = [],
    indices: number[] = [],
    tops: number[] = [];
  function quad(a: number, b: number, c: number, d: number) {
    indices.push(a, b, d, b, c, d);
  }
  for (const s of [-1, 1])
    for (const [inner, outer, sweep, phase] of [
      [0.016, 0.285, 0.16, 0],
      [0.322, 0.587, -0.19, 0.45],
      [0.622, 0.87, 0.2, 0.13],
    ]) {
      const start = s < 0 ? -outer : inner,
        end = s < 0 ? -inner : outer;
      const n = outer > 0.8 ? 4 : 2;
      const base = points.length / 3;
      for (let layer = 0; layer < 3; layer++) {
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          const axial = T.MathUtils.lerp(start, end, layer === 2 ? 0.025 + 0.95 * u : u);
          const rad = r * (crown(axial) - [0.024, 0.003, 0][layer]);
          for (let j = 0; j <= 2; j++) {
            const theta =
              (tau *
                (phase +
                  (s < 0 ? 0.5 : 0) +
                  s * sweep * u +
                  0.45 +
                  (j - 1) * (layer === 2 ? 0.428 : 0.45))) /
              count;
            const a = points.length / 3;
            points.push(rad * Math.cos(theta), rad * Math.sin(theta), axial * half);
            if (layer === 2) {
              tops.push(a);
              if (i < n && j < 2) quad(a, a + 1, a + 4, a + 3);
            }
          }
        }
      }
      const stride = 3 * (n + 1);
      for (let j = 0; j < 2; j++) {
        const a = base + j * stride;
        for (let i = 0; i < n; i++) {
          const p = a + 3 * i;
          quad(p, p + stride, p + stride + 3, p + 3);
          quad(p + 2, p + 5, p + stride + 5, p + stride + 2);
        }
        for (let i = 0; i < 2; i++) {
          const p = a + i,
            q = p + 3 * n;
          quad(p, p + 1, p + stride + 1, p + stride);
          quad(q, q + stride, q + stride + 1, q + 1);
        }
      }
    }
  const geom = new T.BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geom.computeVertexNormals();
  const p = geom.attributes.position,
    normal = geom.attributes.normal;
  const v = new T.Vector3();
  for (const i of tops) {
    const z = p.getZ(i) / half;
    v.set(p.getX(i), p.getY(i), 0).normalize();
    v.z = ((crown(z - 0.0001) - crown(z + 0.0001)) * r) / (0.0002 * half);
    v.normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return geom;
}
function crown(z: number) {
  return 1 - 0.014 * z * z - 0.021 * (Math.max(0, Math.abs(z) - 0.68) / 0.19) ** 2;
}

function crossPly(wheel: T.Object3D, r: number, half: number, offset: number, rear: boolean) {
  // The outer wall is flat through the lettering band. Moulded ribs and
  // a rolled bead occupy the lower wall, clear of editable sidewall artwork.
  const side: Section = [
    ...[0.24, 0.5, 0.68, 0.74, 0.8, 0.84, 0.87].map((z): [number, number] => [crown(z) - 0.019, z]),
    [0.943, 0.897],
    [0.936, 0.929],
    [0.923, 0.972],
    [0.914, 0.994],
    [0.903, 1],
    [0.8, 1],
    [0.797, 0.989],
    [0.793, 0.986],
    [0.79, 0.998],
    [0.778, 0.998],
    [0.774, 0.985],
    [0.769, 0.982],
    [0.765, 0.993],
    [0.737, 0.978],
    [bead / r + 0.048, 0.939],
    [bead / r + 0.038, 0.947],
    [bead / r + 0.025, 0.948],
    [bead / r + 0.014, 0.911],
    [bead / r, 0.872],
  ].map(([d, w]): [number, number] => [r * d, half * w]);
  const profile: Section = [
    ...side
      .slice()
      .reverse()
      .map(([d, w]): [number, number] => [d, -w]),
    [0.981 * r, 0],
    ...side,
  ];
  profile.push(profile[0]);
  const rubber = new T.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.79 });
  const treadMat = new T.MeshStandardMaterial({ color: '#27282a', roughness: 0.73 });
  const pitch = rear ? 64 : 60;
  const tyre = part(wheel, 'Grand Prix carcass', turn(profile, 96), rubber);
  const blocks = part(wheel, 'Grand Prix blocks', tread(r, half, pitch), treadMat, pitch);
  for (const m of [tyre, blocks]) {
    m.position.z = offset;
    m.castShadow = true;
  }
}

function press(shape: T.Shape, depth: number, bevel: number) {
  return new T.ExtrudeGeometry(shape, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
}

function alloy(
  wheel: T.Object3D,
  c: Car,
  sign: number,
  rear: boolean,
  offset: number,
  half: number,
) {
  // Build in millimetres, facing outwards even on the right-hand side.
  const cast = new T.Group();
  cast.name = 'Grand Prix casting';
  cast.scale.setScalar(0.001);
  cast.position.z = sign * offset;
  if (sign < 0) cast.rotation.y = Math.PI;
  wheel.add(cast);
  const gold = new T.MeshStandardMaterial({ color: c.rim, metalness: 0.68, roughness: 0.33 });
  const lip = new T.MeshStandardMaterial({ color: c.rim, metalness: 0.77, roughness: 0.2 });
  const steel = new T.MeshStandardMaterial({ color: c.lug, metalness: 0.86, roughness: 0.215 });
  const dark = new T.MeshStandardMaterial({ color: '#3f4042', metalness: 0.73, roughness: 0.39 });
  const edge = half * 1000 * 0.952;
  const plane = rear ? 4 : 49;
  part(
    cast,
    'Deep barrel',
    turn([
      [191, -edge + 4],
      [191, edge - 4],
      [188, edge - 3],
      [184, edge - 8],
      [183, edge - 20],
      [177, plane + 23],
      [172, plane + 14],
      [167, plane + 11],
      [166, plane + 7],
      [166, plane - 19],
      [177, plane - 28],
      [181, -edge + 10],
      [185, -edge + 3],
      [191, -edge + 4],
    ]),
    gold,
  );
  for (const s of [-1, 1]) {
    const rim = turn([
      [194, -11],
      [199, -6],
      [200, -4],
      [200, 0],
      [198, 3],
      [193, 3],
      [186, 1],
      [184, -2],
      [184, -8],
      [194, -11],
    ]);
    if (s < 0) rim.rotateY(Math.PI);
    part(cast, 'Rolled rim', rim.translate(0, 0, s * edge), lip);
  }

  // Rounded five-window casting, with a recessed panel inside each spoke.
  const spoke = new T.Shape();
  spoke
    .moveTo(-30, 37)
    .quadraticCurveTo(-33, 69, -29, 111)
    .quadraticCurveTo(-26, 148, -49, 165)
    .lineTo(49, 165)
    .quadraticCurveTo(26, 148, 29, 111)
    .quadraticCurveTo(33, 69, 30, 37)
    .closePath();
  const inset = new T.Path();
  inset
    .moveTo(-16, 75)
    .quadraticCurveTo(0, 69, 16, 75)
    .lineTo(17, 142)
    .quadraticCurveTo(0, 148, -17, 142)
    .closePath();
  const web = press(spoke, 16, 3);
  spoke.holes.push(inset);
  const ridge = press(spoke, 5, 2);
  for (const [name, geo, depth] of [
    ['Five spokes', web, -17],
    ['Raised flanges', ridge, 0],
  ] as const) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = Math.hypot(p.getX(i), p.getY(i));
      p.setZ(i, p.getZ(i) + depth + plane + 0.11 * (d - 115));
    }
    geo.computeVertexNormals();
    part(cast, name, geo, gold, 5);
  }
  part(
    cast,
    'Hub bell',
    turn(
      [
        [40, -half * 950],
        [43, -half * 950],
        [44, plane - 36],
        [60, plane - 19],
        [65, plane - 12],
        [65, plane - 1],
        [63, plane + 4],
        [53, plane + 7],
        [48, plane + 11],
        [34, plane + 11],
        [32, plane + 9],
        [32, -half * 950],
        [40, -half * 950],
      ],
      64,
    ),
    gold,
  );
  part(
    cast,
    'Drive spindle',
    turn(
      [
        [0, -half * 950],
        [33, -half * 950],
        [33, plane + 16],
        [27, plane + 17],
        [25, plane + 39],
        [22, plane + 42],
        [18, plane + 42],
        [16, plane + 37],
        [0, plane + 37],
      ],
      48,
    ),
    dark,
  );
  part(
    cast,
    'Knock-off nut',
    turn(
      [
        [33, 9],
        [41, 10],
        [42, 12],
        [42, 17],
        [36, 19],
        [33, 31],
        [32, 39],
        [29, 42],
        [24, 42],
        [23, 37],
        [23, 10],
        [33, 9],
      ],
      64,
    ).translate(0, 0, plane),
    steel,
  );
  const ear = new T.Shape();
  ear
    .moveTo(-8, 28)
    .quadraticCurveTo(-13, 47, -6, 73)
    .quadraticCurveTo(-4, 77, 9, 74)
    .quadraticCurveTo(14, 73, 13, 67)
    .quadraticCurveTo(10, 40, 17, 27)
    .closePath();
  const ears = press(ear, 9, 2.5);
  const v = ears.attributes.position;
  for (let i = 0; i < v.count; i++) v.setZ(i, v.getZ(i) + plane + 16 + 0.21 * (v.getY(i) - 28));
  ears.computeVertexNormals();
  part(cast, 'Knock-off ears', ears, steel, 3);
  // A rubber stem with a metal cap on the inner face of the barrel.
  part(
    cast,
    'Valve stem',
    new T.CylinderGeometry(4, 6, 23, 12).translate(0, -174, edge - 28),
    dark,
  );
  part(
    cast,
    'Valve cap',
    new T.CylinderGeometry(4.4, 4.4, 8, 8).translate(0, -161, edge - 28),
    steel,
  );
  if (!rear) {
    // Join the preserved upper and lower wishbones to the spindle instead
    // of leaving their outboard tips suspended behind the brake disc.
    const upright = new T.CatmullRomCurve3([
      new T.Vector3(-0.031, 0.128, -0.113 * sign),
      new T.Vector3(-0.014, 0.072, -0.102 * sign),
      new T.Vector3(-0.009, 0, -0.096 * sign),
      new T.Vector3(-0.034, -0.071, -0.091 * sign),
      new T.Vector3(-0.083, -0.121, -0.076 * sign),
    ]);
    part(wheel, 'Front upright', new T.TubeGeometry(upright, 14, 0.016, 12), dark);
    const disc = new T.Group();
    disc.position.z = sign * (plane * 0.001 - 0.024);
    if (sign < 0) disc.rotation.y = Math.PI;
    wheel.add(disc);
    buildBrakeKit(disc, 0.182, sign, false, c.caliper, 'Plain');
  }
}

export function fitGrandPrix(
  wheel: T.Object3D,
  c: Car,
  sign: number,
  radius: number,
  width: number,
  rubber?: Rubber,
): boolean {
  if (
    c.model !== 'ferr312f1' ||
    c.wheel !== 'Stock' ||
    c.wheelDetail !== 'Refined' ||
    !Object.hasOwn(assembly, wheel.name)
  )
    return false;
  const names = assembly[wheel.name as keyof typeof assembly];
  const original = names.map((n) => wheel.children.find((o) => o.name === n));
  if (!original.every((o) => o instanceof T.Mesh)) return false;
  const rear = wheel.name.startsWith('wheel_r');
  const r = rear ? 0.33053261 : 0.3037315;
  const half = width / 2;
  if (!(
    r > 0.85 * radius &&
    r < 1.15 * radius &&
    Math.abs(half - (rear ? 0.17519 : 0.14399)) < 0.002
  ))
    return false;
  if (!rubber && (c.tyreTread !== 'Stock' || c.sidewall !== 'Plain')) return false;
  // rim_11..14 are suspension links. brake_7/8 are driveshafts. The
  // stepped rear axle pivots sit 48 mm inboard of the tyre midplane.
  const offset = rear ? 0.047949 : 0;
  for (const mesh of original) mesh.visible = false;
  if (c.tyreTread === 'Stock') crossPly(wheel, r, half, sign * offset, rear);
  alloy(wheel, c, sign, rear, offset, half);
  rubber?.(wheel, c, sign, r, half, offset, bead / r);
  return true;
}

// The GLB split each wishbone at the wheel pivot. Its cut edges coincide
// with trim_9 in front and trim_5 at the rear. Both halves have to stay in
// the chassis frame. Only the joints and half-shaft ends follow the hub.
const linkages: Record<string, [string, number, number][]> = {
  wheel_fl: [['rim_11', 34, 48]],
  wheel_fr: [['rim_12', 31, 39]],
  wheel_rl: [
    ['rim_13', 110, 174],
    ['brake_7', 75, 129],
  ],
  wheel_rr: [
    ['rim_14', 110, 174],
    ['brake_8', 75, 129],
  ],
};
export function anchorLinks(wheel: T.Object3D) {
  const body = wheel.parent,
    spec = linkages[wheel.name];
  if (!body || !spec) return;
  const nodes = spec.map(([name]) => wheel.children.find((o) => o.name === name));
  if (
    !nodes.every(
      (o, i) =>
        o instanceof T.Mesh &&
        o.geometry.attributes.position.count === spec[i][1] &&
        o.geometry.index?.count === spec[i][2],
    )
  )
    return;
  const fixed = new T.Group();
  fixed.name = wheel.name + ' suspension';
  fixed.position.copy(wheel.position);
  body.add(fixed);
  const metal = new T.MeshStandardMaterial({
    color: '#67696a',
    metalness: 0.76,
    roughness: 0.36,
    side: T.DoubleSide,
  });
  const side = Math.sign(wheel.position.z);
  for (const n of nodes as T.Mesh[]) {
    n.visible = true;
    n.material = metal;
    fixed.add(n);
  }
  return () => {
    wheel.updateMatrix();
    const hub = (p: T.Vector3) => p.clone().applyMatrix4(wheel.matrix).sub(fixed.position);
    function joint(a: T.Vector3, b: T.Vector3, r = 0.013) {
      const d = a.distanceTo(b);
      if (d < 0.006) return;
      const rod = part(
        fixed,
        'Suspension joint',
        new T.CylinderGeometry(r, r, d + 0.006, 12),
        metal,
      );
      rod.position.lerpVectors(a, b, 0.5);
      rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    }
    if (nodes.length === 1) {
      const upper = new T.Vector3(-0.026, 0.127, -0.112 * side);
      const lower = new T.Vector3(-0.079, -0.117, -0.071 * side);
      joint(new T.Vector3(-0.116, 0.127, -0.11 * side), upper);
      joint(upper, hub(upper));
      joint(lower, hub(lower));
    } else {
      const shaft = nodes[1] as T.Mesh,
        g = shaft.geometry.clone();
      g.userData.shared = false;
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (Math.abs(p.getZ(i)) > 0.1) continue;
        const v = hub(new T.Vector3().fromBufferAttribute(p, i));
        p.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals();
      g.computeBoundingBox();
      g.computeBoundingSphere();
      shaft.geometry = g;
      const seat = new T.Vector3(0.008, -0.003, -0.043 * side);
      joint(seat, hub(seat), 0.025);
    }
  };
}
