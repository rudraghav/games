import { expect, it } from 'vitest';
import * as T from 'three';
import { buildAero } from './Aero';
import { obstructed, shellParts } from './WingBacking';
import { bodyKit } from './hardware';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';
import { buildOptics } from './Optics';
import { factory, carById } from './model';
import { wingFoot } from './Wing';
import { uprightSupport, mountContact } from './WingFit';
import { removeStockSpoiler } from './FactorySpoiler';

const customMounts = [
  ['formodelt', 0, 'trim_62'],
  ['arinomad', 0, 'trim_engine'],
  ['audr18', 1320, 'body_8'],
  ['fordmodeltspeedster', 0, 'body_3'],
  ['forf-150baja', 0, 'body_14'],
  ['lancrally037classic', 12, 'body_0'],
] as const;
const mounts = [
  ...customMounts,
  ['renars19f1', 4538, 'trim_2'],
  ['mclamcl36gulf', 25539, 'trim_5'],
  ['fordgtlemans', 21749, 'body_8'],
  ['audr8lmp', 224, 'body_8'],
  ['nisskyliner33gt-r', 1704, 'body_41'],
  ['astodb9standard', 1760, 'body_5'],
  ['alpia110classic', 0, 'body_6'],
  ['bmw320igranturismo', 2784, 'body_0'],
  ['c10step66', 0, 'body_bed'],
  ['catsuper7', 0, 'body_0'],
  ['ferr512trstandard', 0, 'body_0'],
  ['fia126p', 0, 'body_6'],
  ['fordmodelbpickup', 0, 'trim_1'],
  ['lamveneno', 16769, 'trim_37'],
  ['mazrx-7imsagto', 1960, 'body_26'],
  ['mclmp46f1', 584, 'body_0'],
  ['p919', 448, 'body_12'],
  ['renar26f1', 67, 'body_0'],
  ['tesmodelx', 0, 'body_17'],
  ['toyogt-onets020', 108, 'body_0'],
  ['ulster31', 0, 'body_main'],
] as const;

it.each(mounts)(
  '%s seats the actual fitted GT hardware on retained surfaces',
  (model, faces, surface) => {
    const source = decodeRig(model);
    bindRig(source, model);
    const c = {
      ...factory(model),
      wing: 'GT' as const,
      headlightStyle: 'Matrix LED' as const,
      tailStyle: 'Edge line' as const,
      lamps: true,
    };
    const body = source.clone();
    const original = source.children.slice();
    expect(removeStockSpoiler(source, { model, wing: 'Stock' })).toBe(0);
    expect(removeStockSpoiler(source.clone(), { model, wing: 'Delete' })).toBe(faces);
    expect(preparePanels(body, c).spoilerFaces).toBe(faces);
    buildOptics(body, c);
    const info = carById(model);
    const fit = uprightSupport(body, info, wingFoot(c, info.width, c.wingWidth / 100));
    if (!fit) throw Error('Missing support');
    const retained = body.children.filter((o) => o.visible);
    bodyKit(body, c, []);
    body.updateMatrixWorld(true);
    const group = body.getObjectByName('GT wing')!;
    expect(group.position.x).toBeCloseTo(fit.seat.x, 5);
    expect(group.getObjectsByProperty('name', 'GT blade')).toHaveLength(1);
    const ray = new T.Raycaster();
    function verify(v: T.Vector3, rear = false) {
      ray.set(
        v.clone().setComponent(rear ? 0 : 1, 5),
        new T.Vector3(rear ? -1 : 0, rear ? 0 : -1, 0),
      );
      const hit = ray.intersectObjects(retained).find((h) => h.object.visible);
      expect(hit?.object.name).toBe(surface);
      return hit!.point;
    }
    if (fit.adapter) {
      const rear = fit.adapter.rear;
      const pads = group.getObjectsByProperty(
        'name',
        rear ? 'Tailgate plate' : 'Contour pad',
      ) as T.Mesh[];
      expect(pads).toHaveLength(2);
      for (const pad of pads) {
        const p = pad.geometry.attributes.position;
        expect(p.count).toBe(fit.adapter.fixture === 'rear' ? 126 + 3 * 24 : 126);
        for (let i = 0; i < 63; i++) {
          const v = new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(pad.matrixWorld);
          const hit = verify(v, rear);
          expect(rear ? hit.x - v.x : hit.y - v.y).toBeCloseTo(0.003, 4);
        }
      }
    } else if (fit.rail) {
      const pads = group.getObjectsByProperty('name', 'Bed rail pad') as T.Mesh[];
      expect(pads).toHaveLength(2);
      for (const side of [-1, 1])
        for (const u of [-0.054, 0, 0.054])
          for (const dz of [-0.5, 0, 0.5]) {
            const rail = fit.rail,
              contact = side < 0 ? rail.left : rail.right;
            const z = dz * rail.padWidth;
            const hit = verify(new T.Vector3(rail.x + u, 0, side * rail.radius + z));
            expect(
              Math.abs(hit.y - contact.y - contact.dx * u - contact.dz * z),
            ).toBeLessThanOrEqual(0.005);
          }
    } else {
      if (!fit.direct || !('footprint' in fit.direct)) throw Error('Missing deck plate');
      const seat = fit.direct;
      expect(seat.footprint).toBe(true);
      for (const side of [-1, 1]) {
        const pad = mountContact(side, seat, c.wingHeight / 100);
        for (const x of [-0.0775, -0.055, -0.028, 0, 0.028, 0.055, 0.0775])
          for (const z of [-0.0405, 0, 0.0405]) {
            const v = new T.Vector3(x, 0, z).applyEuler(new T.Euler(...pad.turn));
            v.add(new T.Vector3(seat.x, seat.y + pad.offset, seat.feet * side));
            expect(Math.abs(verify(v).y - v.y)).toBeLessThanOrEqual(0.006);
          }
      }
    }
    expect(source.children.every((o, i) => o === original[i])).toBe(true);
    expect(source.getObjectByName('GT wing')).toBeUndefined();
  },
  20000,
);

it('refuses the entire GT-One cut if the inner endplate faces change', () => {
  const body = decodeRig('toyogt-onets020');
  bindRig(body, 'toyogt-onets020');
  const outer = (body.getObjectByName('body_0') as T.Mesh).geometry;
  const inside = (body.getObjectByName('interior_1') as T.Mesh).geometry;
  const index = inside.index!;
  index.setX(0, index.getX(0) + 1);
  expect(removeStockSpoiler(body, { model: 'toyogt-onets020', wing: 'GT' })).toBe(0);
  expect((body.getObjectByName('body_0') as T.Mesh).geometry).toBe(outer);
  expect((body.getObjectByName('interior_1') as T.Mesh).geometry).toBe(inside);
});

it.each(customMounts)(
  '%s keeps the two GT pads after both bumper and sill edits but rejects obstruction',
  (model, removed, panel) => {
    const body = decodeRig(model);
    bindRig(body, model);
    const c = {
      ...factory(model),
      wing: 'GT',
      headlightStyle: 'Matrix LED',
      tailStyle: 'Edge line',
      lamps: true,
      frontBumper: 'Circuit',
      rearBumper: 'GT',
      skirtStyle: 'Vented',
    } as const;
    const { spoilerFaces, wingFaces } = preparePanels(body, c);
    expect(spoilerFaces).toBe(removed);
    buildOptics(body, c);
    const axles = ['fl', 'rl'].map((k) => body.getObjectByName('wheel_' + k)!.position.x);
    const fit = buildAero(body, c, axles, wingFaces);
    const info = carById(model);
    const probe = () =>
      uprightSupport(body, info, wingFoot(c, info.width, c.wingWidth / 100))?.adapter;
    const seat = probe()!;
    expect(seat.left.samples).toHaveLength(63);
    expect(seat.right.samples).toHaveLength(63);
    const fixed = body.getObjectByName(panel)!;
    fixed.visible = false;
    expect(probe()).toBeUndefined();
    fixed.visible = true;
    const obstacle = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.08));
    obstacle.name = 'Guide pane';
    obstacle.position.set(seat.x, seat.y + 0.12, 0.1);
    body.add(obstacle);
    expect(probe()).toBeUndefined();
    obstacle.removeFromParent();
    expect(probe()?.station).toBe(seat.station);
    const retained = shellParts(body);
    bodyKit(body, c, axles, fit?.mounts);
    body.updateMatrixWorld(true);
    const blade = new T.Box3().setFromObject(body.getObjectByName('GT blade')!);
    expect(obstructed(retained, [blade])).toBe(false);
  },
);
