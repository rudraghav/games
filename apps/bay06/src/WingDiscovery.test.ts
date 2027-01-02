import { expect, it } from 'vitest';
import * as T from 'three';
import { bodyKit } from './hardware';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';
import { buildOptics } from './Optics';
import { factory, carById } from './model';
import { wingFoot } from './Wing';
import { uprightSupport } from './WingFit';
import { removeStockSpoiler } from './FactorySpoiler';
import { obstructed, shellParts } from './WingBacking';
import { candidateBlades } from './WingDiscovery';

const assemblies = {
  astodb9standard: 1760,
  'nisskyliner33gt-r': 1704,
  mach1: 5096,
  nissilvias15: 8097,
  koenregerastandard: 256,
  mercmontegoclassic: 6336,
  mitslancerevolutionix: 262,
  masegranturismomcstradale: 636,
  bugveyron: 688,
  toymr2w20: 838,
  audr8lmsgt3: 350,
  por911gt3r: 724,
  formustanggt500kr: 12004,
  plymroadrunnerclassic: 100,
  hennvenomgt: 2483,
  paganizondac12: 11990,
  fer599gto: 9274,
  mclap1gtr: 1300,
  maz787b: 508,
  mer190eevolution: 7275,
  audr8lmp: 224,
  toycelica: 1132,
  mcla720scoupe: 284,
  fordgtlemans: 21749,
  'nisgtpzx-t': 68,
  audiquattrour: 100,
  z240: 316,
  chap2h: 2308,
  renars19f1: 4538,
  mclamcl36gulf: 25539,
  pors911rwb: 280,
};

it.each(Object.entries(assemblies))(
  '%s loses the complete reviewed assembly and seats a single GT blade',
  (model, faces) => {
    const source = decodeRig(model);
    bindRig(source, model);
    const info = carById(model);
    const c = {
      ...factory(model),
      frontBumper: 'Circuit' as const,
      wing: 'GT' as const,
      headlightStyle: 'Matrix LED' as const,
      tailStyle: 'Edge line' as const,
      lamps: true,
    };
    const body = source.clone();
    expect(removeStockSpoiler(source, { model, wing: 'Stock' })).toBe(0);
    const deleted = source.clone();
    expect(removeStockSpoiler(deleted, { model, wing: 'Delete' })).toBe(faces);
    const { wingFaces, spoilerFaces } = preparePanels(body, c);
    expect(spoilerFaces).toBe(faces);
    if (model === 'renars19f1') expect(wingFaces).toBe(6362);
    if (model === 'mclamcl36gulf') expect(wingFaces).toBe(30132);
    buildOptics(body, c);
    const support = uprightSupport(body, info, wingFoot(c, info.width, c.wingWidth / 100));
    expect(
      support?.adapter ||
        support?.rail ||
        support?.mast ||
        (support?.direct && 'footprint' in support.direct && support.direct.footprint),
    ).toBeTruthy();
    const retained = shellParts(body);
    bodyKit(body, c, []);
    body.updateMatrixWorld(true);
    const blade = new T.Box3().setFromObject(body.getObjectByName('GT blade')!);
    expect(obstructed(retained, [blade])).toBe(false);
    expect(body.getObjectsByProperty('name', 'GT blade')).toHaveLength(1);
    expect(removeStockSpoiler(source.clone(), { model, wing: 'Delete' })).toBe(faces);
  },
);

it.each(Object.keys(assemblies).filter((id) => id !== 'pors911rwb' && id !== 'nisskyliner33gt-r'))(
  'finds the high transverse airfoil on %s without trusting node naming',
  (model) => {
    const src = decodeRig(model);
    bindRig(src, model);
    const info = carById(model);
    const blades = candidateBlades(src, info);
    const after = src.clone();
    removeStockSpoiler(after, { model, wing: 'Delete' });
    const kept = candidateBlades(after, info);
    expect(blades.some(({ box }) => !kept.some((k) => k.box.equals(box)))).toBe(true);
  },
);

it.each([
  ['pors911rwb', 'body_2', 8, 0.971, 0.971],
  ['nisskyliner33gt-r', 'body_41', 28, 1.019, 1.04],
] as const)(
  'closes both %s lid openings after detaching the moulded pylons',
  (model, mesh, added, low, high) => {
    const src = decodeRig(model);
    bindRig(src, model);
    const cut = src.clone();
    removeStockSpoiler(cut, { model, wing: 'Delete' });
    cut.updateMatrixWorld(true);
    const panel = cut.getObjectByName(mesh) as T.Mesh;
    const { index, attributes } = panel.geometry;
    const point = (i: number) =>
      new T.Vector3()
        .fromBufferAttribute(attributes.position, index!.getX(i))
        .applyMatrix4(panel.matrixWorld);
    for (let i = index!.count - 3 * added; i < index!.count; i += 3) {
      const face = new T.Triangle(point(i), point(i + 1), point(i + 2));
      const mid = face.getMidpoint(new T.Vector3());
      const probe = new T.Raycaster(new T.Vector3(mid.x, 3, mid.z), new T.Vector3(0, -1, 0));
      expect(probe.intersectObject(panel)[0].point.y).toBeCloseTo(mid.y, 5);
      expect(face.getNormal(new T.Vector3()).y).toBeGreaterThan(0.92);
      expect(mid.y).toBeGreaterThanOrEqual(low);
      expect(mid.y).toBeLessThanOrEqual(high + 0.0005);
    }
  },
);

it('rejects the entire MCL36 assembly when only its last panel changes topology', () => {
  const model = 'mclamcl36gulf';
  const source = decodeRig(model);
  bindRig(source, model);
  const test = source.clone();
  const panel = test.getObjectByName('body_17') as T.Mesh;
  panel.geometry = panel.geometry.clone();
  const indices = panel.geometry.index!;
  indices.setX(0, (indices.getX(0) + 1) % panel.geometry.attributes.position.count);
  const originals = test.children.map((child) => [child, (child as T.Mesh).geometry] as const);
  expect(removeStockSpoiler(test, { model, wing: 'GT' })).toBe(0);
  for (const [obj, geometry] of originals) {
    expect(obj.parent).toBe(test);
    expect((obj as T.Mesh).geometry).toBe(geometry);
  }
});

it.each(['nisskyliner33gt-r', 'astodb9standard'])(
  'clears the stock %s blade, stays and trim before building GT hardware',
  (model) => {
    const source = decodeRig(model);
    bindRig(source, model);
    const modified = source.clone();
    removeStockSpoiler(modified, { model, wing: 'GT' });
    const sweep = new T.Box3(new T.Vector3(1.79, 1.07, -0.86), new T.Vector3(2.4, 1.44, 0.86));
    const top = (body: T.Group) => {
      body.updateMatrixWorld(true);
      const ray = new T.Raycaster(new T.Vector3(2.101, 3, 0.08), new T.Vector3(0, -1, 0));
      return ray.intersectObject(body).find((h) => h.object.visible)!.point.y;
    };
    expect(top(source)).toBeGreaterThan(1.12);
    expect(top(modified)).toBeLessThan(1.05);
    expect(top(modified)).toBeGreaterThan(0.84);
    expect(obstructed(shellParts(modified), [sweep])).toBe(false);
  },
);

it.each(['brawnbgp001', 'alpa522', 'fersf23', 'mclmcl60'])(
  'seats both %s tail lamps below the stock and GT wing',
  (model) => {
    const source = decodeRig(model);
    bindRig(source, model);
    const info = carById(model);
    for (const wing of ['GT', 'Stock'] as const) {
      const body = source.clone();
      const c = {
        ...factory(model),
        wing,
        headlightStyle: 'Matrix LED' as const,
        tailStyle: 'Edge line' as const,
        lamps: true,
      };
      preparePanels(body, c);
      const retained = body.children.slice();
      buildOptics(body, c);
      body.updateMatrixWorld(true);
      const lamps = body.getObjectsByProperty('name', 'rear Edge line');
      expect(lamps).toHaveLength(2);
      for (const lamp of lamps) {
        const { x, y, z } = lamp.position;
        const ray = new T.Raycaster(new T.Vector3(4, y, z), new T.Vector3(-1, 0, 0));
        const backing = ray.intersectObjects(retained).find((v) => v.object.visible);
        expect(Math.abs(backing!.point.x - x)).toBeLessThan(0.007);
        const pane = lamp.getObjectByName('Guide pane')!;
        const lens = ray.intersectObject(pane)[0];
        expect(lens.point.x).toBeGreaterThan(backing!.point.x);
      }
      if (wing === 'GT') {
        const support = uprightSupport(body, info, wingFoot(c, info.width, c.wingWidth / 100));
        expect(support?.adapter?.fixture).toBe('gearbox');
        expect(support?.adapter?.left.samples).toHaveLength(63);
        expect(support?.adapter?.right.samples).toHaveLength(63);
        bodyKit(body, c, []);
        expect(body.getObjectsByProperty('name', 'GT blade')).toHaveLength(1);
      }
    }
  },
);

it('retires both R18 planes, side plates and stays, and closes the fin at its original boundary', () => {
  const model = 'audr18',
    source = decodeRig(model);
  bindRig(source, model);
  const body = source.clone();
  expect(removeStockSpoiler(body, { model, wing: 'Delete' })).toBe(1320);
  expect(body.getObjectByName('spoiler_9')).toBeUndefined();
  const channel = new T.Box3(new T.Vector3(2.105, 0.793, -0.86), new T.Vector3(2.35, 1.14, 0.86));
  expect(obstructed(shellParts(source), [channel])).toBe(true);
  expect(obstructed(shellParts(body), [channel])).toBe(false);
  const mesh = body.getObjectByName('body_8') as T.Mesh;
  const { attributes, index } = mesh.geometry;
  const point = (i: number) =>
    new T.Vector3()
      .fromBufferAttribute(attributes.position, index!.getX(i))
      .applyMatrix4(mesh.matrixWorld);
  expect(index!.count / 3).toBe(34414 - 1200 + 10);
  for (let i = index!.count - 30; i < index!.count; i += 3) {
    const face = new T.Triangle(point(i), point(i + 1), point(i + 2));
    expect(face.getNormal(new T.Vector3()).x).toBeGreaterThan(0);
    expect(Math.abs(face.getMidpoint(new T.Vector3()).z)).toBeLessThan(0.01);
  }
});

it('retires the high 037 lip while preserving the painted deck already underneath', () => {
  const model = 'lancrally037classic',
    source = decodeRig(model);
  bindRig(source, model);
  const body = source.clone();
  expect(removeStockSpoiler(body, { model, wing: 'Delete' })).toBe(12);
  for (const z of [-0.68, -0.45, -0.1, 0.1, 0.45, 0.68]) {
    const ray = new T.Raycaster(new T.Vector3(1.78, 2, z), new T.Vector3(0, -1, 0));
    const hit = (b: T.Group) => ray.intersectObject(b.getObjectByName('body_0')!)[0].point.y;
    expect(hit(source)).toBeGreaterThan(0.87);
    expect(hit(body)).toBeGreaterThan(0.782);
    expect(hit(body)).toBeLessThan(0.826);
  }
});
