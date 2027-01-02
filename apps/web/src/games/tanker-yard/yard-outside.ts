import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { addMesh, addTurnedMesh, cylinder, surface, type Random } from './yard-kit';
import { createDirt, createTankerHull, type Surfaces } from './yard-surfaces';

// The tanker that split open and soaked the yard.
function addTanker(scene: T.Scene, { iron, dark, teal }: Surfaces, hull: T.Material) {
  const tanker = new T.Group();
  tanker.position.set(-1.6, 1.35, -14.5);
  tanker.rotation.set(0, 0.22, -0.05);
  scene.add(tanker);
  const halves = [
    { x: -3.1, length: 4.4 },
    { x: 2.6, length: 3.6 },
  ];
  for (const { x, length } of halves) {
    const tank = addMesh(tanker, cylinder(1.35, 1.35, length, 32), hull, [x, 0, 0]);
    tank.rotation.z = Math.PI / 2;
    for (const along of [-0.45, 0, 0.45]) {
      const hoop = new T.TorusGeometry(1.37, 0.045, 8, 36);
      addMesh(tanker, hoop, iron, [x + along * length, 0, 0]).rotation.y = Math.PI / 2;
    }
  }
  const endCap = addMesh(tanker, new T.SphereGeometry(1.35, 26, 16), hull, [-5.3, 0, 0]);
  endCap.scale.x = 0.4;
  for (const x of [-4.4, -3.3, 3.2, 4.2]) {
    addMesh(tanker, new T.TorusGeometry(0.4, 0.17, 10, 22), dark, [x, -0.75, 1.25]);
  }
  addMesh(tanker, new RoundedBoxGeometry(2, 2.3, 2.1, 4, 0.2), teal, [5.8, 0.1, 0.1]);
}

function addParkedLorry(scene: T.Scene, { dark, teal }: Surfaces) {
  const load = new RoundedBoxGeometry(2.4, 2.6, 5.5, 4, 0.12);
  addMesh(scene, load, surface(0x5d3b22, 0.7), [13.5, 1.9, 1]);
  addMesh(scene, new RoundedBoxGeometry(2.3, 2.1, 1.8, 4, 0.2), teal, [13.5, 1.5, -3]);
  for (const z of [-3, 0, 2.6]) {
    addTurnedMesh(
      scene,
      new T.TorusGeometry(0.42, 0.18, 10, 22),
      dark,
      [12.3, 0.5, z],
      [0, Math.PI / 2, 0],
    );
  }
}

function addTyreStack(scene: T.Scene, { dark }: Surfaces) {
  for (let i = 0; i < 5; i++) {
    addTurnedMesh(
      scene,
      new T.TorusGeometry(0.42, 0.17, 10, 22),
      dark,
      [5.6 + (i % 2) * 0.1, 0.18 + i * 0.3, -10],
      [Math.PI / 2, 0, 0],
    );
  }
}

export function addLorryPark(scene: T.Scene, surfaces: Surfaces, random: Random) {
  addTurnedMesh(
    scene,
    new T.PlaneGeometry(90, 90),
    createDirt(random),
    [0, -0.04, 0],
    [-Math.PI / 2, 0, 0],
  );
  addTanker(scene, surfaces, createTankerHull(random));
  addParkedLorry(scene, surfaces);
  addTyreStack(scene, surfaces);
}
