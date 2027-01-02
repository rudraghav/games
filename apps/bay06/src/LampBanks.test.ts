import { it, expect } from 'vitest';
import * as T from 'three';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';
import { factory } from './model';
import { buildOptics, taillights } from './Optics';
const r33 = 'nisskyliner33gt-r';
it.each(['Stock', 'GT'] as const)(
  'seats the R33 twin round modules with %s wing and retains its brake strip',
  (wing) => {
    const source = decodeRig(r33);
    bindRig(source, r33);
    for (const tailStyle of taillights) {
      const car = { ...factory(r33), wing, tailStyle, rearBumper: wing };
      const body = source.clone();
      if (wing === 'GT') {
        body.position.y = -0.06;
        body.scale.set(1.04, 1.02, 0.97);
      }
      preparePanels(body, car);
      const lens = body.getObjectByName('trim_42') as T.Mesh;
      const indicator = body.getObjectByName('trim_50') as T.Mesh;
      const original = indicator.geometry;
      buildOptics(body, car);
      expect(indicator.geometry).toBe(original);
      expect(indicator.visible).toBe(true);
      expect((source.getObjectByName('trim_42') as T.Mesh).geometry.index!.count).toBe(214 * 3);
      if (tailStyle === 'Stock') {
        expect(lens.geometry.index!.count).toBe(214 * 3);
        expect(lens.material).toBeInstanceOf(T.MeshPhysicalMaterial);
        continue;
      }
      expect(lens.geometry.index!.count).toBe(22 * 3);
      lens.geometry.computeBoundingBox();
      expect(lens.geometry.boundingBox!.min.y).toBeGreaterThan(0.99);
      const groups = body.children.filter((o) => o.name === 'rear ' + tailStyle);
      expect(groups.length).toBe(2);
      expect(groups.every((g) => g.children.length === 2)).toBe(true);
      expect(body.children.filter((o) => o.name === 'R33 tail recess')).toHaveLength(4);
      body.updateMatrixWorld(true);
      for (const sign of [-1, 1])
        for (const [z, x] of [
          [0.448, 2.229],
          [0.617, 2.192],
        ]) {
          const ray = new T.Raycaster(new T.Vector3(4, 0.838, z * sign), new T.Vector3(-1, 0, 0));
          ray.ray.applyMatrix4(body.matrixWorld);
          const first = ray.intersectObjects(groups, true)[0];
          expect(first, tailStyle).toBeDefined();
          expect(Math.abs(body.worldToLocal(first.point).x - x), tailStyle).toBeLessThan(0.036);
        }
    }
  },
);
it.each(['topology', 'shift'])(
  'retains the R33 source without stacking extra lenses after a %s change',
  (change) => {
    const source = decodeRig(r33);
    bindRig(source, r33);
    const m = source.getObjectByName('trim_42') as T.Mesh;
    if (change === 'shift') m.geometry.translate(0.05, 0, 0);
    else m.geometry.index!.setX(0, m.geometry.index!.getX(1));
    buildOptics(source, { ...factory(r33), tailStyle: 'Edge line' });
    expect(m.visible).toBe(true);
    expect(m.geometry.index!.count).toBe(214 * 3);
    expect(source.children.some((o) => o.userData.lamp === 'rear')).toBe(false);
  },
);
it('replaces the nested Emira pipes at their measured glass without covering the rear bumper', () => {
  const id = 'lotemira';
  const b = decodeRig(id);
  bindRig(b, id);
  for (const tailStyle of taillights) {
    const c = { ...factory(id), tailStyle, wing: 'GT' as const, rearBumper: 'GT' as const };
    const m = b.clone();
    preparePanels(m, c);
    const lens = m.getObjectByName('taillight_emira') as T.Mesh;
    const cover = m.getObjectByName('glass_tail_cover') as T.Mesh;
    const glass = cover.geometry;
    buildOptics(m, c);
    expect(cover.visible).toBe(true);
    expect(cover.geometry).toBe(glass);
    expect(lens.visible).toBe(tailStyle === 'Stock');
    if (tailStyle === 'Stock') continue;
    const banks = m.children.filter(
      (o) => o.name === 'rear ' + tailStyle && o.userData.seat === 'measured',
    );
    expect(banks).toHaveLength(2);
    m.updateMatrixWorld(true);
    const shots: T.Mesh[] = [];
    m.traverseVisible((o) => {
      if (o instanceof T.Mesh) shots.push(o);
    });
    for (const side of [-1, 1])
      for (const [z, y] of [
        [0.415, 0.91],
        [0.49, 0.9],
        [0.56, 0.852],
        [0.6, 0.84],
        [0.67, 0.836],
        [0.7, 0.827],
      ]) {
        const ray = new T.Raycaster(new T.Vector3(4, y, side * z), new T.Vector3(-1, 0, 0));
        const hits = ray.intersectObjects(shots, false);
        const top = hits.find((h) => h.object.name === 'Guide pane')!;
        const stock = hits.find((h) => h.object === cover)!;
        expect(top).toBeDefined();
        expect(stock).toBeDefined();
        expect(hits[0]).toBe(top);
        expect(Math.abs(top.point.x - stock.point.x)).toBeLessThan(0.03);
      }
  }
});
