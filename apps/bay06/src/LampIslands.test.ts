import * as T from 'three';
import { it, expect } from 'vitest';
import { decodeRig } from './Rig.test-utils';
import { buildOptics, headlights, taillights } from './Optics';
import { factory } from './model';
import { bindRig, preparePanels } from './vehicle';
import { bindRecoveredLamps, recoveredSurface, recoveredProjectors } from './RecoveredLamps';
import { fitProjectors } from './Projector';
import { lampFrame } from './ProjectorFit';
import { tailGlass } from './TailGlass';
import { lampSources } from './LampSources';
import { sectionSources } from './LampSectionSources';
import { sectionBank } from './LampSections';

const lensName = (end: 'front' | 'rear') =>
  end === 'front' ? 'headlight_recovered' : 'taillight_recovered';
function visible(body: T.Group) {
  const meshes: T.Mesh[] = [];
  body.traverseVisible((o) => {
    if (o instanceof T.Mesh) meshes.push(o);
  });
  return meshes;
}

// The small CPU decoder only loads positions and normals. Give each
// original corner a distinctive UV so attribute remapping is testable.
function markCorners(mesh: T.Mesh) {
  const g = mesh.geometry;
  const uv = new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, i, -i);
  g.setAttribute('uv', uv);
  return uv;
}

function triangles(mesh: T.Mesh) {
  const { index, attributes } = mesh.geometry;
  const result = [];
  for (let i = 0; i < index!.count; i += 3)
    result.push(
      [0, 1, 2]
        .map((k) => {
          const v = index!.getX(i + k);
          return [attributes.uv.getX(v), attributes.uv.getY(v), attributes.position.getZ(v)];
        })
        .flat()
        .join('/'),
    );
  return result;
}

it.each(Object.keys(lampSources))(
  'separates only the paired factory covers and seats both replacements on %s',
  (id) => {
    const source = decodeRig(id);
    const specs = lampSources[id];
    // A section can take the opposite lamp from the remainder of this
    // same primitive. Track every corner through both sequential cuts.
    const shared = new Map<string, string[]>();
    for (const [name] of Object.values(specs)) {
      if (!Object.values(sectionSources[id] ?? {}).some((s) => s[0] === name)) continue;
      const mesh = source.getObjectByName(name) as T.Mesh;
      markCorners(mesh);
      shared.set(name, triangles(mesh).sort());
    }
    bindRig(source, id);
    const original = source.clone();
    const car = factory(id);
    buildOptics(original, car);
    const changed = source.clone();
    const kit = {
      ...car,
      headlightStyle: 'Matrix LED' as const,
      tailStyle: 'Edge line' as const,
      frontBumper: 'Circuit' as const,
      rearBumper: 'GT' as const,
    };
    preparePanels(changed, kit);
    buildOptics(changed, kit);
    changed.updateMatrixWorld(true);
    const before = visible(source),
      after = visible(changed);
    for (const end of ['front', 'rear'] as const) {
      const signature = specs[end];
      if (!signature) continue;
      const [sourceName, , total] = signature;
      const name = lensName(end);
      const lens = original.getObjectByName(name) as T.Mesh;
      const surface = recoveredSurface(original, end)!;
      expect(lens?.visible).toBe(true);
      expect(changed.getObjectByName(name)?.visible).toBe(false);
      expect(source.getObjectByName(name)?.visible).toBe(true);
      const retained = source.getObjectByName(sourceName) as T.Mesh | undefined;
      const pieces: T.Mesh[] = [];
      for (const k of ['front', 'rear'] as const) {
        if (specs[k]?.[0] === sourceName)
          pieces.push(source.getObjectByName(lensName(k)) as T.Mesh);
        if (sectionSources[id]?.[k]?.[0] !== sourceName) continue;
        const second = sectionBank(source, id, k)!.lens;
        pieces.push(second);
        expect(original.getObjectByName(second.name)?.visible).toBe(true);
        expect(changed.getObjectByName(second.name)?.visible).toBe(false);
        for (const edit of ['front', 'rear'] as const) {
          const single = source.clone();
          buildOptics(single, {
            ...car,
            headlightStyle: edit === 'front' ? kit.headlightStyle : 'Stock',
            tailStyle: edit === 'rear' ? kit.tailStyle : 'Stock',
          });
          expect(single.getObjectByName(name)?.visible).toBe(edit !== end);
          expect(single.getObjectByName(second.name)?.visible).toBe(edit !== k);
        }
      }
      if (retained && !pieces.includes(retained)) {
        pieces.push(retained);
        expect(changed.getObjectByName(sourceName)?.visible).toBe(true);
      }
      expect(pieces.reduce((n, m) => n + m.geometry.index!.count, 0)).toBe(total * 3);
      if (shared.has(sourceName))
        expect(pieces.flatMap(triangles).sort()).toEqual(shared.get(sourceName));
      if (end === 'rear') expect(tailGlass(id, lens, false)).toBeDefined();
      else {
        expect(lens.material).toHaveProperty('name', 'Fluted sealed beam');
        const profile = recoveredProjectors(original, id);
        if (profile) {
          const frame = lampFrame(lens.geometry, profile.axis)!;
          const pair = fitProjectors(original, car);
          const uncovered = visible(original).filter((o) => o.name !== 'Original headlamp cover');
          original.updateMatrixWorld(true);
          const blockers = [];
          for (const [x, y] of profile.seats)
            for (const side of [-1, 1]) {
              const p = frame.project(x, y, side)!;
              const d = frame.d.clone();
              d.z *= side;
              const hit = new T.Raycaster(
                p.clone().addScaledVector(d, 0.04),
                d.negate(),
              ).intersectObjects(uncovered, false)[0];
              if (hit?.object.name !== 'Projector Original')
                blockers.push(hit?.object.name ?? 'empty');
            }
          expect(blockers).toEqual([]);
          expect(pair?.userData.count).toBe(profile.seats.length);
        }
      }
      const style = end === 'front' ? kit.headlightStyle : kit.tailStyle;
      const banks = changed.children.filter(
        (o) => o.name === end + ' ' + style && o.userData.seat === 'measured',
      );
      expect(banks).toHaveLength(2);
      const parts = new Set<T.Object3D>();
      for (const bank of banks) bank.traverseVisible((o) => parts.add(o));
      const x = end === 'front' ? -1 : 1;
      let max = 0,
        hits = 0,
        stock = 0;
      for (const side of [-1, 1])
        for (const u of [0.22, 0.5, 0.78])
          for (const v of [0.33, 0.67]) {
            const [, dy, dz] = surface.point(u, v, 0);
            const ray = new T.Raycaster(
              new T.Vector3(x * 6, surface.y + dy, side * (surface.z + dz)),
              new T.Vector3(-x, 0, 0),
            );
            const old = ray.intersectObjects(before, false)[0],
              now = ray.intersectObjects(after, false)[0];
            if (old?.object?.name !== name) continue;
            stock++;
            if (!now || !parts.has(now.object)) continue;
            hits++;
            max = Math.max(max, Math.abs(old.distance - now.distance));
          }
      if (process.env.BAY06_LAMP_SCAN)
        console.log('coverage', id, end, stock, hits, Math.round(max * 1000));
      expect(stock).toBe(12);
      expect(hits).toBe(12);
      expect(max).toBeLessThan(0.03);
    }
  },
);

it('partitions shared DB9 glass without dropping, duplicating or reordering UV corners', () => {
  const id = 'astodb9standard';
  const source = decodeRig(id);
  const glass = source.getObjectByName('glass_2') as T.Mesh;
  const uv = markCorners(glass);
  const all = triangles(glass).sort();
  bindRig(source, id);
  const parts = ['glass_2', 'headlight_recovered', 'taillight_recovered'].map(
    (name) => source.getObjectByName(name) as T.Mesh,
  );
  expect(parts.flatMap(triangles).sort()).toEqual(all);
  expect(parts[0].geometry.attributes.position.count).toBeLessThan(uv.count);

  for (let i = 1; i < headlights.length; i++) {
    const body = source.clone();
    buildOptics(body, { ...factory(id), headlightStyle: headlights[i], tailStyle: taillights[i] });
    expect((body.getObjectByName('glass_2') as T.Mesh).geometry).toBe(parts[0].geometry);
    for (const end of ['front', 'rear'] as const) {
      expect(body.getObjectByName(lensName(end))?.visible).toBe(false);
      expect(
        body.children.filter((o) => o.name.startsWith(end + ' ') && o.userData.seat === 'measured'),
      ).toHaveLength(2);
    }
  }
  for (const end of ['front', 'rear'] as const) {
    const body = source.clone();
    buildOptics(body, {
      ...factory(id),
      headlightStyle: end === 'front' ? 'Matrix LED' : 'Stock',
      tailStyle: end === 'rear' ? 'Edge line' : 'Stock',
    });
    expect(body.getObjectByName(lensName(end))?.visible).toBe(false);
    expect(body.getObjectByName(lensName(end === 'front' ? 'rear' : 'front'))?.visible).toBe(true);
  }
  expect(parts.every((p) => p.visible)).toBe(true);
});

it('rejects shifted or changed source glass without cutting the surrounding windows', () => {
  const id = 'astodb9standard';
  for (const edit of ['shift', 'topology']) {
    const source = decodeRig(id);
    const mesh = source.getObjectByName('glass_2') as T.Mesh;
    const g = mesh.geometry;
    if (edit === 'shift') g.translate(0.08, 0, 0);
    else g.index!.setX(0, g.index!.getX(1));
    bindRecoveredLamps(source, id);
    expect(mesh.geometry).toBe(g);
    expect(source.getObjectByName('headlight_recovered')).toBeUndefined();
    expect(source.getObjectByName('taillight_recovered')).toBeUndefined();
  }
});
