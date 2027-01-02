import * as T from 'three';
import { buildBrakeKit } from './BrakeKit';
import { addFasteners } from './ForgedSpokes';
import type { Car } from './model';
import { shadeBrakes } from './WheelShade';
import { lipMaterial, spokeMaterial } from './WheelStyles';

// Cross-sections in the TS020 wheel frame, in millimetres. The donor has
// a 16-sided barrel, a 284 mm inner wall and six pairs of spokes. The
// branches travel almost parallel, then fan out slightly at the lip.
// Radius, offset from pair centre, half width, front depth, thickness.
const stations = [
  [91, 14, 13, 121, 30],
  [100, 15, 14, 124, 33],
  [109, 17, 13, 124, 33],
  [124, 21, 11, 123, 33],
  [141, 24, 10, 121, 33],
  [167, 27, 9.5, 118, 33],
  [196, 28.5, 9.4, 114, 33],
  [218, 29, 9.4, 109, 33],
  [241, 29, 9.6, 103, 33],
  [260, 29, 10, 96, 33],
  [275, 28.5, 11, 90, 33],
  [281, 28, 13, 88, 34],
  [288, 28, 17, 89, 37],
];

// Rolled corners, shallow centre rib and a darker inner web.
const section = [
  [1, 0.87, 0.52],
  [1, 0.11, 0.7],
  [0.96, 0.053, 0.91],
  [0.84, 0.012, 1],
  [0.66, 0.002, 1],
  [0, 0, 1],
  [-0.66, 0.002, 1],
  [-0.84, 0.012, 1],
  [-0.96, 0.053, 0.91],
  [-1, 0.11, 0.7],
  [-1, 0.87, 0.52],
  [-0.91, 0.96, 0.44],
  [-0.7, 1, 0.41],
  [0.7, 1, 0.41],
  [0.91, 0.96, 0.44],
];

function fork() {
  const points: number[] = [],
    colors: number[] = [],
    faces: number[] = [];
  const stride = section.length;
  for (const side of [-1, 1]) {
    for (const [row, [radius, offset, half, front, depth]] of stations.entries()) {
      const start = points.length / 3;
      for (const [tangent, back, tone] of section) {
        points.push(
          radius / 1000,
          (side * offset + tangent * half) / 1000,
          (front - back * depth) / 1000,
        );
        colors.push(tone, tone, tone);
      }
      if (!row) continue;
      for (let i = 0; i < stride; i++) {
        const a = start + i,
          b = start + ((i + 1) % stride);
        faces.push(a - stride, b - stride, a, b - stride, b, a);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export function fitGTOne(wheel: T.Object3D, c: Car, sign: number) {
  if (wheel.getObjectByName('GT-One casting')) return;
  // The small pieces named rim_26 through rim_29 are the original calipers.
  for (const node of wheel.children) {
    if (node instanceof T.Mesh && /^(rim|brake)_/.test(node.name)) node.visible = false;
  }
  const mount = new T.Group();
  mount.name = 'GT-One casting';
  if (sign < 0) mount.rotation.y = Math.PI;
  wheel.add(mount);

  const rim = spokeMaterial(c),
    lip = lipMaterial(c);
  const shadow = new T.MeshStandardMaterial({ color: '#25282c', metalness: 0.62, roughness: 0.45 });
  const titanium = new T.MeshStandardMaterial({ color: c.lug, metalness: 0.83, roughness: 0.21 });
  function turn(name: string, material: T.MeshStandardMaterial, profile: number[][]) {
    const contour = profile.map(([radius, z]) => new T.Vector2(radius / 1000, z / 1000));
    const geometry = new T.LatheGeometry(contour, 112).rotateX(Math.PI / 2);
    const mesh = new T.Mesh(geometry, material);
    material.side = T.DoubleSide;
    mesh.name = name;
    mesh.userData.tab = 'Wheels';
    mount.add(mesh);
  }
  turn('Factory rim seat', shadow, [
    [285, -160],
    [295, -164],
    [353, -164],
    [358, -160],
    [358, 141],
    [346, 148],
    [302, 141],
    [285, 116],
    [283, 87],
    [283, -149],
    [285, -160],
  ]);
  turn('Factory rim lip', lip, [
    [283, 84],
    [286, 110],
    [293, 126],
    [308, 145],
    [327, 155],
    [346, 157],
    [351, 158],
    [352, 164],
    [354, 167],
    [360, 168],
    [363, 167],
    [364, 164],
    [364, 160],
    [359, 155],
    [356, 142],
    [352, 126],
    [310, 96],
    [283, 84],
  ]);
  turn('Inner flange', rim, [
    [284, 48],
    [282, 50],
    [281, 54],
    [281, 101],
    [282, 108],
    [286, 115],
    [287, 109],
    [284, 48],
  ]);
  turn('Centre bell', rim, [
    [36, 13],
    [80, 13],
    [89, 21],
    [92, 80],
    [99, 89],
    [109, 95],
    [110, 120],
    [108, 124],
    [100, 125],
    [85, 122],
    [72, 118],
    [65, 116],
    [59, 111],
    [36, 111],
    [36, 13],
  ]);
  turn('Lock recess', shadow, [
    [36, 107],
    [59, 107],
    [61, 112],
    [59, 113],
    [36, 113],
    [36, 107],
  ]);
  const finish = rim.clone();
  finish.vertexColors = true;
  const spokes = new T.InstancedMesh(fork(), finish, 6);
  spokes.name = 'GT-One face';
  spokes.userData.tab = 'Wheels';
  for (let i = 0; i < 6; i++)
    spokes.setMatrixAt(i, new T.Matrix4().makeRotationZ(((i + 0.5) * Math.PI) / 3));
  mount.add(spokes);

  const fastener = new T.Group();
  fastener.position.z = 0.084;
  mount.add(fastener);
  addFasteners(fastener, 0.323, 'Centre lock', titanium, shadow, lip);

  // Both source rotors measure 214 mm to their outer edges. The shared
  // kit uses different front and rear ratios. Place its face at z = 3 mm.
  const rear = wheel.name.startsWith('wheel_r');
  const radius = 0.214 / (rear ? 0.698 : 0.764);
  const kit = buildBrakeKit(mount, radius, sign, rear, c.caliper, c.brakeRotor);
  kit.position.z = 0.044;
  shadeBrakes(mount, 0.284, 'GT-One');
}
