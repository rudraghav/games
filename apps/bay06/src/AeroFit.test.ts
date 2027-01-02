import { expect, it } from 'vitest';
import * as T from 'three';
import { buildAero } from './Aero';
import { factory } from './model';
import { clip, isStockSurface } from './Replace';
import { decodeRig } from './Rig.test-utils';
import { sillRim } from './SillFit';
import { shapeBody } from './Surface';

it('clips a long stock quad at the rising skirt edge and discards detached points', () => {
  const source = new T.PlaneGeometry(2, 1).translate(0, 0.5, 0.8);
  const p = source.attributes.position;
  source.setAttribute('localCar', p.clone());
  const cut = clip(source, p, [
    {
      part: 'skirtStyle',
      low: [-1.01, -0.1, 0.7],
      high: [1.01, 0.2, 0.9],
      rimAxis: 0,
      rim: [
        { along: -1, y: 0.2 },
        { along: 0, y: 0.5 },
        { along: 1, y: 0.2 },
      ],
    },
  ]);
  expect(cut.removed).toBe(2);
  const remaining = cut.geometry!;
  const { position, localCar, uv } = remaining.attributes;
  expect(position.count).toBe(new Set(remaining.index!.array).size);
  expect(localCar.array).toEqual(position.array);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i);
    expect(y + 1e-6).toBeGreaterThanOrEqual(0.5 - 0.3 * Math.abs(x));
    expect(uv.getX(i)).toBeCloseTo((x + 1) / 2);
    expect(uv.getY(i)).toBeCloseTo(y);
  }
  const panel = new T.Mesh(remaining, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const hit = (y: number) =>
    new T.Raycaster(new T.Vector3(0.02, y, 1), new T.Vector3(0, 0, -1)).intersectObject(panel)
      .length;
  expect(hit(0.45)).toBe(0);
  expect(hit(0.55)).toBe(1);
  source.computeBoundingBox();
  remaining.computeBoundingBox();
  expect(source.boundingBox!.min.y).toBe(0);
  expect(remaining.boundingBox!.min.y).toBeCloseTo(0.2);
});

it('does not extend a sill cut through an opening or on one isolated support', () => {
  const face = (u: number): [number, number, number] => [2 * u - 1, 0.345, 0.905];
  expect(sillRim(face, (x) => (x === 0 ? 0.9 : 0), 0.24)).toBeUndefined();
  expect(sillRim(face, () => 0.67, 0.24)).toBeUndefined();
  const rim = sillRim(face, (x) => (Math.abs(x) < 0.1 ? 0 : 0.9), 0.24)!;
  expect(rim.filter((p) => Math.abs(p.along) < 0.2).every((p) => p.y === 0.24)).toBe(true);
  expect(Math.max(...rim.map((p) => p.y))).toBeCloseTo(0.332);
});

it.each(['lexulfastandard', 'pors911rwb', 'nissskyliner32gt-r', 'toycorollae90'])(
  '%s seats both bumper returns on retained metal and cuts both skirt contours',
  (model) => {
    const original = decodeRig(model);
    const car = factory(model);
    const body = original.clone();
    shapeBody(body, model, car.bodySurface);
    const uncut = body.clone();
    uncut.updateWorldMatrix(true, true);
    const axles = ['wheel_fl', 'wheel_rl'].map((name) => body.getObjectByName(name)!.position.x);
    const fit = buildAero(
      body,
      { ...car, frontBumper: 'Circuit', rearBumper: 'GT', skirtStyle: 'Vented' },
      axles,
    )!;
    const sills = fit.cuts!.filter((c) => c.part === 'skirtStyle');
    expect(sills).toHaveLength(2);
    for (const cut of sills) {
      expect(cut.rimAxis).toBe(0);
      // Between the old rectangular cutoff and the new seam there must
      // be a real hit on the donor that disappears on the fitted shell.
      const side = Math.sign(cut.low[2]);
      const outer = side > 0 ? cut.high[2] : cut.low[2];
      const stockHit = (hit: T.Intersection) =>
        hit.object.visible && isStockSurface(hit.object.name);
      const cleared = cut.rim!.some((p, i, rim) => {
        if (!i) return false;
        const x = (p.along + rim[i - 1].along) / 2;
        const top = (p.y + rim[i - 1].y) / 2;
        if (top <= cut.high[1] + 0.003 || x <= cut.low[0] || x >= cut.high[0]) return false;
        const probe = new T.Raycaster(
          new T.Vector3(x, (top + cut.high[1]) / 2, outer),
          new T.Vector3(0, 0, -side),
          0,
          cut.high[2] - cut.low[2] - 0.0003,
        );
        return (
          probe.intersectObject(uncut).some(stockHit) && !probe.intersectObject(body).some(stockHit)
        );
      });
      expect(cleared).toBe(true);
    }
    const panel = body.getObjectByName('aero_bumper') as T.Mesh;
    const p = panel.geometry.attributes.position;
    const metal: T.Mesh[] = [];
    body.traverseVisible((m) => {
      if (m instanceof T.Mesh && isStockSurface(m.name)) metal.push(m);
    });
    expect(metal.some((m) => m.userData.removedTriangles > 0)).toBe(true);
    const ray = new T.Raycaster();
    for (const part of ['frontBumper', 'rearBumper']) {
      const direction = part === 'frontBumper' ? -1 : 1;
      const range = panel.userData.partRanges.find((r: { part: string }) => r.part === part);
      // Each return has four rows at 81 stations. The upper return
      // follows the lower one. Seats share the rim's Y and Z.
      const top = panel.geometry.index!.getX(range.first * 3) + 4 * 81;
      let seated = 0;
      for (let i = top; i < top + 81; i++) {
        const j = i + 81;
        if (p.getY(i) !== p.getY(j) || p.getZ(i) !== p.getZ(j)) continue;
        const point = new T.Vector3().fromBufferAttribute(p, j);
        const setback = direction * (p.getX(i) - point.x);
        expect(setback).toBeGreaterThan(0);
        expect(setback).toBeLessThanOrEqual(0.040001);
        ray.set(
          point.clone().add(new T.Vector3(direction * 0.045, 0, 0)),
          new T.Vector3(-direction, 0, 0),
        );
        ray.far = 0.046;
        expect(
          ray.intersectObjects(metal, false).some((h) => h.point.distanceTo(point) < 0.0001),
        ).toBe(true);
        seated++;
      }
      expect(seated).toBeGreaterThan(25);
    }
    expect(original.getObjectByName('aero_bumper')).toBeUndefined();
    original.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    body.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
  },
);
