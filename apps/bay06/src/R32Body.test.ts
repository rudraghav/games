import { expect, it } from 'vitest';
import * as T from 'three';
import { bodyKit } from './hardware';
import { buildAero } from './Aero';
import { carById, factory } from './model';
import { bindR32Windows, dressR32Body } from './R32Body';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';
import { fitWindows } from './WindowFit';

const id = 'nissskyliner32gt-r';
it('isolates the grey R32 window material without projecting prints onto the mirrors', () => {
  const source = decodeRig(id);
  bindRig(source, id);
  const panes = fitWindows(source, carById(id));
  const glass = source.getObjectByName('glass_r32') as T.Mesh;
  const mirror = source.getObjectByName('mirror_glass_r32') as T.Mesh;
  expect(glass.geometry.index!.count).toBe(78 * 3);
  expect(mirror.geometry.index!.count).toBe(8 * 3);
  expect(mirror.geometry.attributes.windowUV).toBeUndefined();
  const mirrors = new T.Box3().setFromObject(mirror, true);
  expect(mirrors.max.z).toBeGreaterThan(0.99);
  expect(mirrors.min.z).toBeLessThan(-0.99);
  expect(panes.bounds.every((b) => b.z > 0 && b.w > 0)).toBe(true);
  const uv = glass.geometry.attributes.windowUV;
  expect(new Set(Array.from({ length: uv.count }, (_, i) => uv.getZ(i)))).toEqual(
    new Set([1, 2, 3, 4]),
  );
  expect(source.getObjectByName('trim_4')).toBeUndefined();
  const { position, normal } = glass.geometry.attributes;
  const corners = new Map<string, T.Vector3>();
  for (let i = 0; i < position.count; i++) {
    const key = new T.Vector3().fromBufferAttribute(position, i).toArray().join('/');
    const axis = new T.Vector3().fromBufferAttribute(normal, i);
    expect(axis.length()).toBeCloseTo(1, 5);
    expect(axis.dot(corners.get(key) ?? axis)).toBeGreaterThan(0.99999);
    corners.set(key, axis);
  }

  const changed = decodeRig(id);
  const original = changed.getObjectByName('trim_4') as T.Mesh;
  original.geometry.index!.setX(0, original.geometry.index!.getX(0) + 1);
  bindR32Windows(changed, id);
  expect(changed.getObjectByName('glass_r32')).toBeUndefined();
  expect(changed.getObjectByName('trim_4')).toBe(original);
});

it.each(['Stock', 'Vented'] as const)(
  'follows the real door and retained %s sill contours on both sides',
  (skirtStyle) => {
    const source = decodeRig(id);
    bindRig(source, id);
    const c = { ...factory(id), skirtStyle };
    const body = source.clone();
    preparePanels(body, c);
    const axles = ['wheel_fl', 'wheel_rl'].map((k) => body.getObjectByName(k)!.position.x);
    buildAero(body, c, axles);
    dressR32Body(body, c);
    body.updateMatrixWorld(true);
    const gaps = body.getObjectByName('Door shuts')!;
    expect(!!body.getObjectByName('Sill reveal')).toBe(skirtStyle === 'Stock');
    expect(body.getObjectByName('Head restraint')!.userData.tab).toBe('Cabin');
    expect(source.getObjectByName('Door shuts')).toBeUndefined();
    const shields = body.getObjectByName('Front arch returns')!;
    for (const side of [-1, 1]) {
      const ray = new T.Raycaster(new T.Vector3(-1.05, 0.37, side * 0.77), new T.Vector3(1, 0, 0));
      const wall = ray.intersectObject(shields)[0].point;
      expect(wall.x).toBeGreaterThan(-0.96);
      expect(wall.x).toBeLessThan(-0.93);
    }
    const points = [
      [-0.681, 0.668],
      [-0.683, 0.462],
      [0.554, 0.654],
      [0.545, 0.789],
      [0, 0.443],
    ];
    if (skirtStyle === 'Stock') points.push([0, 0.281], [0, 0.224]);
    const panels = ['body_0', 'trim_1'].map((k) => body.getObjectByName(k)!);
    for (const side of [-1, 1])
      for (const [x, y] of points) {
        const ray = new T.Raycaster(new T.Vector3(x, y, side * 1.4), new T.Vector3(0, 0, -side));
        const donor = ray.intersectObjects(panels)[0];
        const hit = ray.intersectObject(gaps)[0];
        expect(hit, `side ${side} at ${x},${y}`).toBeDefined();
        expect(donor.distance - hit.distance).toBeCloseTo(0.0012, 5);
      }
  },
);

it('keeps the R32 mirror reshaping compatible with full spoiler removal and a single GT blade', () => {
  const source = decodeRig(id);
  bindRig(source, id);
  const axles = ['wheel_fl', 'wheel_rl'].map((k) => source.getObjectByName(k)!.position.x);
  for (const wing of ['Stock', 'Delete', 'GT'] as const) {
    const c = { ...factory(id), wing };
    const body = source.clone();
    expect(preparePanels(body, c).spoilerFaces).toBe(wing === 'Stock' ? 0 : 100);
    const shell = body.getObjectByName('body_0') as T.Mesh;
    const p = shell.geometry.attributes.position;
    let top = 0;
    for (let i = 0; i < p.count; i++) if (p.getX(i) > 1.78) top = Math.max(top, p.getY(i));
    if (wing === 'Stock') expect(top).toBeGreaterThan(1.08);
    else expect(top).toBeLessThan(0.96);

    const kit = buildAero(body, c, axles);
    bodyKit(body, c, axles, kit?.mounts);
    expect(body.getObjectsByProperty('name', 'GT blade')).toHaveLength(wing === 'GT' ? 1 : 0);
  }
});
