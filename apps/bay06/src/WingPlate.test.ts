import { expect, it } from 'vitest';
import * as T from 'three';
import { canDeleteWing, removeStockSpoiler } from './FactorySpoiler';
import { carById, factory } from './model';
import { decodeRig } from './Rig.test-utils';
import { wingFoot } from './Wing';
import { deckContact, mountContact, uprightSupport } from './WingFit';
import { fitPlates } from './WingPlate';

const rigs = [
  ['fiatpuntomkii', 98],
  ['honciviceg6', 48],
  ['jiotcaspitaclassic', 8],
  ['koeagerars', 2264],
  ['lamgallardo', 6562],
  ['opelmanta400', 360],
] as const;

it.each(rigs)(
  '%s removes all approved spoiler parts and seats both complete feet',
  (model, faces) => {
    const source = decodeRig(model);
    const stock = source.children.filter((c) => c.name.startsWith('spoiler_'));
    expect(stock.length).toBeGreaterThan(0);
    expect(canDeleteWing(model)).toBe(true);
    expect(removeStockSpoiler(source, { model, wing: 'Stock' })).toBe(0);
    // A stale last member must prevent the earlier members from being
    // removed. This matters on the six-piece Gallardo assembly.
    const changed = source.clone();
    const tail = changed.getObjectByName(stock.at(-1)!.name) as T.Mesh;
    tail.geometry = tail.geometry.clone();
    const index = tail.geometry.index!;
    index.setX(0, (index.getX(0) + 1) % tail.geometry.attributes.position.count);
    expect(removeStockSpoiler(changed, { model, wing: 'GT' })).toBe(0);
    expect(changed.children.length).toBe(source.children.length);
    const deleted = source.clone();
    expect(removeStockSpoiler(deleted, { model, wing: 'Delete' })).toBe(faces);
    const car = { ...factory(model), wing: 'GT' as const };
    const body = source.clone();
    expect(removeStockSpoiler(body, car)).toBe(faces);
    for (const o of stock) {
      expect(source.getObjectByName(o.name)).toBe(o);
      expect(body.getObjectByName(o.name)).toBeUndefined();
      expect(deleted.getObjectByName(o.name)).toBeUndefined();
    }
    // Inspect the stock footprint from above. A mesh tagged spoiler can
    // include an entire hatch. Keep a deck or glazing beneath these cuts.
    const envelope = new T.Box3();
    for (const o of stock) envelope.expandByObject(o);
    const probe = new T.Raycaster();
    let tested = 0;
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 7; j++) {
        const point = new T.Vector3().lerpVectors(envelope.min, envelope.max, (i + 0.5) / 5);
        point.z = T.MathUtils.lerp(envelope.min.z, envelope.max.z, (j + 0.5) / 7);
        point.y = 3;
        probe.set(point, new T.Vector3(0, -1, 0));
        const hits = probe.intersectObject(source);
        if (!hits[0]?.object.name.startsWith('spoiler_')) continue;
        const back = hits.find((h) => !h.object.name.startsWith('spoiler_'));
        expect(back?.object.name).toMatch(/^(body|trim|glass)/);
        expect(hits[0].point.y - back!.point.y).toBeLessThan(0.5);
        tested++;
      }
    expect(tested).toBeGreaterThan(0);
    const info = carById(model);
    const nominal = wingFoot(car, info.width, car.wingWidth / 100);
    const fit = uprightSupport(body, info, nominal);
    if (!fit?.direct || !('footprint' in fit.direct)) throw new Error('Missing deck support');
    const seat = fit.direct;
    expect(seat.footprint).toBe(true);
    const original = deckContact(body, info.length / 2 - 0.259, info.deck, nominal, info)!;
    if (['fiatpuntomkii', 'honciviceg6', 'koeagerars', 'lamgallardo'].includes(model))
      expect(original.x !== seat.x || original.feet !== seat.feet).toBe(true);

    // Independent rays through the same pitch and roll the renderer uses.
    body.updateMatrixWorld(true);
    const ray = new T.Raycaster();
    for (const side of [-1, 1]) {
      const pad = mountContact(side, seat, 0.2);
      for (const u of [-0.0775, -0.055, -0.028, 0, 0.028, 0.055, 0.0775]) {
        for (const v of [-0.0405, 0, 0.0405]) {
          const at = new T.Vector3(u, 0, v).applyEuler(new T.Euler(...pad.turn));
          ray.set(
            new T.Vector3(seat.x + at.x, 3, seat.feet * side + at.z),
            new T.Vector3(0, -1, 0),
          );
          const hit = ray.intersectObject(body)[0];
          expect(hit.object.name).toMatch(/^(body|trim|metal)/);
          expect(Math.abs(hit.point.y - seat.y - pad.offset - at.y)).toBeLessThanOrEqual(0.006);
        }
      }
    }
  },
);

it('does not confuse a centre strip with a whole footprint or reuse a removed support', () => {
  const mesh = new T.Mesh(new T.BoxGeometry(0.3, 0.1, 1.3).translate(1, 0.95, 0));
  mesh.name = 'body_0';
  const parent = new T.Group();
  parent.add(mesh);
  const foot = { y: 1, dx: 0, dz: 0 };
  const seat = { x: 1, feet: 0.4, y: 1, left: foot, right: foot, adjusted: false };
  expect(fitPlates(parent, 1, 0.4, seat).footprint).toBe(true);
  mesh.geometry = new T.BoxGeometry(0.085, 0.1, 1.3).translate(1, 0.95, 0);
  expect(fitPlates(parent, 1, 0.4, seat).footprint).toBe(false);
  mesh.geometry = new T.BoxGeometry(0.3, 0.1, 1.3).translate(1, 0.95, 0);
  const obstruction = new T.Mesh(new T.BoxGeometry(0.28, 0.03, 0.4).translate(1, 1.03, 0.4));
  obstruction.name = 'glass_window';
  parent.add(obstruction);
  expect(fitPlates(parent, 1, 0.4, seat).footprint).toBe(false);
  obstruction.visible = false;
  expect(fitPlates(parent, 1, 0.4, seat).footprint).toBe(true);
});
