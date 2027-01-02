import { expect, it } from 'vitest';
import * as T from 'three';
import { canDeleteWing, removeStockSpoiler } from './FactorySpoiler';
import { bodyKit } from './hardware';
import { carById, factory } from './model';
import { decodeRig } from './Rig.test-utils';
import { wingFoot } from './Wing';
import { uprightSupport } from './WingFit';
import { mounts } from './WingStyles';

const rigs = [
  ['forp69', 'body_wing', 2173],
  ['buigsx455', 'spoiler_29', 6876],
  ['niskenmeri', 'spoiler_28', 2688],
  ['ponfierogt', 'spoiler_39', 6240],
  ['toymarkii', 'spoiler_5', 336],
] as const;

it.each(rigs)(
  '%s removes only the reviewed rear wing and keeps the replacement supported',
  (model, key, faces) => {
    const source = decodeRig(model);
    const stock = source.getObjectByName(key) as T.Mesh;
    const box = new T.Box3().setFromObject(stock);
    expect(box.min.x).toBeGreaterThan(source.getObjectByName('wheel_rl')!.position.x);
    expect(box.min.y).toBeGreaterThan(0.64);
    expect(box.min.z).toBeLessThan(-0.5);
    expect(box.max.z).toBeGreaterThan(0.5);
    expect(canDeleteWing(model)).toBe(true);
    expect(removeStockSpoiler(source, { model, wing: 'Stock' })).toBe(0);
    // A revised asset with identical counts may no longer have the same roles.
    const changed = source.clone();
    const replacement = changed.getObjectByName(key) as T.Mesh;
    replacement.geometry = replacement.geometry.clone();
    const index = replacement.geometry.index!;
    index.setX(0, (index.getX(0) + 1) % replacement.geometry.attributes.position.count);
    expect(removeStockSpoiler(changed, { model, wing: 'GT' })).toBe(0);
    expect(changed.getObjectByName(key)).toBe(replacement);

    const deleted = source.clone();
    const before = deleted.children.filter((node) => node.name !== key);
    expect(removeStockSpoiler(deleted, { model, wing: 'Delete' })).toBe(faces);
    expect(deleted.getObjectByName(key)).toBeUndefined();
    expect(deleted.children.every((obj, i) => obj === before[i])).toBe(true);
    expect(deleted.children.length).toBe(before.length);
    const info = carById(model),
      car = factory(model);
    for (const mount of mounts) {
      const c = { ...car, wing: 'GT' as const, wingOptions: { ...car.wingOptions, mount } };
      const body = source.clone();
      expect(removeStockSpoiler(body, c)).toBe(faces);
      const support = uprightSupport(body, info, wingFoot(c, info.width, c.wingWidth / 100));
      expect(support?.direct, mount).toBeDefined();
      const seat = support!.direct!;
      // Independent ray hits on both sides of the actual retained deck.
      const ray = new T.Raycaster();
      for (const side of [-1, 1]) {
        const pad = side < 0 ? seat.left : seat.right;
        for (const dx of [-0.028, 0, 0.028]) {
          ray.set(
            new T.Vector3(seat.x + dx, info.height + 1, side * seat.feet),
            new T.Vector3(0, -1, 0),
          );
          const hit = ray.intersectObject(body)[0];
          expect(hit.object.name).toMatch(/^(body|trim|metal)/);
          expect(Math.abs(hit.point.y - (pad.y + dx * pad.dx))).toBeLessThan(dx ? 0.01 : 0.0005);
        }
      }
      bodyKit(body, c, []);
      body.updateMatrixWorld(true);
      expect(body.getObjectByName(key)).toBeUndefined();
      const wing = body.getObjectByName('GT wing')!;
      expect(wing.position.x).toBeCloseTo(seat.x);
      const stands = wing.children.filter((o) => o.name === mount + ' mount');
      expect(stands).toHaveLength(2);
      for (const stand of stands) expect(Math.abs(stand.position.z)).toBeCloseTo(seat.feet);
      const blade = new T.Box3().setFromObject(wing.getObjectByName('GT blade')!);
      expect(blade.min.y).toBeGreaterThan(seat.y + 0.1);
    }
    expect(source.getObjectByName(key)).toBe(stock);
  },
);
