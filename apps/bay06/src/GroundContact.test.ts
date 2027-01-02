import { expect, it } from 'vitest';
import * as T from 'three';
import { groundContact } from './GroundContact';

function panel(length: number, width: number, y: number, x = 0, z = 0) {
  const part = new T.Mesh(new T.BoxGeometry(length, 0.04, width), new T.MeshBasicMaterial());
  part.position.set(x, y + 0.02, z);
  return part;
}

function measure(body: T.Object3D) {
  const patch = groundContact(body, 4.6, 2);
  const { width, height } = patch.geometry.parameters;
  const tex = patch.material.map! as T.DataTexture;
  const { data, width: columns, height: rows } = tex.image;
  if (!(data instanceof Uint8Array)) throw new Error('Expected a contact texture.');
  function at(x: number, z: number) {
    const u = Math.floor((0.5 + x / width) * columns);
    const v = Math.floor((0.5 - z / height) * rows);
    return data![4 * (v * columns + u) + 3];
  }
  return { at, patch, data, columns, rows };
}

it('keeps the broad front, narrow rear and flat edges of a stepped chassis', () => {
  const body = new T.Group();
  body.add(panel(2, 1.82, 0.1, -1), panel(2, 0.62, 0.1, 1));
  const { at, columns, rows, patch } = measure(body);
  expect(at(-1.45, 0.65)).toBeGreaterThan(170);
  expect(at(1.45, 0.65)).toBeLessThan(30);
  expect(at(1.45, 0)).toBeGreaterThan(160);
  expect(at(-1, 0.93)).toBeGreaterThan(at(-1, 1.25));
  expect(at(-1, 1.5)).toBe(0);
  expect(columns * rows).toBeLessThanOrEqual(192 * 128);
  expect(patch.userData.groundPatch).toBe(true);
  expect(patch.material.depthWrite).toBe(false);
  expect(patch.position.y).toBeCloseTo(0.007);
});

it('reacts to ride height, independent of the parked position, angle and trim scale', () => {
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  body.add(panel(4, 1.8, 0.12));
  const low = measure(body);
  root.position.set(2, -0.046, 3);
  root.rotation.y = 1.1;
  root.scale.set(1.04, 0.96, 1.07);
  expect(measure(body).at(0, 0)).toBeCloseTo(low.at(0, 0), 0);
  body.position.y += 0.35;
  const high = measure(body);
  expect(high.at(0, 0)).toBeGreaterThan(50);
  expect(high.at(0, 0)).toBeLessThan(low.at(0, 0) * 0.6);
  expect(high.at(0, 1.05) / high.at(0, 0)).toBeGreaterThanOrEqual(low.at(0, 1.05) / low.at(0, 0));
});

it('bridges open-bottom shells and leaves the independent tyre patches alone', () => {
  const body = new T.Group();
  for (const z of [-0.7, 0.7]) body.add(panel(3.4, 0.005, 0.2, 0, z));
  const clean = measure(body);
  expect(clean.at(0, 0)).toBeGreaterThan(165);
  const glass = panel(4.4, 2, 0.01),
    hidden = panel(4.4, 2, 0.01);
  glass.material.transparent = true;
  hidden.visible = false;
  const wheel = new T.Group();
  wheel.name = 'wheel_fl';
  wheel.add(panel(0.8, 0.4, 0, -1.1, 0.95));
  body.add(wheel, glass, hidden, panel(4, 2, 1.6), clean.patch);
  expect(Buffer.compare(measure(body).data, clean.data)).toBe(0);
});

it('projects instanced non-indexed parts with the correct lateral orientation', () => {
  const part = new T.InstancedMesh(
    new T.BoxGeometry(1, 0.03, 0.55).toNonIndexed(),
    new T.MeshBasicMaterial(),
    2,
  );
  part.setMatrixAt(0, new T.Matrix4().makeTranslation(-1.2, 0.08, 0.6));
  part.setMatrixAt(1, new T.Matrix4().makeTranslation(1.2, 0.19, -0.6));
  const body = new T.Group().add(part);
  const { at } = measure(body);
  expect(at(-1.2, 0.6)).toBeGreaterThan(160);
  expect(at(1.2, -0.6)).toBeGreaterThan(135);
  expect(at(-1.2, -0.6)).toBe(0);
  expect(at(0, 0)).toBe(0);
});
