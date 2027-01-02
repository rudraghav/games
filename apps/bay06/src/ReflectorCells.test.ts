import * as T from 'three';
import { it, expect } from 'vitest';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';
import { factory } from './model';
import { sectionBank } from './LampSections';
import { sectionSources } from './LampSectionSources';
import { buildOptics } from './Optics';

// Aim at the middle of a real facet near the centre, away from seams.
// A vertex or an assumed rectangular UV centre can hit two materials.
function target(mesh: T.Mesh, centre: T.Vector3) {
  const { attributes, index } = mesh.geometry;
  const best = new T.Vector3(),
    p = new T.Vector3(),
    candidate = new T.Vector3();
  let distance = Infinity;
  for (let i = 0; i < index!.count; i += 3) {
    candidate.setScalar(0);
    for (let j = 0; j < 3; j++)
      candidate.add(p.fromBufferAttribute(attributes.position, index!.getX(i + j)));
    candidate.multiplyScalar(1 / 3);
    const d = candidate.distanceToSquared(centre);
    if (d < distance) {
      distance = d;
      best.copy(candidate);
    }
  }
  return best.applyMatrix4(mesh.matrixWorld);
}

// Each interior glass edge has a mate with the opposite winding. The
// remaining edges must be sealed against the actual fitted trim.
function checkSeal(pane: T.Mesh, trim: T.Mesh) {
  const { index, attributes } = pane.geometry;
  const p = attributes.position;
  const border = new Set<number>();
  for (let i = 0; i < index!.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = index!.getX(i + k),
        b = index!.getX(i + ((k + 1) % 3));
      if (!border.delete(b * p.count + a)) border.add(a * p.count + b);
    }
  }
  const at = (a: T.BufferAttribute | T.InterleavedBufferAttribute, i: number) =>
    [a.getX(i), a.getY(i), a.getZ(i)].join('/');
  const t = trim.geometry.attributes.position;
  const seal = new Set(Array.from({ length: t.count }, (_, i) => at(t, i)));
  const open = Array.from(border).filter((e) => !seal.has(at(p, e % p.count)));
  expect(border.size).toBeGreaterThan(0);
  expect(open).toEqual([]);
}

it.each(Object.keys(sectionSources))(
  'keeps the emitter and reflector inside each clear cover on %s',
  (id) => {
    const source = decodeRig(id);
    bindRig(source, id);
    const covers = new Map<string, T.BufferGeometry>();
    for (const pixel of [false, true]) {
      const car = {
        ...factory(id),
        headlightStyle: pixel ? ('Pixel array' as const) : ('Matrix LED' as const),
        tailStyle: pixel ? ('Pixel array' as const) : ('Edge line' as const),
        lamps: !pixel,
        frontBumper: 'Circuit' as const,
        rearBumper: 'GT' as const,
        wing: 'GT' as const,
      };
      const body = source.clone();
      preparePanels(body, car);
      buildOptics(body, car);
      body.updateMatrixWorld(true);
      const scene: T.Mesh[] = [];
      body.traverseVisible((o) => {
        if (o instanceof T.Mesh) scene.push(o);
      });
      for (const end of ['front', 'rear'] as const) {
        if (!sectionSources[id][end]) continue;
        const bank = sectionBank(source, id, end)!;
        const style = end === 'front' ? car.headlightStyle : car.tailStyle;
        const lamps = body.children.filter((o) => o.name === end + ' ' + style);
        expect(lamps).toHaveLength(bank.pairs.length * 2);
        expect(body.getObjectByName(bank.lens.name)?.visible).toBe(false);
        for (const [i, lamp] of lamps.entries()) {
          const { contour, theta, pitch } = bank.pairs[Math.floor(i / 2)];
          const centre = new T.Vector3(...contour.point(0.5, 0.5, 0.012));
          const pane = lamp.getObjectByName('Guide pane') as T.Mesh;
          const label = end + i;
          if (pixel) {
            // Changing cell density must not change the glass or the fit.
            const first = covers.get(label)!;
            expect(pane.geometry.attributes.position.array).toEqual(
              first.attributes.position.array,
            );
            expect(pane.geometry.index!.array).toEqual(first.index!.array);
          } else {
            covers.set(label, pane.geometry);
            checkSeal(pane, lamp.getObjectByName('Guide trim') as T.Mesh);
          }
          // One indexed batch per finish, regardless of the number of cells.
          const finishes = new Set<string>();
          let vertices = 0,
            triangles = 0;
          lamp.traverseVisible((node) => {
            if (!(node instanceof T.Mesh)) return;
            expect(finishes.has(node.name)).toBe(false);
            finishes.add(node.name);
            const { position, normal } = node.geometry.attributes;
            expect(
              position.array.every(Number.isFinite) && normal.array.every(Number.isFinite),
            ).toBe(true);
            vertices += position.count;
            triangles += node.geometry.index!.count / 3;
          });
          expect(finishes.size).toBeLessThanOrEqual(7);
          if (process.env.BAY06_SECTION_REPORT)
            console.log('optic', id, style.replace(' ', '_'), vertices, triangles, finishes.size);
          const dir = new T.Vector3(
            Math.cos(theta) * Math.cos(pitch),
            Math.sin(pitch),
            Math.sin(theta) * Math.cos(pitch),
          ).transformDirection(pane.matrixWorld);
          for (const key of ['signal', 'reflector']) {
            const part = lamp.getObjectByName('Guide ' + key) as T.Mesh<
              T.BufferGeometry,
              T.MeshStandardMaterial
            >;
            const origin = target(part, centre).addScaledVector(dir, 0.5);
            const hits = new T.Raycaster(origin, dir.clone().negate(), 0, 0.501).intersectObjects(
              scene,
              false,
            );
            const label = [id, end, i, style, key, hits.slice(0, 3).map((h) => h.object.name)].join(
              '/',
            );
            expect(hits[0]?.object.name, label).toBe('Guide pane');
            expect(hits[0]?.object === pane, label).toBe(true);
            expect(hits[1]?.object === part, label).toBe(true);
            const gap = hits[1].distance - hits[0].distance;
            expect(gap, label).toBeGreaterThan(0.00179);
            expect(gap, label).toBeLessThan(0.01301);
            expect(part.userData.tab).toBe('Lights');
            expect(part.material.emissiveIntensity > 0.1).toBe(!pixel);
          }
        }
      }
    }
  },
);
