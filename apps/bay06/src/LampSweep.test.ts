import { it, expect } from 'vitest';
import * as T from 'three';
import { decodeRig } from './Rig.test-utils';
import { bindRig } from './vehicle';
import { buildOptics } from './Optics';
import { replaceLens } from './OpticsReplace';
import { lensType } from './OpticsFit';
import { cars, factory } from './model';

it.each([
  ['toyogrsupraa90', 'headlight_12'],
  ['lexulfastandard', 'trim_10'],
  ['nissskyliner32gt-r', 'trim_2'],
])('replaces both complete lenses of %s and retains indicators', (id, name) => {
  const source = decodeRig(id);
  bindRig(source, id);
  const model = source.clone();
  const original = source.getObjectByName(name)!;
  const stock = new T.Box3().setFromObject(original);
  buildOptics(model, { ...factory(id), headlightStyle: 'Matrix LED', lamps: true });
  expect(original.visible).toBe(true);
  expect(model.getObjectByName(name)?.visible).toBe(false);
  const pair = model.children.filter((m) => m.name === 'front Matrix LED');
  expect(pair.length).toBe(2);
  const extent = new T.Box3();
  for (const lamp of pair) {
    expect(lamp.userData.seat).toBe('measured');
    extent.expandByObject(lamp);
  }
  for (const key of ['min', 'max'] as const) {
    expect(extent[key].distanceTo(stock[key])).toBeLessThan(0.025);
  }
  if (id === 'nissskyliner32gt-r') {
    const marker = model.getObjectByName('trim_3') as T.Mesh;
    expect(marker.visible).toBe(true);
    expect(marker.geometry).toBe((source.getObjectByName('trim_3') as T.Mesh).geometry);
  }
});

it('clips a coarse quad whose corners miss the socket, preserving UV and the opposite end', () => {
  const body = new T.Group();
  const source = new T.PlaneGeometry(0.6, 0.4).rotateY(Math.PI / 2).translate(2, 0, 0.55);
  const front = new T.Mesh(source),
    rear = new T.Mesh(source);
  front.name = 'headlight_1';
  rear.name = 'taillight_2';
  front.position.x = -4;
  body.add(front, rear);
  const opening = {
    inverse: new T.Matrix4().makeTranslation(-2, 0, -0.55),
    width: 0.3,
    height: 0.18,
    round: false,
  };
  for (const node of [front, rear]) replaceLens(node, body, opening, new T.MeshBasicMaterial());
  expect(front.geometry).toBe(source);
  expect(rear.geometry).not.toBe(source);
  expect(source.index?.count).toBe(6);
  expect(rear.geometry.attributes.uv.count).toBe(rear.geometry.attributes.position.count);
  body.updateMatrixWorld(true);
  const hit = (y: number) =>
    new T.Raycaster(new T.Vector3(3, y, 0.55), new T.Vector3(-1, 0, 0)).intersectObject(rear);
  expect(hit(0)).toHaveLength(0);
  expect(hit(0.14).length).toBeGreaterThan(0);
});

it.skipIf(!process.env.BAY06_AUDIT_LAMPS)(
  'measures tagged lamp replacement on decoded rigs',
  () => {
    const tally = {
      front: { tagged: 0, replaced: 0, measured: 0 },
      rear: { tagged: 0, replaced: 0, measured: 0 },
    };
    const samples = cars.map((c) => c.id);
    for (const id of samples) {
      const source = decodeRig(id);
      // Shared trim becomes separate factory lenses during editor binding.
      // An unbound file has neither the lens nodes nor their measured seats.
      bindRig(source, id);
      const model = source.clone();
      const originals: { node: T.Mesh; geometry: T.BufferGeometry; kind: 'front' | 'rear' }[] = [];
      model.traverse((node) => {
        if (!(node instanceof T.Mesh)) return;
        const kind = lensType(node.name);
        if (kind === 'front' || kind === 'rear')
          originals.push({ node, geometry: node.geometry, kind });
      });
      buildOptics(model, {
        ...factory(id),
        headlightStyle: 'Matrix LED',
        tailStyle: 'Edge line',
        lamps: true,
      });
      for (const kind of ['front', 'rear'] as const) {
        const lenses = originals.filter((o) => o.kind === kind);
        const replaced = lenses.some(
          (o) => !o.node.parent || !o.node.visible || o.node.geometry !== o.geometry,
        );
        const measured = model.children.some(
          (o) => o.userData.lamp === kind && o.userData.seat === 'measured',
        );
        if (lenses.length) tally[kind].tagged++;
        if (replaced) tally[kind].replaced++;
        if (measured) tally[kind].measured++;
      }
    }
    console.log('survey', samples.length, JSON.stringify(tally));
    expect(tally.front.measured).toBeGreaterThanOrEqual(349);
    expect(tally.rear.measured).toBeGreaterThanOrEqual(264);
    expect(tally.front.replaced).toBeGreaterThanOrEqual(385);
    expect(tally.rear.replaced).toBeGreaterThanOrEqual(309);
  },
  120000,
);
