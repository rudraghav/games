import * as T from 'three';
import { expect, it } from 'vitest';
import { buildAero } from './Aero';
import { connected } from './LampIslands';
import { factory, type Car } from './model';
import { buildOptics, taillights } from './Optics';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';

const id = 'kiasportagesl';
function stock() {
  const rig = decodeRig(id);
  bindRig(rig, id);
  return rig;
}
function visible(root: T.Object3D) {
  const meshes: T.Mesh[] = [];
  root.traverseVisible((m) => {
    if (m instanceof T.Mesh) meshes.push(m);
  });
  return meshes;
}
function edit(source: T.Group, tailStyle: Car['tailStyle']) {
  const c = { ...factory(id), rearBumper: 'GT', frontBumper: 'Circuit', tailStyle } as const;
  const body = source.clone();
  preparePanels(body, c);
  const surround = body.getObjectByName('glass_34') as T.Mesh;
  const insert = body.getObjectByName('glass_35') as T.Mesh;
  const rest = visible(body)
    .filter((m) => m !== surround && m !== insert)
    .map((m) => [m, m.geometry] as const);
  buildOptics(body, c);
  expect(rest.every(([m, g]) => m.visible && m.geometry === g && m.parent)).toBe(true);
  const lamps = body.children.filter(
    (o) => o.name === 'rear ' + tailStyle && o.userData.seat === 'measured',
  );
  return { c, body, lamps, surround, insert };
}

it('replaces only the Sportage surrounds and inserts and restores their original indexed meshes', () => {
  const source = stock();
  const shell = source.getObjectByName('glass_34') as T.Mesh;
  const clear = source.getObjectByName('glass_35') as T.Mesh;
  for (const style of taillights) {
    if (style === 'Stock') continue;
    const { body, surround, insert, lamps } = edit(source, style);
    expect(lamps).toHaveLength(4);
    expect(surround.visible || insert.visible).toBe(false);
    expect(
      visible(body).some((m) => m.geometry === shell.geometry || m.geometry === clear.geometry),
    ).toBe(false);
    for (const side of [-1, 1])
      expect(lamps.filter((l) => l.position.z * side > 0)).toHaveLength(2);
  }
  const { surround, insert, lamps } = edit(source, 'Stock');
  expect(lamps).toHaveLength(0);
  expect([shell, clear, surround, insert].every((m) => m.visible)).toBe(true);
  expect(surround.geometry).toBe(shell.geometry);
  expect(insert.geometry).toBe(clear.geometry);
  expect(surround.geometry.index!.count).toBe(684 * 3);
  expect(insert.geometry.index!.count).toBe(134 * 3);
  expect(surround.material).toMatchObject({ name: 'Prismatic tail lens' });
  expect(insert.material).not.toBe(surround.material);
});

// Aim at the four largest actual triangles in each stock piece from three
// directions. Use the source geometry, independently of the fitted grid.
it('keeps Sportage hatch and quarter lenses separate on both sides and across three viewing angles', () => {
  const source = stock();
  const before = visible(source);
  const probes = [];
  for (const name of ['glass_34', 'glass_35']) {
    const mesh = source.getObjectByName(name) as T.Mesh;
    const g = mesh.geometry;
    const vertex = (i: number) =>
      new T.Vector3().fromBufferAttribute(g.attributes.position, g.index!.getX(i));
    for (const island of connected(g)) {
      const quarter = island.bounds.min.x < 1.9;
      const side = island.bounds.min.z < 0 ? -1 : 1;
      const largest = island.faces
        .map((i) => ({ i, t: new T.Triangle(vertex(i * 3), vertex(i * 3 + 1), vertex(i * 3 + 2)) }))
        .sort((a, b) => b.t.getArea() - a.t.getArea())
        .slice(0, 4);
      for (const { i, t } of largest)
        for (const turn of [-0.38, 0, 0.38]) {
          const angle = (quarter ? 1.2 : 0.33) + turn;
          const direction = new T.Vector3(
            Math.cos(angle),
            0.14,
            side * Math.sin(angle),
          ).normalize();
          const eye = t.getMidpoint(new T.Vector3()).add(direction);
          const ray = new T.Raycaster(eye, direction.negate(), 0, 1.14);
          const original = ray.intersectObjects(before, false)[0];
          expect(original?.object).toBe(mesh);
          expect(original.faceIndex).toBe(i);
          probes.push({ ray, distance: original.distance, quarter, side });
        }
    }
  }
  expect(probes).toHaveLength(96);
  // The tall rubber seals share one primitive with unrelated trim.
  // Probe every weatherstrip triangle centre visible on the original.
  const seal = source.getObjectByName('trim_29') as T.Mesh;
  const g = seal.geometry;
  const point = (i: number) =>
    new T.Vector3().fromBufferAttribute(g.attributes.position, g.index!.getX(i));
  const seams: T.Raycaster[] = [];
  for (const island of connected(g).filter((p) => p.faces.length === 32)) {
    const start = seams.length;
    for (const i of island.faces) {
      const centre = new T.Triangle(point(3 * i), point(3 * i + 1), point(3 * i + 2)).getMidpoint(
        new T.Vector3(),
      );
      const ray = new T.Raycaster(
        new T.Vector3(2.6, centre.y, centre.z),
        new T.Vector3(-1, 0, 0),
        0,
        0.72,
      );
      if (ray.intersectObjects(before, false)[0]?.object === seal) seams.push(ray);
    }
    expect(seams.length - start).toBeGreaterThanOrEqual(17);
  }
  expect(seams.length).toBeGreaterThanOrEqual(34);
  for (const style of ['Edge line', 'Pixel array', 'Twin rings'] as const) {
    const { body, c, lamps } = edit(source, style);
    buildAero(
      body,
      c,
      ['wheel_fl', 'wheel_rl'].map((n) => body.getObjectByName(n)!.position.x),
    );
    body.updateMatrixWorld(true);
    const after = visible(body);
    for (const ray of seams)
      expect(ray.intersectObjects(after, false)[0]?.object.name).toBe(seal.name);
    const owner = new Map<T.Object3D, T.Object3D>();
    for (const lamp of lamps) for (const m of visible(lamp)) owner.set(m, lamp);
    for (const { ray, distance, quarter, side } of probes) {
      const hit = ray.intersectObjects(after, false)[0];
      const lamp = owner.get(hit?.object);
      expect(lamp).toBeDefined();
      expect(lamp!.position.z * side).toBeGreaterThan(0);
      expect(lamp!.position.x < 1.95).toBe(quarter);
      expect(Math.abs(hit.distance - distance)).toBeLessThan(0.006);
    }
  }
}, 15000);

it('keeps both Sportage components intact when an insert or seal changes', () => {
  const source = stock();
  for (const damage of ['pose', 'corners', 'indices', 'seal']) {
    const copy = source.clone();
    const m = copy.getObjectByName(damage === 'seal' ? 'trim_29' : 'glass_35') as T.Mesh;
    m.geometry = m.geometry.clone();
    if (damage === 'pose') m.position.x += 0.01;
    if (damage === 'corners') m.geometry.translate(0, 0.002, 0);
    if (damage === 'indices') m.geometry.index!.setX(1, 0);
    if (damage === 'seal') m.geometry.translate(0, 0, 0.008);
    const { body, surround, insert } = edit(copy, 'Edge line');
    expect(surround.visible && insert.visible).toBe(true);
    expect(body.children.some((n) => n.name === 'rear Edge line')).toBe(false);
  }
});
