import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  addMesh,
  addTurnedMesh,
  between,
  box,
  cylinder,
  surface,
  type Random,
  type Triple,
} from './yard-kit';
import type { Surfaces } from './yard-surfaces';

// The counter, the cooking table and the eating table match the solid BOXES in rules.ts.
function addCounter(scene: T.Scene, { tin, steel }: Surfaces) {
  addMesh(scene, box(1.5, 0.95, 0.7), tin, [-3.24, 0.48, -2.5]);
  addMesh(scene, box(1.6, 0.05, 0.8), steel, [-3.24, 0.98, -2.5]);
  const pots = [
    { x: -3.75, radius: 0.18, height: 0.26 },
    { x: -3.4, radius: 0.13, height: 0.2 },
  ];
  for (const { x, radius, height } of pots) {
    addMesh(scene, cylinder(radius, radius * 0.92, height, 26), surface(0xa9adb0, 0.3, 0.9), [
      x,
      1 + height / 2,
      -2.6,
    ]);
    addTurnedMesh(
      scene,
      new T.TorusGeometry(radius, 0.012, 8, 28),
      steel,
      [x, 1 + height, -2.6],
      [Math.PI / 2, 0, 0],
    );
  }
  const ammoTins = [
    { x: -2.95, z: -2.5, turn: 0.1 },
    { x: -2.72, z: -2.6, turn: -0.25 },
  ];
  for (const { x, z, turn } of ammoTins) {
    const ammoTin = addTurnedMesh(
      scene,
      new RoundedBoxGeometry(0.2, 0.15, 0.3, 3, 0.015),
      surface(0x3f5243, 0.6, 0.3),
      [x, 1.08, z],
      [0, turn, 0],
    );
    addMesh(ammoTin, box(0.205, 0.03, 0.31), surface(0xc98f2f, 0.5), [0, 0.02, 0]);
  }
}

function addKettle(scene: T.Scene, iron: T.Material) {
  const kettle = new T.Group();
  kettle.position.set(0.35, 1.06, 1.45);
  scene.add(kettle);
  const aluminium = surface(0x8b8a84, 0.35, 0.85);
  const belly = addMesh(kettle, new T.SphereGeometry(0.12, 22, 16), aluminium);
  belly.scale.y = 0.85;
  const spout = addMesh(kettle, cylinder(0.016, 0.03, 0.17), aluminium, [0.15, 0.04, 0]);
  spout.rotation.z = -0.9;
  addMesh(kettle, new T.TorusGeometry(0.09, 0.01, 8, 22, Math.PI), iron, [0, 0.09, 0]);
}

function addCookingTable(scene: T.Scene, { tin, steel, iron }: Surfaces) {
  addMesh(scene, box(2.4, 0.06, 0.85), tin, [0, 0.92, 1.52]);
  addMesh(scene, box(2.25, 0.05, 0.7), steel, [0, 0.3, 1.52]);
  for (const x of [-1.12, 1.12]) {
    for (const z of [1.15, 1.9]) addMesh(scene, box(0.05, 0.92, 0.05), steel, [x, 0.46, z]);
  }
  const vessels = [
    { x: -0.7, z: 1.4, radius: 0.17, height: 0.3, shelf: 0.95 },
    { x: -0.3, z: 1.65, radius: 0.12, height: 0.17, shelf: 0.95 },
    { x: 0.55, z: 1.5, radius: 0.2, height: 0.2, shelf: 0.33 },
    { x: -0.5, z: 1.5, radius: 0.22, height: 0.28, shelf: 0.33 },
  ];
  for (const { x, z, radius, height, shelf } of vessels) {
    addMesh(scene, cylinder(radius, radius * 0.9, height, 24), surface(0x8b8a84, 0.35, 0.85), [
      x,
      shelf + height / 2,
      z,
    ]);
  }
  addKettle(scene, iron);
  for (let i = 0; i < 7; i++) {
    const row = i > 3 ? 1 : 0;
    addMesh(scene, cylinder(0.032, 0.026, 0.09, 14), surface(0xa9c2b4, 0.15, 0.1), [
      0.72 + (i % 4) * 0.09,
      1,
      1.35 + row * 0.1,
    ]);
  }
}

function addEatingTable(scene: T.Scene, { walnut }: Surfaces) {
  addTurnedMesh(
    scene,
    box(1.2, 0.05, 0.8),
    surface(0x6e3f27, 0.6),
    [3.12, 0.76, 3.92],
    [0, 0.04, 0],
  );
  for (const x of [2.62, 3.62]) {
    for (const z of [3.6, 4.24]) addMesh(scene, box(0.06, 0.74, 0.06), walnut, [x, 0.37, z]);
  }
  const radio = new RoundedBoxGeometry(0.34, 0.2, 0.26, 3, 0.02);
  addMesh(scene, radio, surface(0x23282a, 0.5, 0.3), [3.3, 0.88, 3.95]);
}

function addStool(scene: T.Scene, { red, steel }: Surfaces, [x, y, z]: Triple, tipX = 0, tipZ = 0) {
  const stool = new T.Group();
  stool.position.set(x, y, z);
  stool.rotation.set(tipX, 0.6, tipZ);
  scene.add(stool);
  addMesh(stool, cylinder(0.17, 0.17, 0.035, 22), red, [0, 0.45, 0]);
  for (let i = 0; i < 4; i++) {
    const angle = i * 1.57 + 0.78;
    const leg = addMesh(stool, cylinder(0.012, 0.012, 0.47, 8), steel, [
      Math.cos(angle) * 0.14,
      0.22,
      Math.sin(angle) * 0.14,
    ]);
    leg.rotation.set(Math.sin(angle) * 0.16, 0, -Math.cos(angle) * 0.16);
  }
}

function addShelves(scene: T.Scene, { walnut, red, teal, tin }: Surfaces, random: Random) {
  for (const y of [1.5, 1.95]) {
    addMesh(scene, box(0.26, 0.04, 2.2), walnut, [-3.95, y, 3.6]);
    for (let i = 0; i < 9; i++) {
      const jar = cylinder(0.055, 0.055, between(random, 0.14, 0.24), 14);
      const paints = [red, teal, surface(0xb08a3a, 0.5), tin];
      addMesh(scene, jar, paints[i % 4], [-3.95, y + 0.12, 2.65 + i * 0.23]);
    }
  }
}

function addLitter(scene: T.Scene, { walnut, paper }: Surfaces, random: Random) {
  for (let i = 0; i < 90; i++) {
    const scrap = addTurnedMesh(
      scene,
      box(between(random, 0.02, 0.16), between(random, 0.01, 0.03), between(random, 0.02, 0.05)),
      i % 3 ? walnut : paper,
      [between(random, -3.8, 3.8), 0.015, between(random, -4, 5.2)],
      [between(random, -0.2, 0.2), random() * 6, between(random, -0.2, 0.2)],
    );
    scrap.castShadow = false;
  }
}

// Marigolds strung in four loops over the front window.
function addGarland(scene: T.Scene) {
  const orange = surface(0xc9761c, 0.9);
  const rust = surface(0x8a2f16, 0.9);
  const flowers = 16;
  for (let loop = 0; loop < 4; loop++) {
    for (let i = 0; i <= flowers; i++) {
      const along = i / flowers;
      addMesh(scene, new T.IcosahedronGeometry(0.03, 1), i % 3 ? orange : rust, [
        -2.5 + (loop + along) * 0.84,
        2.47 - Math.sin(along * Math.PI) * 0.15,
        -4.23,
      ]);
    }
  }
}

export function addFurniture(scene: T.Scene, surfaces: Surfaces, random: Random) {
  addCounter(scene, surfaces);
  addCookingTable(scene, surfaces);
  addEatingTable(scene, surfaces);
  addStool(scene, surfaces, [-3.6, 0, 1.1]);
  addStool(scene, surfaces, [-3.55, 0.17, 2.3], 1.45, 0.3);
  addStool(scene, surfaces, [3.7, 0, 2.9]);
  addShelves(scene, surfaces, random);
  addLitter(scene, surfaces, random);
  addGarland(scene);
}
