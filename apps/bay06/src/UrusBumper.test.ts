import * as T from 'three';
import { expect, it } from 'vitest';
import { factory } from './model';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';
import { buildOptics } from './Optics';
import { buildAero } from './Aero';
import { isStockSurface } from './Replace';

function visible(group: T.Group) {
  const meshes: T.Mesh[] = [];
  group.updateMatrixWorld(true);
  group.traverseVisible((m) => {
    if (m instanceof T.Mesh) meshes.push(m);
  });
  return meshes;
}

it.each([true, false])(
  'Urus raises both shoulders without disturbing the badge, gate or reflectors (custom lights %s)',
  (custom) => {
    const id = 'lamburusstandard';
    const source = decodeRig(id);
    bindRig(source, id);
    const body = source.clone();
    const c = {
      ...factory(id),
      frontBumper: 'Circuit',
      rearBumper: 'GT',
      headlightStyle: custom ? 'Matrix LED' : 'Stock',
      tailStyle: custom ? 'Edge line' : 'Stock',
    } as const;
    const { wingFaces } = preparePanels(body, c);
    buildOptics(body, c);
    const before = visible(body.clone());
    const axles = ['wheel_fl', 'wheel_rl'].map((n) => body.getObjectByName(n)!.position.x);
    buildAero(body, c, axles, wingFaces);
    const after = visible(body);
    for (const side of [-1, 1]) {
      for (const [end, y, z, keep] of [
        [-1, 0.89, 0.2],
        [-1, 0.9, 0.31],
        [1, 0.779, 0.21],
        [1, 0.79, 0.35],
        [-1, 0.91, 0.015, true],
        [1, 0.854, 0.25, true],
        [1, 0.663, 0.8, true],
      ] as const) {
        const ray = new T.Raycaster(
          new T.Vector3(end * 3, y, side * z),
          new T.Vector3(-end, 0, 0),
          0,
          1.45,
        );
        const old = ray.intersectObjects(before, false)[0];
        const hits = ray.intersectObjects(after, false);
        if (keep) {
          expect(hits[0].object.name).toBe(old.object.name);
          expect(hits[0].distance).toBeCloseTo(old.distance, 5);
        } else {
          expect(old.object.name).toBe('body_0');
          expect(hits[0].object.name).toBe('aero_bumper');
          expect(
            hits.some(
              (h) =>
                h.object.name === old.object.name && Math.abs(h.distance - old.distance) < 0.002,
            ),
          ).toBe(false);
        }
      }
    }
    // First inward fold of the upper return must meet the surviving panel.
    const panel = body.getObjectByName('aero_bumper') as T.Mesh;
    const metal = after.filter((m) => isStockSurface(m.name));
    const p = panel.geometry.attributes.position;
    for (const part of ['frontBumper', 'rearBumper']) {
      const range = panel.userData.partRanges.find((r: { part: string }) => r.part === part);
      const top = panel.geometry.index!.getX(range.first * 3) + 4 * 81;
      for (const side of [-1, 1]) {
        let contacts = 0;
        for (let i = top; i < top + 81 && contacts < 6; i++) {
          if (p.getZ(i) * side <= 0 || p.getY(i) !== p.getY(i + 81) || p.getZ(i) !== p.getZ(i + 81))
            continue;
          const point = new T.Vector3().fromBufferAttribute(p, i + 81);
          point.x += 0.0001;
          if (
            new T.Raycaster(point, new T.Vector3(-1, 0, 0), 0, 0.0002).intersectObjects(
              metal,
              false,
            ).length
          )
            contacts++;
        }
        expect(contacts).toBe(6);
      }
    }
  },
);
