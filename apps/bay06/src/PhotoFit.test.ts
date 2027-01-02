import { expect, it } from 'vitest';
import * as T from 'three';
import { applyPhotoFit } from './PhotoFit';
import { carById } from './model';
import { decodeRig } from './Rig.test-utils';
import { bindRig } from './vehicle';
import { fitWindows } from './WindowFit';

it('preserves panel indices, source meshes and wheel transforms under a shared displacement', () => {
  const scene = new T.Group();
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, 0.5, 0.4, 0, 1, 0.8], 3));
  g.setAttribute('normal', new T.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
  g.setIndex([0, 1, 2]);
  const wheel = new T.Group();
  wheel.name = 'wheel_fl';
  const a = new T.Mesh(g),
    b = new T.Mesh(g),
    hub = new T.Mesh(g);
  a.position.y = b.position.y = 0.5;
  wheel.add(hub);
  scene.add(a, b, wheel);
  const space = { length: 4, width: 1.6, height: 1.5, floor: 0.5 };
  const offsets = [0, 0, 0, 0.04, 0, 0, 0, 0, 0, 0, -0.02, 0, 0, 0];
  applyPhotoFit(scene, { space, offsets });
  expect(hub.geometry).toBe(g);
  expect(g.attributes.position.getY(2)).toBe(1);
  expect(a.geometry.index!.array).toEqual(g.index!.array);
  expect(a.geometry.attributes.position.array).toEqual(b.geometry.attributes.position.array);
  const pos = a.geometry.attributes.position;
  expect(pos.getY(0)).toBe(0);
  expect(pos.getY(1)).toBeCloseTo(0.52, 6);
  expect(pos.getZ(1)).toBeCloseTo(0.395, 6);
  expect(pos.getZ(2)).toBeCloseTo(0.78, 6);
  expect(pos.getY(2)).toBeCloseTo(1.04, 6);
  expect(() => applyPhotoFit(scene, { space, offsets: [...offsets, 0] })).toThrow();
  expect(() => applyPhotoFit(scene, { space, offsets: offsets.map(() => 0.061) })).toThrow();
});

it('uses paired side openings only on reviewed four-door bodies', () => {
  for (const id of ['lada2111standard', 'volv240classic', 'volkpassatb3', 'pors911rwb']) {
    const body = decodeRig(id);
    bindRig(body, id);
    const { rails } = fitWindows(body, carById(id));
    if (id === 'pors911rwb') {
      expect(rails).toBeUndefined();
      continue;
    }
    expect(rails, id).toBeDefined();
    const { doors, belt } = rails!;
    expect(doors.x).toBeLessThan(-0.48);
    expect(doors.y).toBeGreaterThan(0.05);
    expect(doors.z).toBeGreaterThan(0.84);
    expect(rails!.returnX).toBeLessThan(
      body.getObjectByName('wheel_rl')!.position.x - carById(id).arch,
    );
    if (id === 'volkpassatb3') expect(doors.z).toBeGreaterThan(1.07);
    expect(belt.z).toBeGreaterThan(doors.z);
    expect(doors.w).toBeGreaterThan(carById(id).arch);
    expect(belt.y).toBeGreaterThan(belt.x);
  }
});
