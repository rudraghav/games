import { expect, it } from 'vitest';
import * as T from 'three';
import { aeroOptions, buildAero } from './Aero';
import { factory } from './model';
import { clip, isStockSurface, type Replacement } from './Replace';
import { decodeRig } from './Rig.test-utils';
import { sillRim } from './SillFit';
import { shapeBody } from './Surface';
import { bindRig, preparePanels } from './vehicle';
import { utilityBumper } from './UtilitySeats';
import { formulaSeats } from './FormulaSeats';
import { tailSeats } from './FormulaTail';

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

// Probe the additional metal removed above the old rectangular cutoff.
function checkStockCut(
  cut: Replacement['cuts'][number],
  donor: T.Group,
  body: T.Group,
  minimum = 0.001,
) {
  const side = cut.rimAxis === 0;
  const axis = side ? 2 : 0;
  const sign = Math.sign(cut.high[axis]);
  const outer = sign > 0 ? cut.high[axis] : cut.low[axis];
  const hit = (i: T.Intersection) => i.object.visible && isStockSurface(i.object.name);
  const good = cut.rim!.some((p, i, arr) => {
    if (!i) return false;
    const along = (p.along + arr[i - 1].along) / 2,
      top = (p.y + arr[i - 1].y) / 2;
    if (top < cut.high[1] + minimum || along < cut.low[2 - axis] || along > cut.high[2 - axis])
      return false;
    const ray = new T.Raycaster(
      new T.Vector3(side ? along : outer, (top + cut.high[1]) / 2, side ? outer : along),
      new T.Vector3(side ? 0 : -sign, 0, side ? -sign : 0),
      0,
      cut.high[axis] - cut.low[axis] - 0.0002,
    );
    return ray.intersectObject(donor).some(hit) && !ray.intersectObject(body).some(hit);
  });
  expect(good).toBe(true);
}

it.each([
  ['audr8lmsgt3', 'skirtStyle'],
  ['rbrb19', 'skirtStyle'],
  ['fordgt40mk2', 'skirtStyle'],
  ['bmwm3e36', 'rearBumper'],
  ['bmwm6e63', 'rearBumper'],
  ['rangerxp', 'frontBumper'],
  ['cheblazerk5', 'frontBumper'],
  ['r34', 'frontBumper'],
  ['r34', 'rearBumper'],
  ['lotusseven', 'frontBumper'],
  ['scsmart16', 'rearBumper'],
  ['zil130', 'skirtStyle'],
  ['lola05study', 'skirtStyle'],
  ['porterbox', 'skirtStyle'],
] as const)('%s removes original metal above the former flat %s cut', (model, part) => {
  const source = decodeRig(model);
  bindRig(source, model);
  const body = source.clone();
  const c = {
    ...factory(model),
    [part]: part === 'skirtStyle' ? 'Vented' : part === 'rearBumper' ? 'GT' : 'Circuit',
  };
  preparePanels(body, c);
  const axles = ['wheel_fl', 'wheel_rl'].map((n) => body.getObjectByName(n)!.position.x);
  const donor = body.clone();
  donor.updateMatrixWorld(true);
  const fit = buildAero(body, c, axles);
  body.updateMatrixWorld(true);
  const cuts = fit!.cuts!.filter((x) => x.part === part);
  expect(cuts.length).toBe(part === 'skirtStyle' ? 2 : 1);
  for (const cut of cuts) checkStockCut(cut, donor, body);
  body.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose();
  });
  source.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose();
  });
});

it.each(['p930', 'lamdiablosv'])(
  '%s removes both projecting guards or the complete apron and seats the return on stock metal',
  (model) => {
    const source = decodeRig(model);
    bindRig(source, model);
    const body = source.clone();
    const c = { ...factory(model), rearBumper: 'GT' } as const;
    preparePanels(body, c);
    const donor = body.clone();
    donor.updateMatrixWorld(true);
    const axles = ['wheel_fl', 'wheel_rl'].map((n) => body.getObjectByName(n)!.position.x);
    const fit = buildAero(body, c, axles)!;
    body.updateMatrixWorld(true);
    const turbo = model === 'p930';
    if (turbo) {
      const caps = fit.cuts!.filter((q) => q.part === 'rearBumper' && q.rim);
      expect(caps).toHaveLength(2);
      for (const cut of caps) {
        expect(Math.max(...cut.rim!.map((r) => r.y))).toBeLessThanOrEqual(0.483);
        checkStockCut(cut, donor, body);
      }
      const tips = (node: T.Group) => {
        const mesh = node.getObjectByName('trim_0') as T.Mesh;
        const { position } = mesh.geometry.attributes;
        const vertices = new Set(mesh.geometry.index!.array);
        let count = 0;
        for (const i of vertices) {
          const p = new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
          if (p.x > 1.99 && p.y > 0.479 && p.y < 0.483) count++;
        }
        return count;
      };
      expect(tips(donor)).toBeGreaterThan(10);
      expect(tips(body)).toBe(0);
      expect(tips(source)).toBe(tips(donor));
    } else {
      expect(body.getObjectByName('body_bumper_rear')!.visible).toBe(false);
      expect(source.getObjectByName('body_bumper_rear')!.visible).toBe(true);
    }
    const metal: T.Mesh[] = [];
    body.traverseVisible((m) => {
      if (m instanceof T.Mesh && isStockSurface(m.name)) metal.push(m);
    });
    const panel = body.getObjectByName('aero_bumper') as T.Mesh;
    const p = panel.geometry.attributes.position;
    const contacts = new Set<number>();
    // A real return reaches the surviving shelf on the second inward
    // fold. Count distinct transverse stations on each side of the car.
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j);
      if (x < 1.55 || x > (turbo ? 2 : 2.09) || y < 0.483 || y > 0.4881 || contacts.has(z))
        continue;
      const ray = new T.Raycaster(
        new T.Vector3(x + 0.0001, y, z),
        new T.Vector3(-1, 0, 0),
        0,
        0.0002,
      );
      if (ray.intersectObjects(metal, false).length) contacts.add(z);
    }
    for (const side of [-1, 1])
      expect([...contacts].filter((z) => z * side > 0).length).toBeGreaterThanOrEqual(
        turbo ? 29 : 38,
      );
    for (const group of [source, body])
      group.traverse((m) => {
        if (m instanceof T.Mesh) m.geometry.dispose();
      });
  },
);

it.each(['merw14study', 'merw196', 'fordmodeltspeedster'])(
  '%s follows both upright walls away from the flared wheel guards',
  (model) => {
    const source = decodeRig(model);
    bindRig(source, model);
    const body = source.clone();
    const c = { ...factory(model), skirtStyle: 'Vented' } as const;
    preparePanels(body, c);
    const donor = body.clone();
    donor.updateMatrixWorld(true);
    const fit = buildAero(
      body,
      c,
      ['wheel_fl', 'wheel_rl'].map((n) => body.getObjectByName(n)!.position.x),
    );
    body.updateMatrixWorld(true);
    for (const side of [-1, 1]) {
      const cuts = fit!.cuts!.filter(
        (q) => q.rim && q.part === 'skirtStyle' && Math.sign(q.low[2]) === side,
      );
      expect(cuts.length).toBeGreaterThan(0);
      for (const cut of cuts) {
        expect(cut.high[2] - cut.low[2]).toBeLessThan(0.15);
        checkStockCut(cut, donor, body);
      }
    }
    for (const group of [source, body])
      group.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
  },
);

const raisedFloors = ['alpa522', 'lola05study', 'renars19f1', 'mclamcl36gulf'];
it.each(['rbrb19', 'ferf2001f1', 'astonamr23', ...raisedFloors])(
  '%s fits front supports to the nose and leaves the gearbox intact',
  (model) => {
    const source = decodeRig(model);
    bindRig(source, model);
    const body = source.clone();
    const c = { ...factory(model), frontBumper: 'Circuit', rearBumper: 'GT' } as const;
    const { wingFaces } = preparePanels(body, c);
    expect(wingFaces).toBeGreaterThan(0);
    const donor = body.clone();
    donor.updateMatrixWorld(true);
    const fit = buildAero(
      body,
      c,
      ['wheel_fl', 'wheel_rl'].map((n) => body.getObjectByName(n)!.position.x),
      wingFaces,
    );
    body.updateMatrixWorld(true);
    const stock = (group: T.Group) => {
      const meshes: T.Mesh[] = [];
      group.traverseVisible((m) => {
        if (m instanceof T.Mesh && isStockSurface(m.name)) meshes.push(m);
      });
      return meshes;
    };
    const before = stock(donor),
      after = stock(body);
    const [start, entry, , span, ceiling, spine] = tailSeats[model]!;
    const { postX, postY, postZ } = formulaSeats[model]!;
    const p = (body.getObjectByName('aero_aero') as T.Mesh).geometry.attributes.position;
    const ray = (x: number, y: number, z: number, length: number) =>
      new T.Raycaster(new T.Vector3(x, y, z), new T.Vector3(0, 1, 0), 0, length);
    for (const side of [-1, 1]) {
      let nose = false,
        floor = false;
      for (let i = 0; i < p.count && (!nose || !floor); i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (side * z < 0) continue;
        const byPost =
          Math.abs(x - postX) < 0.038 &&
          Math.abs(side * z - postZ) < 0.022 &&
          Math.abs(y - postY) < 0.03;
        const byLip =
          Math.abs(x - start) < 1e-5 &&
          side * z > spine &&
          side * z < span &&
          (raisedFloors.includes(model) ? y > entry + 0.015 : Math.abs(y - entry) > 1e-4);
        if ((nose || !byPost) && (floor || !byLip)) continue;
        if (
          !ray(x, y - 0.001, z, 0.002)
            .intersectObjects(after, false)
            .some((h) => Math.abs(h.point.y - y) < 0.0001)
        )
          continue;
        if (byPost) nose = true;
        if (byLip) floor = true;
      }
      expect(nose).toBe(true);
      const cuts = fit!.cuts!.filter(
        (q) => q.rim && q.part === 'rearBumper' && Math.sign(q.low[2]) === side,
      );
      // The F2001 has two thin vertical supports instead of a continuous entrance.
      if (model === 'ferf2001f1') {
        expect(cuts).toHaveLength(0);
        const web = body.getObjectByName('aero_trim')!;
        const across = (y: number) =>
          new T.Raycaster(
            new T.Vector3(start + 0.092, y, side * 0.16),
            new T.Vector3(0, 0, side),
            0,
            0.048,
          );
        const removed = across(ceiling - 0.005);
        expect(removed.intersectObjects(before, false).length).toBeGreaterThan(0);
        expect(removed.intersectObjects(after, false)).toHaveLength(0);
        expect(removed.intersectObject(web).length).toBeGreaterThan(0);
        const retained = across(ceiling + 0.001).intersectObjects(after, false);
        expect(retained.length).toBeGreaterThan(1);
        for (const hit of retained) {
          const lower = removed.intersectObject(web);
          expect(lower.some((q) => Math.abs(q.point.z - hit.point.z) < 0.0002)).toBe(true);
        }
        continue;
      }
      expect(floor).toBe(true);
      expect(cuts.length).toBeGreaterThan(0);
      for (const cut of cuts) {
        expect(Math.min(Math.abs(cut.low[2]), Math.abs(cut.high[2]))).toBeGreaterThan(spine);
        expect(cut.high[1]).toBeLessThanOrEqual(ceiling);
        if (raisedFloors.includes(model)) {
          for (const dx of [0, 0.016]) {
            const touches = new Set<number>();
            for (let j = p.count - 1; j >= 0 && touches.size < 2; j--) {
              const x = p.getX(j),
                y = p.getY(j),
                z = p.getZ(j);
              if (Math.abs(x - start - dx) > 1e-5 || z < cut.low[2] || z > cut.high[2]) continue;
              if (ray(x - 1e-6, y - 0.0001, z, 0.0002).intersectObjects(after, false).length)
                touches.add(z);
            }
            expect(touches.size).toBeGreaterThanOrEqual(2);
          }
        }
        expect(
          cut.rim!.some((q, i, row) => {
            if (!i) return false;
            const prev = row[i - 1];
            const r = ray(
              start + 0.027,
              cut.low[1],
              (q.along + prev.along) / 2,
              (q.y + prev.y) / 2 - cut.low[1] - 0.0001,
            );
            return (
              r.intersectObjects(before, false).length && !r.intersectObjects(after, false).length
            );
          }),
        ).toBe(true);
      }
    }
    for (const group of [source, body])
      group.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
  },
);

it('M23 seats every undertray on the gearbox without clipping the rear linkage', () => {
  const id = 'mclm23';
  const source = decodeRig(id);
  bindRig(source, id);
  const [start, entry] = tailSeats[id]!;
  for (const style of aeroOptions.rearBumper) {
    const c = { ...factory(id), rearBumper: style, diffuser: 75 };
    const body = source.clone();
    preparePanels(body, c);
    const engine = body.getObjectByName('trim_engine') as T.Mesh;
    const original = engine.geometry;
    const fit = buildAero(
      body,
      c,
      ['wheel_fl', 'wheel_rl'].map((n) => body.getObjectByName(n)!.position.x),
    );
    body.updateMatrixWorld(true);
    expect(fit!.cuts!.filter((q) => q.part === 'rearBumper')).toHaveLength(0);
    expect(engine.visible).toBe(true);
    expect(engine.geometry).toBe(original);
    const mount = body.getObjectByName('aero_trim') as T.Mesh;
    const tray = body.getObjectByName('aero_aero')!;
    for (const side of [-1, 1]) {
      const up = new T.Raycaster(
        new T.Vector3(start + 0.061, entry - 0.02, side * 0.048),
        new T.Vector3(0, 1, 0),
        0,
        0.05,
      );
      const contacts = up.intersectObject(mount);
      const deck = up.intersectObject(tray);
      expect(contacts.length).toBeGreaterThanOrEqual(2);
      expect(deck.length).toBeGreaterThanOrEqual(2);
      expect(contacts[0].point.y).toBeGreaterThan(deck[0].point.y);
      expect(contacts[0].point.y).toBeLessThan(deck.at(-1)!.point.y);
      expect(contacts.at(-1)!.point.y).toBeCloseTo(up.intersectObject(engine)[0].point.y, 5);
    }
  }
});

it.each(['rangerxp', 'rangerev'])(
  '%s anchors both carrier tubes to the frame, clear of the driveline',
  (id) => {
    const source = decodeRig(id);
    bindRig(source, id);
    const tube = utilityBumper(id, false)!.brace!;
    for (const style of aeroOptions.rearBumper) {
      if (style === 'Stock') continue;
      const body = source.clone();
      const c = { ...factory(id), rearBumper: style };
      preparePanels(body, c);
      const axles = ['wheel_fl', 'wheel_rl'].map((n) => body.getObjectByName(n)!.position.x);
      buildAero(body, c, axles);
      body.updateMatrixWorld(true);
      const frame = body.getObjectByName('trim_chassis')!;
      const guard = body.getObjectByName('aero_bumper')!;
      const driveline = body.getObjectByName('trim_driveline')!;
      const trim = body.getObjectByName('aero_trim') as T.Mesh;
      const p = trim.geometry.attributes.position;
      const points = Array.from({ length: p.count }, (_, j) =>
        new T.Vector3().fromBufferAttribute(p, j),
      );
      for (const side of [-1, 1])
        for (let i = 0; i < 12; i++) {
          const a = new T.Vector3(...tube(side, 0, i / 12)),
            b = new T.Vector3(...tube(side, 1, i / 12));
          expect([a, b].every((p) => points.some((q) => q.distanceTo(p) < 1e-6))).toBe(true);
          const length = a.distanceTo(b);
          const ray = new T.Raycaster(a, b.clone().sub(a).normalize(), 0, length);
          expect(ray.intersectObject(frame)[0]?.distance).toBeLessThan(0.006);
          expect(ray.intersectObject(guard)[0]?.distance).toBeGreaterThan(length - 0.016);
          expect(ray.intersectObject(driveline)).toHaveLength(0);
        }
    }
  },
);

it('anchors every ZIL rear guard to the crossmember without touching the lamp carrier', () => {
  const id = 'zil130';
  const source = decodeRig(id);
  bindRig(source, id);
  const brace = utilityBumper(id, false)!.brace!;
  for (const style of aeroOptions.rearBumper) {
    if (style === 'Stock') continue;
    const c = { ...factory(id), rearBumper: style };
    const body = source.clone();
    preparePanels(body, c);
    const axles = ['wheel_fl', 'wheel_rl'].map((n) => body.getObjectByName(n)!.position.x);
    const bar = body.getObjectByName('trim_rear') as T.Mesh;
    const before = bar.geometry;
    buildAero(body, c, axles);
    body.updateMatrixWorld(true);
    expect(bar.geometry).toBe(before);
    expect(bar.visible).toBe(true);
    const frame = body.getObjectByName('trim_chassis')!;
    const guard = body.getObjectByName('aero_bumper')!;
    const trim = body.getObjectByName('aero_trim') as T.Mesh;
    const p = trim.geometry.attributes.position;
    const points = Array.from({ length: p.count }, (_, j) =>
      new T.Vector3().fromBufferAttribute(p, j),
    );
    const attached = (a: T.Vector3, b: T.Vector3) => {
      const ray = new T.Raycaster(a, b.clone().sub(a).normalize(), 0, a.distanceTo(b));
      expect(ray.intersectObject(frame).length).toBeGreaterThan(0);
      expect(ray.intersectObject(guard).length).toBeGreaterThan(0);
      expect(ray.intersectObject(bar)).toHaveLength(0);
    };
    for (const side of [1, -1]) {
      for (let i = 0; i < 12; i++) {
        const a = new T.Vector3(...brace(side, 0, i / 12)),
          b = new T.Vector3(...brace(side, 1, i / 12));
        expect([a, b].every((p) => points.some((q) => q.distanceTo(p) < 1e-6))).toBe(true);
        attached(a, b);
      }
      // Check each new clamp plate independently of the central tube.
      for (const cheek of [-1, 1]) {
        const z = side * 0.32 + cheek * 0.02;
        const a = new T.Vector3(3.066, 0.772, z),
          b = new T.Vector3(3.157, 0.652, z);
        const midpoint = a.clone().lerp(b, 0.5);
        const probe = new T.Raycaster(
          midpoint.clone().add(new T.Vector3(0, 0, cheek * 0.03)),
          new T.Vector3(0, 0, -cheek),
          0,
          0.031,
        );
        expect(probe.intersectObject(trim)[0]?.point.distanceTo(midpoint)).toBeLessThan(0.0001);
        attached(a, b);
      }
    }
    body.traverse((o) => {
      if (o instanceof T.Mesh && o.name.startsWith('aero_')) o.geometry.dispose();
    });
  }
  source.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose();
  });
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
      checkStockCut(cut, uncut, body, 0.003);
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
