import { it, expect } from 'vitest';
import * as T from 'three';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';
import { factory } from './model';
import { sectionSources } from './LampSectionSources';
import { sectionBank } from './LampSections';
import { buildOptics, headlights, taillights } from './Optics';

function visible(body: T.Group) {
  const meshes: T.Mesh[] = [];
  body.traverseVisible((m) => {
    if (m instanceof T.Mesh) meshes.push(m);
  });
  return meshes;
}

it.each(Object.keys(sectionSources))(
  'checks the source and new lamps along every measured face on %s',
  (id) => {
    const source = decodeRig(id);
    bindRig(source, id);
    const c = {
      ...factory(id),
      headlightStyle: 'Matrix LED' as const,
      tailStyle: 'Edge line' as const,
      wing: 'GT' as const,
      frontBumper: 'Circuit' as const,
      rearBumper: 'GT' as const,
    };
    const body = source.clone();
    preparePanels(body, c);
    buildOptics(body, c);
    body.updateMatrixWorld(true);
    const before = visible(source),
      after = visible(body);
    for (const end of ['front', 'rear'] as const) {
      const key = sectionSources[id][end];
      if (!key) continue;
      const [node, , total, , ...seeds] = key;
      const original = sectionBank(source, id, end);
      expect(original).toBeDefined();
      const { lens, pairs } = original!;
      const retained = source.getObjectByName(node) as T.Mesh | undefined;
      if (retained && retained !== lens) {
        const other = end === 'front' ? 'rear' : 'front';
        const shared =
          sectionSources[id][other]?.[0] === node
            ? sectionBank(source, id, other)!.lens.geometry.index!.count
            : 0;
        expect(retained.geometry.index!.count + lens.geometry.index!.count + shared).toBe(
          total * 3,
        );
        expect(body.getObjectByName(node)?.visible).toBe(true);
      } else expect(lens.geometry.index!.count).toBe(total * 3);
      expect(pairs.length).toBe(seeds.length);
      expect(lens.visible).toBe(true);
      expect(body.getObjectByName(lens.name)?.visible).toBe(false);
      const label = end + ' ' + (end === 'front' ? c.headlightStyle : c.tailStyle);
      const banks = body.children.filter((o) => o.name === label && o.userData.seat === 'measured');
      expect(banks.length).toBe(2 * pairs.length);
      const sign = end === 'front' ? -1 : 1;
      for (const [i, { contour, opposite, theta, pitch }] of pairs.entries()) {
        const active = new Set<T.Object3D>();
        banks.slice(i * 2, i * 2 + 2).forEach((bank) => bank.traverseVisible((o) => active.add(o)));
        const blockers: string[] = [];
        let max = 0;
        for (const side of [-1, 1])
          for (const u of [0.2, 0.5, 0.8])
            for (const v of [0.36, 0.64]) {
              const f = side < 0 ? opposite : contour;
              const [x, y, z] = f.point(u, v, 0);
              const dir = new T.Vector3(
                Math.cos(theta) * sign * Math.cos(pitch),
                Math.sin(pitch),
                Math.sin(theta) * side * Math.cos(pitch),
              );
              const at = new T.Vector3((x + f.x) * sign, y + f.y, (z + f.z) * side);
              const ray = new T.Raycaster(
                at.clone().addScaledVector(dir, 0.75),
                dir.negate(),
                0,
                0.8,
              );
              const old = ray.intersectObjects(before, false)[0],
                hit = ray.intersectObjects(after, false)[0];
              if (old?.object !== lens) blockers.push('stock ' + old?.object?.name);
              if (!hit || !active.has(hit.object)) blockers.push('edit ' + hit?.object?.name);
              if (hit && old) max = Math.max(max, Math.abs(old.distance - hit.distance));
            }
        if (process.env.BAY06_SECTION_REPORT)
          console.log('ray', id, end, i, Math.round(max * 1000), blockers.join(','));
        expect(blockers).toEqual([]);
        expect(max).toBeLessThan(0.03);
        if (node === 'headlight_recovered' && id !== 'alfgiulietta')
          expect(max).toBeLessThan(0.006);
        if (id === 'toyogt86standard' || id === 'nissentrab17') expect(max).toBeLessThan(0.012);
      }
    }
  },
);

// A cover that sits only a few millimetres proud along its own normal
// can move the first visible surface much further at a grazing angle.
it.each(['toyogt86standard', 'alfgiulietta'])(
  'keeps the clear cover close to the stock opening across oblique views on %s',
  (id) => {
    const source = decodeRig(id);
    bindRig(source, id);
    const bank = sectionBank(source, id, 'front')!;
    const { contour, opposite } = bank.pairs[0];
    const body = source.clone();
    const kit = {
      ...factory(id),
      headlightStyle: 'Matrix LED' as const,
      frontBumper: 'Circuit' as const,
      rearBumper: 'GT' as const,
    };
    preparePanels(body, kit);
    buildOptics(body, kit);
    body.updateMatrixWorld(true);
    const before = visible(source),
      after = visible(body);
    const lamps = body.children.filter((o) => o.name === 'front Matrix LED');
    const panes = lamps.map((l) => l.getObjectByName('Guide pane'));
    let worst = 0;
    for (const side of [-1, 1]) {
      const f = side < 0 ? opposite : contour;
      for (const yaw of [-0.45, 0, Math.PI / 2]) {
        const dir = new T.Vector3(-Math.cos(yaw), 0.06, side * Math.sin(yaw)).normalize();
        for (const u of [0.2, 0.35, 0.5, 0.65, 0.8])
          for (const v of [0.36, 0.64]) {
            const [x, y, z] = f.point(u, v, 0);
            const at = new T.Vector3(-(x + f.x), y + f.y, side * (z + f.z));
            const ray = new T.Raycaster(at.add(dir), dir.clone().negate(), 0, 1.15);
            const original = ray.intersectObjects(before, false)[0];
            const hit = ray.intersectObjects(after, false)[0];
            expect(original?.object === bank.lens).toBe(true);
            expect(hit?.object === panes[side < 0 ? 0 : 1]).toBe(true);
            worst = Math.max(worst, Math.abs(hit.distance - original.distance));
          }
      }
    }
    expect(worst).toBeLessThan(0.02);
  },
);

it.each([
  '280z',
  'checruze',
  'toyc-hr',
  'cadeldoradobiarritz',
  'cadxt4',
  'toyogt86standard',
  'nissentrab17',
  'volxc90',
  'alfgiulietta',
  'honds2000standard',
])('seats all styles and restores the stock geometry on %s', (id) => {
  const source = decodeRig(id);
  bindRig(source, id);
  for (const end of ['front', 'rear'] as const) {
    const bank = sectionBank(source, id, end);
    if (!bank) continue;
    const original = bank.lens.geometry;
    const other = sectionBank(source, id, end === 'front' ? 'rear' : 'front');
    for (let i = 1; i < headlights.length; i++) {
      const changed = source.clone();
      buildOptics(changed, {
        ...factory(id),
        headlightStyle: end === 'front' ? headlights[i] : 'Stock',
        tailStyle: end === 'rear' ? taillights[i] : 'Stock',
      });
      expect(changed.getObjectByName(bank.lens.name)?.visible).toBe(false);
      for (const lamp of changed.children.filter(
        (o) => o.name.startsWith(end + ' ') && o.userData.seat === 'measured',
      ))
        lamp.traverseVisible((child) => {
          if (child instanceof T.Mesh)
            expect(child.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
        });
      if (id === 'toyogt86standard')
        expect(changed.getObjectByName('headlight_5')?.visible).toBe(false);
      expect(
        changed.children.filter(
          (o) => o.name.startsWith(end + ' ') && o.userData.seat === 'measured',
        ),
      ).toHaveLength(bank.pairs.length * 2);
      if (other) expect(changed.getObjectByName(other.lens.name)?.visible).toBe(true);
    }
    const restored = source.clone();
    buildOptics(restored, factory(id));
    const lens = restored.getObjectByName(bank.lens.name) as T.Mesh;
    expect(lens.visible).toBe(true);
    expect(lens.geometry).toBe(original);
    if (id === 'toyogt86standard')
      expect(restored.getObjectByName('headlight_5')?.visible).toBe(true);
  }
});

it('leaves both GT86 assemblies intact when the projector no longer fits', () => {
  const id = 'toyogt86standard',
    source = decodeRig(id);
  bindRig(source, id);
  const bank = sectionBank(source, id, 'front')!;
  bank.backing!.position.x += 0.12;
  buildOptics(source, { ...factory(id), headlightStyle: 'Edge line' });
  expect(bank.backing!.visible).toBe(true);
  expect(bank.lens.visible).toBe(true);
  expect(source.children.some((o) => o.userData.lamp === 'front')).toBe(false);
});

it.each(['shift', 'topology'])(
  'refuses a new %s without cutting the Cruze or stacking an extra lamp',
  (edit) => {
    const id = 'checruze',
      source = decodeRig(id);
    const lens = source.getObjectByName('glass_11') as T.Mesh;
    const before = lens.geometry;
    if (edit === 'shift') before.translate(0.07, 0, 0);
    else before.index!.setX(0, before.index!.getX(1));
    bindRig(source, id);
    buildOptics(source, { ...factory(id), tailStyle: 'Edge line' });
    expect(source.children.some((o) => o.userData.lamp === 'rear')).toBe(false);
    expect(lens.visible).toBe(true);
    expect(lens.geometry).toBe(before);
  },
);
