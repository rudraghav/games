import * as T from 'three';
import { createFlesh, hand } from './sculpt';
import { addMesh, type Random, type Triple } from './yard-kit';
import { createSleeveCloth } from './yard-surfaces';

const YOUR_HANDS = { dead: false, palette: { skin: 0x33281f }, coarseness: 1.25 };

type Grip = {
  seed: number;
  curl: number;
  // Which side the thumb is on.
  thumb: 1 | -1;
  at: Triple;
  turn: Triple;
};

const LEFT_GRIP: Grip = {
  seed: 3,
  curl: 1.05,
  thumb: 1,
  at: [-0.045, -0.08, -0.3],
  turn: [-0.25, 0.55, 2.35],
};
const RIGHT_GRIP: Grip = {
  seed: 4,
  curl: 1.1,
  thumb: -1,
  at: [0.035, -0.12, 0.13],
  turn: [-0.2, -0.25, -1.45],
};

function addHand(parent: T.Object3D, flesh: T.Material, { seed, curl, thumb, at, turn }: Grip) {
  const mesh = new T.Mesh(hand(YOUR_HANDS, seed, curl, thumb), flesh);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  mesh.scale.setScalar(1.16);
  mesh.receiveShadow = true;
  parent.add(mesh);
}

// A tube of cloth with folds, running from the wrist back to the elbow.
function addSleeve(parent: T.Object3D, cloth: T.Material, wristAt: Triple, elbowAt: Triple) {
  const wrist = new T.Vector3(...wristAt);
  const arm = new T.Vector3(...elbowAt).sub(wrist);
  const geometry = new T.CylinderGeometry(0.075, 0.044, arm.length(), 24, 26);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const angle = Math.atan2(position.getZ(i), position.getX(i));
    const rings = Math.sin(y * 62 + Math.sin(angle * 2) * 1.9) * 0.045;
    const creases = Math.sin(angle * 5 + y * 20) * 0.025;
    const swell = 1 + rings + creases;
    position.setX(i, position.getX(i) * swell);
    position.setZ(i, position.getZ(i) * swell);
  }
  geometry.computeVertexNormals();
  const sleeve = addMesh(parent, geometry, cloth);
  sleeve.position.copy(wrist).addScaledVector(arm, 0.5);
  sleeve.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), arm.normalize());
}

// The left arm gets its own group, because it leaves the gun to reload.
export function addHands(carbine: T.Group, random: Random) {
  const flesh = createFlesh();
  const leftHand = new T.Group();
  carbine.add(leftHand);
  addHand(leftHand, flesh, LEFT_GRIP);
  addHand(carbine, flesh, RIGHT_GRIP);
  const cloth = createSleeveCloth(random);
  addSleeve(leftHand, cloth, [-0.085, -0.115, -0.25], [-0.24, -0.4, 0.2]);
  addSleeve(carbine, cloth, [0.05, -0.14, 0.2], [0.16, -0.34, 0.6]);
  return leftHand;
}
