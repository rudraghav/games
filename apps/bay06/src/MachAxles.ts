import * as T from 'three';
import { splitReviewedParts, type Partition } from './FactorySpoiler';

// The right wheel faces and tyres are divided across three static materials
// as well as seven short fragments under the right pivots. Take only the
// verified wheel islands, leaving the door, marker chrome and axles intact.
const groups: Partition[] = [
  ['chrome_6', 22147, 35977, 1939584718, { machRimFragments: [0, 4304, 35976, 35977] }],
  ['trim_23', 4391, 7071, 1886072642, { machTyreFragments: [0, 4575, 7068, 7071] }],
  [
    'trim_10',
    8984,
    12695,
    291908159,
    { machBrakeFragments: [225, 5203, 5452, 8423, 12691, 12692] },
  ],
  // The other two castings contain the inboard drive shaft as well. Keep
  // the shaft fixed and separate the full caliper from its brake disc.
  [
    'rim_42',
    2991,
    4173,
    2452746122,
    { caliper_fl: [0, 847, 4172, 4173], brake_fl: [847, 3997, 4171, 4172] },
  ],
  ['rim_31', 3109, 4340, 2784859663, { caliper_rl: [0, 847, 4339, 4340], brake_rl: [847, 3955] }],
];

const axis = 0.274044;
const front = {
  // Mean of steered patch centres (-1419.72, -1577.77) and aligned with
  // both front arches. Correct the 14.55 degree steering in geometry, so
  // later camber, tread width and steering act on an orthogonal wheel.
  x: -1.498742,
  radius: 0.332594,
  track: 0.771965,
  steer: 14.55135,
  source: [-1.419155, 0.332594, 1.046738],
  tire: 'tire_44',
  rim: 'rim_43',
};
const rear = {
  x: 1.313079,
  radius: 0.332593,
  track: 0.783019,
  steer: 0,
  source: [1.313079, 0.332593, 1.057063],
  tire: 'tire_47',
  rim: 'rim_48',
};
const wheels = {
  fl: {
    x: -1.419717,
    z: 0.906594,
    parts: {
      tire_8: 60,
      tire_37: 9,
      rim_38: 13,
      tire_39: 4,
      rim_40: 4,
      tire_41: 120,
      rim_42: 4173,
      rim_43: 4758,
      tire_44: 4608,
    },
  },
  fr: {
    x: -1.419717,
    z: -0.906594,
    parts: { tire_9: 17, rim_33: 1187, tire_34: 435, rim_35: 821, tire_36: 34 },
  },
  rl: {
    x: 1.313079,
    z: 0.88941,
    parts: { tire_17: 152, rim_18: 465, tire_21: 8, rim_31: 4340, tire_47: 4608, rim_48: 4758 },
  },
  rr: { x: 1.313079, z: -0.88941, parts: { rim_32: 584, tire_45: 2176, rim_46: 3990 } },
};
type Corner = keyof typeof wheels;

// Run once, before body-space attributes are captured. The open right door
// remains at its original angle; the vehicle axis follows the symmetric
// fenders and sill lines rather than its outlying tip.
export function alignMach1(scene: T.Group, id: string): boolean {
  if (id !== 'mach1') return false;
  const hubs = {} as Record<Corner, T.Object3D>;
  for (const side of Object.keys(wheels) as Corner[]) {
    const hub = scene.getObjectByName('wheel_' + side),
      spec = wheels[side];
    if (
      !hub ||
      hub.parent !== scene ||
      Math.abs(hub.position.x - spec.x) > 0.0001 ||
      Math.abs(hub.position.z - spec.z) > 0.0001 ||
      hub.children.length !== Object.keys(spec.parts).length
    )
      return false;
    for (const [key, n] of Object.entries(spec.parts)) {
      const part: T.Object3D | undefined = hub.getObjectByName(key);
      if (!(part instanceof T.Mesh) || part.parent !== hub || part.geometry.index?.count !== n * 3)
        return false;
    }
    hubs[side] = hub;
  }
  if (!splitReviewedParts(scene, groups)) return false;
  for (const part of ['machRimFragments', 'machTyreFragments', 'machBrakeFragments'])
    scene.getObjectByName(part)!.removeFromParent();
  // These parts are arch liners, suspension beams and the inboard halves
  // of the axles. Move them out of the hubs before levelling the car.
  scene.updateMatrixWorld(true);
  for (const key of [
    'tire_8',
    'tire_9',
    'tire_17',
    'rim_18',
    'tire_21',
    'rim_31',
    'tire_37',
    'rim_38',
    'tire_39',
    'rim_40',
    'tire_41',
    'rim_42',
  ]) {
    const mesh = scene.getObjectByName(key)!;
    scene.attach(mesh);
    mesh.name = 'chassis_mach_' + key;
  }
  for (const part of scene.children) if (!part.name.startsWith('wheel_')) part.position.z -= axis;
  for (const axle of ['f', 'r'] as const) {
    const info = axle === 'f' ? front : rear;
    const left = hubs[axle === 'f' ? 'fl' : 'rl'],
      right = hubs[axle === 'f' ? 'fr' : 'rr'];
    const shift = left.position.clone().sub(new T.Vector3().fromArray(info.source));
    const neutral = new T.Matrix4()
      .makeRotationY(-T.MathUtils.degToRad(info.steer))
      .multiply(new T.Matrix4().makeTranslation(shift.x, shift.y, shift.z));
    // With the fixed parts separated, only the seven partial wheel
    // meshes remain on the right. Mirror the complete left assembly.
    right.clear();
    for (const mesh of left.children) {
      if (!(mesh instanceof T.Mesh)) continue;
      mesh.geometry = mesh.geometry.clone().applyMatrix4(neutral);
      const paired = mesh.clone(false);
      paired.name =
        mesh.name === info.tire
          ? 'tire_mach_' + axle + 'r'
          : mesh.name === info.rim
            ? 'rim_mach_' + axle + 'r'
            : mesh.name.slice(0, -1) + 'r';
      paired.scale.z = -1;
      right.add(paired);
    }
    left.position.set(info.x, info.radius, info.track);
    right.position.set(info.x, info.radius, -info.track);
  }
  scene.updateMatrixWorld(true);
  return true;
}
