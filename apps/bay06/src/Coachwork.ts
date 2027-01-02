import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { panelMap, type Skin } from './IntakeFit';
import type { Car } from './model';

// The ZL1 import has one blank fascia. Stock inserts use its measured
// perimeter and are dropped independently as replacement slots take over.
export function dressCoupe(body: T.Group, car: Car) {
  if (car.model !== 'checamarozl1') return;
  const panels: Skin[] = [];
  body.traverseVisible((o) => {
    if (o instanceof T.Mesh && o.name.startsWith('body') && o.geometry.attributes.localCar)
      panels.push({ position: o.geometry.attributes.localCar, index: o.geometry.index });
  });
  if (!panels.length) return;
  const trim = new T.MeshStandardMaterial({ color: 0x121419, metalness: 0.34, roughness: 0.42 });
  const alloy = new T.MeshStandardMaterial({ color: 0x75818c, metalness: 0.91, roughness: 0.28 });
  const paint = new T.MeshPhysicalMaterial({
    color: car.Doors || car.paint,
    metalness: 0.45,
    roughness: 0.24,
    clearcoat: 1,
  });
  function add(name: string, o: T.Mesh) {
    o.name = name;
    o.userData.tab = 'Body';
    o.castShadow = true;
    o.receiveShadow = true;
    body.add(o);
    return o;
  }
  if (car.grilleStyle === 'Stock' && car.frontBumper === 'Stock') {
    // A narrow six-sided fin carries its own depth and casts into the duct.
    const shape = new T.Shape(),
      hole = new T.Path();
    for (let i = 0; i <= 6; i++) {
      const a = (i * Math.PI) / 3;
      const method = i ? 'lineTo' : 'moveTo';
      shape[method](Math.cos(a) * 0.0235, Math.sin(a) * 0.015);
      hole[method](Math.cos(-a) * 0.0203, Math.sin(-a) * 0.0117);
    }
    shape.holes.push(hole);
    const geometry = new T.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
    geometry.rotateY(-Math.PI / 2);
    const cells: T.Matrix4[] = [];
    for (let col = -16; col <= 16; col++) {
      const z = col * 0.035;
      for (let row = 0; row < 10; row++) {
        const y = 0.262 + row * 0.029 + (col % 2 === 0 ? 0 : 0.0145);
        if (y > 0.543 || Math.abs(z) > 0.585 - 0.2 * (y - 0.26)) continue;
        const x = 2.252 - 0.34 * z * z + 0.176 * (y - 0.26);
        const m = new T.Matrix4().makeRotationY(Math.atan(0.68 * z));
        m.setPosition(-x, y, z);
        cells.push(m);
      }
    }
    const mesh = new T.InstancedMesh(geometry, trim, cells.length);
    cells.forEach((m, i) => mesh.setMatrixAt(i, m));
    add('Lower grille mesh', mesh);
    const backing = new T.PlaneGeometry(1, 1, 36, 8);
    const points = backing.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const y = 0.398 + points.getY(i) * 0.31;
      const z = points.getX(i) * 2 * (0.591 - 0.2 * (y - 0.26));
      points.setXYZ(i, -(2.249 - 0.34 * z * z + 0.176 * (y - 0.26)), y, z);
    }
    backing.computeVertexNormals();
    add(
      'Grille shroud',
      new T.Mesh(backing, new T.MeshStandardMaterial({ color: 0x08090a, roughness: 0.94 })),
    );
    // Lift the insert out of the low-poly backing. The original grille
    // forms a shallow V between the two lamp pockets.
    const insert = new T.PlaneGeometry(1, 1, 24, 3);
    const q = insert.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const z = q.getX(i) * 0.738;
      const y = 0.684 + q.getY(i) * 0.071 + 0.042 * Math.abs(z);
      q.setXYZ(i, -2.318 + 0.253 * Math.abs(z), y, z);
    }
    insert.computeVertexNormals();
    add('Upper grille insert', new T.Mesh(insert, trim));
    for (let i = 0; i < 3; i++)
      for (const side of [-1, 1]) {
        const start = new T.Vector3(-2.324, 0.66 + i * 0.024, 0);
        const delta = new T.Vector3(0.253, 0.042, side).multiplyScalar(0.358);
        const blade = add(
          'Upper grille vane',
          new T.Mesh(
            new RoundedBoxGeometry(0.015, 0.008, delta.length(), 2, 0.002),
            i === 1 ? alloy : trim,
          ),
        );
        blade.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), delta.clone().normalize());
        blade.position.copy(start).addScaledVector(delta, 0.5);
      }
  }
  if (car.frontBumper === 'Stock') {
    // Fit both small brake ducts to the actual raked bumper. Keep the
    // upper section clear for the independently adjustable fog lamps.
    for (const side of [-1, 1]) {
      const vent = add(
        'Brake air duct',
        new T.Mesh(new RoundedBoxGeometry(0.014, 0.05, 0.147, 2, 0.005), trim),
      );
      vent.position.set(-2.086, 0.318, side * 0.736);
      vent.rotation.y = side * 0.451;
      for (const dy of [-0.011, 0.011]) {
        const fin = add(
          'Duct vane',
          new T.Mesh(new RoundedBoxGeometry(0.012, 0.005, 0.141, 2, 0.002), trim),
        );
        fin.rotation.y = vent.rotation.y;
        fin.position.copy(vent.position);
        fin.position.y += dy;
        fin.translateX(-0.01);
      }
    }
  }
  if (car.rearBumper === 'Stock' && car.exhaustStyle === 'Stock') {
    for (const side of [-1, 1])
      for (const dz of [-0.052, 0.052]) {
        const z = side * (0.676 + dz);
        const rim = add(
          'Rolled outlet',
          new T.Mesh(new T.CylinderGeometry(0.049, 0.049, 0.139, 36, 1, true), alloy),
        );
        rim.rotation.z = -Math.PI / 2;
        rim.position.set(2.211, 0.341, z);
        const pipe = add(
          'Outlet bore',
          new T.Mesh(new T.CylinderGeometry(0.044, 0.044, 0.128, 36), trim),
        );
        pipe.rotation.z = -Math.PI / 2;
        pipe.position.set(2.21, 0.341, z);
      }
  }
  for (const side of [-1, 1]) {
    const depth = panelMap(panels, 4.83, 0.955, 1.342, side);
    const z = depth(0.559, 0.834);
    if (!z) continue;
    const handle = add(
      'Recessed door handle',
      new T.Mesh(new RoundedBoxGeometry(0.185, 0.039, 0.046, 3, 0.018), trim),
    );
    handle.position.set(0.559, 0.834, side * (z - 0.012));
    const pull = add(
      'Door pull',
      new T.Mesh(new RoundedBoxGeometry(0.146, 0.026, 0.036, 3, 0.013), paint),
    );
    pull.position.set(0.555, 0.839, side * (z + 0.001));
    const next = depth(0.656, 0.834);
    handle.rotation.y = pull.rotation.y = next ? -side * Math.atan2(next - z, 0.097) : 0;
  }
}
