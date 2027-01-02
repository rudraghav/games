import { it, expect } from 'vitest';
import * as T from 'three';
import { buildAero } from './Aero';
import { decodeRig } from './Rig.test-utils';
import { shapeBody } from './Surface';
import { factory } from './model';
import { dressLfaBody } from './LfaBody';
import { partAt } from './PartFocus';
const model = 'lexulfastandard';

it.each([false, true])(
  'fits both LFA sides to the retained skin with replacement kit = %s',
  (kit) => {
    const body = decodeRig(model);
    const car = factory(model);
    car.Mirrors = '#a33f0c';
    if (kit) {
      car.frontBumper = 'Circuit';
      car.skirtStyle = 'Vented';
      car.hoodScoop = 'Extractor';
      car.bodySurface = 'Pressed';
    }
    shapeBody(body, model, car.bodySurface);
    const axles = ['wheel_fl', 'wheel_rl'].map((name) => body.getObjectByName(name)!.position.x);
    buildAero(body, car, axles);
    dressLfaBody(body, car);
    body.updateMatrixWorld(true);
    const part = (name: string) =>
      body.getObjectByName('lfa_' + name) as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
    const shell = body.getObjectByName('body_0')! as T.Mesh;
    const cap = part('mirror_caps');
    expect(cap.material.color.getHexString()).toBe('a33f0c');
    expect(cap.userData.panel).toBe('Mirrors');
    const shut = part('shuts');
    const tips = part('tailpipes');
    const cells = part('rear_grilles').geometry;
    cells.computeBoundingBox();
    expect(cells.boundingBox!.min.y).toBeLessThan(0.33);
    expect(cells.boundingBox!.max.y).toBeLessThan(0.794);
    expect(cells.boundingBox!.max.y).toBeGreaterThan(0.75);
    for (const [y, z] of [
      [0.361, -0.073],
      [0.361, 0.073],
      [0.254, 0],
    ]) {
      const probe = (dy: number) =>
        new T.Raycaster(new T.Vector3(2.5, y + dy, z + 0.001), new T.Vector3(-1, 0, 0), 0, 0.4);
      const mouth = probe(0.046).intersectObject(tips)[0];
      expect(partAt(mouth)).toBe('exhaustStyle');
      const centre = probe(0).intersectObject(body)[0];
      expect(centre.object.name).toBe('lfa_bores');
      expect(centre.distance - mouth.distance).toBeGreaterThan(0.034);
    }
    for (const side of [-1, 1]) {
      const hit = (mesh: T.Object3D, x: number, y: number) => {
        const ray = new T.Raycaster(new T.Vector3(x, y, side * 1.35), new T.Vector3(0, 0, -side));
        return ray.intersectObject(mesh)[0]?.distance;
      };
      const gap = hit(shell, -0.57, 0.594) - hit(shut, -0.57, 0.594);
      expect(gap).toBeCloseTo(0.00175, 4);
      const duct = hit(shell, 0.5, 0.43) - hit(part('ducts'), 0.5, 0.43);
      expect(duct).toBeCloseTo(0.0022, 3);
      expect(hit(cap, -0.285, 0.962)).toBeLessThan(0.31);
      expect(hit(part('mirror_seals'), -0.29, 0.853)).toBeLessThan(0.5);
      if (!kit)
        expect(hit(shell, -1.818, 0.519) - hit(part('marker'), -1.818, 0.519)).toBeCloseTo(
          0.005,
          3,
        );
    }
    if (kit) expect(part('marker')).toBeUndefined();
    const fins = part('vent_fins').geometry;
    fins.computeBoundingBox();
    if (kit) expect(fins.boundingBox!.min.x).toBeGreaterThan(0.8);
    else expect(fins.boundingBox!.min.x).toBeLessThan(-2.15);
    body.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o.name.startsWith('lfa_')) {
        const { index, attributes } = o.geometry,
          p = attributes.position;
        let longest = 0;
        // Reject triangles bridging the brake duct or spanning a deleted panel.
        const a = new T.Vector3(),
          b = new T.Vector3();
        for (let i = 0; i < index.count; i++) {
          a.fromBufferAttribute(p, index.getX(i));
          b.fromBufferAttribute(p, index.getX(i % 3 === 2 ? i - 2 : i + 1));
          longest = Math.max(longest, a.distanceTo(b));
        }
        expect(longest, o.name).toBeLessThan(o.name.includes('mirror') ? 0.07 : 0.045);
      }
      o.geometry.dispose();
      o.material.dispose();
    });
  },
);

it.each(['rearBumper', 'exhaustStyle', 'diffuser'])(
  'clears the factory outlets when %s changes',
  (slot) => {
    const body = decodeRig(model);
    const car = factory(model);
    if (slot === 'rearBumper') car.rearBumper = 'GT';
    if (slot === 'exhaustStyle') car.exhaustStyle = 'Quad';
    if (slot === 'diffuser') car.diffuser = 45;
    const axles = ['wheel_fl', 'wheel_rl'].map((name) => body.getObjectByName(name)!.position.x);
    buildAero(body, car, axles);
    dressLfaBody(body, car);
    for (const name of ['tailpipes', 'outlet_surround', 'bores'])
      expect(body.getObjectByName('lfa_' + name)).toBeUndefined();
    const vents = (body.getObjectByName('lfa_rear_grilles') as T.Mesh).geometry;
    vents.computeBoundingBox();
    if (slot !== 'diffuser') expect(vents.boundingBox!.min.y).toBeGreaterThan(0.44);
    expect(vents.boundingBox!.max.y).toBeGreaterThan(0.75);
    body.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  },
);
