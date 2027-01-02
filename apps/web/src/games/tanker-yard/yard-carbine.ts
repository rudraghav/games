import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { addMesh, box, cylinder, glowing, type Triple } from './yard-kit';
import type { Surfaces } from './yard-surfaces';

const SIGHT_HEIGHT = 0.137;
const REAR_SIGHT_Z = 0.03;
const FRONT_SIGHT_Z = -0.15;

type Size = [width: number, height: number, depth: number];

function addBlock(
  gun: T.Group,
  [width, height, depth]: Size,
  material: T.Material,
  position: Triple,
  cornerRadius = 0.012,
) {
  const geometry = new RoundedBoxGeometry(width, height, depth, 4, cornerRadius);
  return addMesh(gun, geometry, material, position);
}

// A cylinder lying along the barrel. The rear end is the one nearer the player.
function addTube(
  gun: T.Group,
  rearRadius: number,
  frontRadius: number,
  length: number,
  material: T.Material,
  position: Triple,
) {
  const tube = addMesh(gun, cylinder(rearRadius, frontRadius, length, 22), material, position);
  tube.rotation.x = Math.PI / 2;
}

function addBarrel(gun: T.Group, { steel, brass, dark, walnut }: Surfaces) {
  addBlock(gun, [0.095, 0.12, 0.36], steel, [0, 0, 0], 0.02);
  addBlock(gun, [0.07, 0.03, 0.34], brass, [0, 0.07, 0]);
  addTube(gun, 0.024, 0.026, 0.5, steel, [0, 0.018, -0.42]);
  addTube(gun, 0.036, 0.036, 0.05, brass, [0, 0.018, -0.66]);
  addTube(gun, 0.05, 0.05, 0.06, dark, [0, 0.018, -0.69]);
  for (let i = 0; i < 6; i++) {
    addTube(gun, 0.04, 0.04, 0.012, brass, [0, 0.018, -0.25 - i * 0.055]);
  }
  addBlock(gun, [0.07, 0.06, 0.26], walnut, [0, -0.045, -0.31], 0.025);
}

// The round rivet magazine on the left of the receiver.
function addDrum(gun: T.Group, { brass, steel }: Surfaces) {
  const drum = addMesh(gun, cylinder(0.056, 0.056, 0.05, 26), brass, [-0.07, -0.02, -0.03]);
  drum.rotation.z = Math.PI / 2;
  const hub = addMesh(gun, cylinder(0.036, 0.036, 0.06, 8), steel, [-0.072, -0.02, -0.03]);
  hub.rotation.z = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * 6.28;
    addMesh(gun, new T.SphereGeometry(0.005, 8, 6), steel, [
      -0.096,
      -0.02 + Math.sin(angle) * 0.047,
      -0.03 + Math.cos(angle) * 0.047,
    ]);
  }
}

function addSights(gun: T.Group, { brass, dark }: Surfaces) {
  for (const z of [FRONT_SIGHT_Z, REAR_SIGHT_Z]) {
    const radius = z === REAR_SIGHT_Z ? 0.019 : 0.013;
    addMesh(gun, new T.TorusGeometry(radius, 0.0028, 10, 30), brass, [0, SIGHT_HEIGHT, z]);
    addBlock(gun, [0.006, 0.05, 0.012], brass, [0, 0.098, z], 0.002);
  }
  const bead = new T.SphereGeometry(0.0021, 10, 8);
  addMesh(gun, bead, glowing(0x7dffd6, 2.2), [0, SIGHT_HEIGHT, FRONT_SIGHT_Z], false);
  addBlock(gun, [0.008, 0.035, 0.008], dark, [0, 0.06, -0.64], 0.002);
}

function addGrip(gun: T.Group, { walnut, brass }: Surfaces) {
  const grip = addBlock(gun, [0.055, 0.17, 0.075], walnut, [0, -0.13, 0.11], 0.022);
  grip.rotation.x = -0.35;
  const stock = addBlock(gun, [0.05, 0.08, 0.2], walnut, [0, -0.075, 0.27], 0.022);
  stock.rotation.x = 0.12;
  addBlock(gun, [0.008, 0.035, 0.06], brass, [0, -0.085, 0.03], 0.003);
}

// The pressure dial facing the player.
function addDial(gun: T.Group, { brass, dark }: Surfaces) {
  const rim = addMesh(gun, cylinder(0.027, 0.027, 0.014, 26), brass, [0.01, 0.088, 0.135]);
  rim.rotation.x = Math.PI / 2 - 0.2;
  const faceGeometry = new T.CircleGeometry(0.022, 26);
  const face = addMesh(gun, faceGeometry, glowing(0xe6d2a4, 0.3), [0.01, 0.091, 0.145], false);
  face.rotation.x = -0.2;
  const needle = addMesh(gun, box(0.002, 0.018, 0.002), dark, [0.014, 0.097, 0.148], false);
  needle.rotation.z = -0.7;
}

// The rivet carbine, pointing down -z.
export function addCarbine(parent: T.Object3D, surfaces: Surfaces) {
  const gun = new T.Group();
  parent.add(gun);
  addBarrel(gun, surfaces);
  addDrum(gun, surfaces);
  addSights(gun, surfaces);
  addGrip(gun, surfaces);
  addDial(gun, surfaces);
  return gun;
}
