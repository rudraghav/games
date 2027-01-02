import * as T from 'three';
import { it, expect } from 'vitest';
import { decodeRig } from './Rig.test-utils';
import { stockPair } from './StockLights';
import { lampFrame } from './ProjectorFit';
import { fitProjectors } from './Projector';
import { factory } from './model';
import { buildOptics } from './Optics';
import { bindRig } from './vehicle';
import { beamCentres } from './BeamProjection';
it.each(['lexulfastandard', 'nissskyliner32gt-r', 'toyogrsupraa90'])(
  'recesses the original projectors behind the measured %s skin',
  (id) => {
    const source = decodeRig(id);
    bindRig(source, id);
    for (const lamps of [false, true]) {
      const body = source.clone();
      const preset = factory(id);
      const c = { ...preset, lamps, lampFit: { ...preset.lampFit, insert: 'Original' as const } };
      const stock = stockPair(body, id)!;
      const original = stock.lens.geometry;
      const ext = new T.Box3().setFromObject(stock.lens);
      buildOptics(body, c);
      const group = fitProjectors(body, c);
      expect(group?.userData.count).toBe(id === 'toyogrsupraa90' ? 3 : 2);
      expect(stock.lens.geometry).not.toBe(original);
      expect((source.getObjectByName(stock.spec.lens) as T.Mesh).geometry).toBe(original);
      const skin = new T.Box3().setFromObject(group!.getObjectByName('Original headlamp cover')!);
      expect(skin.min.distanceTo(ext.min) + skin.max.distanceTo(ext.max)).toBeLessThan(0.0001);
      expect(body.children.some((ch) => ch.userData.emitter)).toBe(false);
      const centers = beamCentres(body, c);
      expect(centers).toHaveLength(2);
      expect(centers.every((p) => ext.containsPoint(p))).toBe(true);
      const parts = group!.children.filter(
        (o): o is T.Mesh => o instanceof T.Mesh && o.name === 'Projector Original',
      );
      expect(parts.length).toBeGreaterThan(3);
      const max = Math.max(
        ...parts.map((mesh) =>
          mesh.material instanceof T.MeshStandardMaterial && mesh.material.emissive.getHex()
            ? mesh.material.emissiveIntensity
            : 0,
        ),
      );
      expect(max).toBe(lamps ? 3.1 : 0.022);
      if (lamps) continue;
      const frame = lampFrame(original, stock.spec.axis)!;
      const v = new T.Vector3();
      let closest = Infinity;
      for (const part of parts) {
        const p = part.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i);
          const side = Math.sign(v.z);
          v.z *= side;
          const skin = frame.project(v.dot(frame.u), v.dot(frame.v), side);
          if (!skin) throw Error('Emitter outside cover ' + id);
          skin.z *= side;
          closest = Math.min(closest, skin.sub(v).dot(frame.d));
        }
      }
      expect(closest).toBeGreaterThan(0.002);
    }
  },
);

it('respects a saved A90 insert and ignores a changed R32 lens topology', () => {
  const a90 = decodeRig('toyogrsupraa90');
  const c = factory('toyogrsupraa90');
  const inserts = fitProjectors(a90, { ...c, lampFit: { ...c.lampFit, insert: 'Matrix' } });
  expect(inserts?.getObjectByName('Projector Matrix')).toBeDefined();
  expect(inserts?.getObjectByName('Original headlamp cover')).toBeUndefined();
  const skyline = decodeRig('nissskyliner32gt-r');
  const lens = skyline.getObjectByName('trim_2') as T.Mesh;
  const idx = lens.geometry.index!;
  idx.setX(0, (idx.getX(0) + 1) % lens.geometry.attributes.position.count);
  expect(fitProjectors(skyline, factory('nissskyliner32gt-r'))).toBeUndefined();
  expect(lens.visible).toBe(true);
});
