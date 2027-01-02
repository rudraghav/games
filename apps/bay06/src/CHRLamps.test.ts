import * as T from 'three';
import { expect, it } from 'vitest';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';
import { factory } from './model';
import { sectionBank } from './LampSections';
import { buildOptics } from './Optics';

const id = 'toyc-hr';
function rig() {
  const body = decodeRig(id);
  bindRig(body, id);
  return body;
}

function visible(root: T.Object3D) {
  const meshes: T.Mesh[] = [];
  root.traverseVisible((o) => {
    if (o instanceof T.Mesh) meshes.push(o);
  });
  return meshes;
}

it('replaces the C-HR bulbs and mains while preserving both saw-tooth wing accents', () => {
  const source = rig(),
    body = source.clone();
  const main = sectionBank(source, id, 'front')!.lens;
  const stock = main.geometry;
  buildOptics(body, { ...factory(id), headlightStyle: 'Matrix LED' });
  const marker = body.getObjectByName('headlight_chr_marker') as T.Mesh;
  const edited = body.getObjectByName(main.name) as T.Mesh;
  expect(marker.visible).toBe(true);
  expect(edited.visible).toBe(false);
  expect(body.getObjectByName('headlight_6')?.visible).toBe(false);
  expect(body.getObjectByName('headlight_7')?.visible).toBe(true);
  expect(marker.geometry.index!.count).toBe(58 * 3);
  expect(edited.geometry.index!.count + marker.geometry.index!.count).toBe(stock.index!.count);
  const faces = (g: T.BufferGeometry) => {
    const result: string[] = [];
    for (let i = 0; i < g.index!.count; i += 3)
      result.push(
        [0, 1, 2]
          .map((j) =>
            new T.Vector3()
              .fromBufferAttribute(g.attributes.position, g.index!.getX(i + j))
              .toArray()
              .join(','),
          )
          .join('/'),
      );
    return result;
  };
  expect([...faces(marker.geometry), ...faces(edited.geometry)].sort()).toEqual(
    faces(stock).sort(),
  );
  const restored = source.clone();
  buildOptics(restored, factory(id));
  const original = restored.getObjectByName(main.name) as T.Mesh;
  expect(original.visible).toBe(true);
  expect(original.geometry).toBe(stock);
  expect(restored.getObjectByName('headlight_6')?.visible).toBe(true);
  expect(restored.getObjectByName('headlight_chr_marker')).toBeUndefined();
});

it.each(['headlight_6', 'headlight_16'])('leaves the C-HR intact if %s has moved', (name) => {
  const body = rig(),
    lens = sectionBank(body, id, 'front')!.lens,
    original = lens.geometry;
  body.getObjectByName(name)!.position.y += 0.08;
  buildOptics(body, { ...factory(id), headlightStyle: 'Matrix LED' });
  expect(lens.visible).toBe(true);
  expect(lens.geometry).toBe(original);
  expect(body.getObjectByName('headlight_6')?.visible).toBe(true);
  expect(body.getObjectByName('headlight_chr_marker')).toBeUndefined();
  expect(body.getObjectByName('front Matrix LED')).toBeUndefined();
});

// Use a geometry-only grid, independent of the photo checks. A hit on
// the clear cover alone can hide a stock liner cutting across the optics.
it.each(['front', 'rear'] as const)(
  'keeps C-HR %s emitters in front of the original liner',
  (end) => {
    const source = rig(),
      body = source.clone();
    const c = {
      ...factory(id),
      frontBumper: 'Circuit' as const,
      rearBumper: 'GT' as const,
      headlightStyle: 'Matrix LED' as const,
      tailStyle: 'Edge line' as const,
    };
    preparePanels(body, c);
    buildOptics(body, c);
    body.updateMatrixWorld(true);
    const bank = sectionBank(source, id, end)!;
    const { theta, pitch, contour, opposite } = bank.pairs[0];
    const sign = end === 'front' ? -1 : 1;
    const lamps = body.children.filter(
      (o) => o.name === end + ' ' + (end === 'front' ? c.headlightStyle : c.tailStyle),
    );
    const before = visible(source),
      after = visible(body);
    let max = 0;
    const blocked: string[] = [];
    for (const side of [-1, 1]) {
      const lamp = lamps[side < 0 ? 0 : 1];
      const active = new Set<T.Object3D>(visible(lamp));
      const pane = lamp.getObjectByName('Guide pane')!;
      const face = side < 0 ? opposite : contour;
      const dir = new T.Vector3(
        sign * Math.cos(theta) * Math.cos(pitch),
        Math.sin(pitch),
        side * Math.sin(theta) * Math.cos(pitch),
      );
      for (let i = 1; i < 22; i++)
        for (let j = 1; j < 10; j++) {
          const [x, y, z] = face.point(i / 22, j / 10, 0);
          const at = new T.Vector3(sign * (x + face.x), y + face.y, side * (z + face.z));
          const ray = new T.Raycaster(at.addScaledVector(dir, 0.3), dir.clone().negate(), 0, 0.4);
          const old = ray.intersectObjects(before, false)[0];
          const hits = ray.intersectObjects(after, false);
          const inner = hits.find((h) => h.object !== pane);
          if (
            old?.object !== bank.lens ||
            hits[0]?.object !== pane ||
            !inner ||
            !active.has(inner.object)
          )
            blocked.push(
              [side, i, j, old?.object.name, hits[0]?.object.name, inner?.object.name].join('/'),
            );
          else max = Math.max(max, Math.abs(hits[0].distance - old.distance));
        }
    }
    expect(blocked).toEqual([]);
    expect(max).toBeLessThan(0.015);
  },
);
