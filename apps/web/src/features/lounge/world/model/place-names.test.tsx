import { describe, expect, it } from 'vitest';
import { destinations } from '@/shared/lounge-path';
import { layoutFor } from './destinations';
import { clearOf, stepAside } from '../place-signs';
import { inFrontOf } from './layout';
import { isTopDown } from './top-down';
import { buildGrid, findPath, isFree } from './navigation';
import { nameAt, placeNames } from './place-names';
import { isVenue, stops } from './venues';

describe('the names on the map', () => {
  it.each(destinations)('leads to somewhere you can stand and walk to in %s', (id) => {
    const zone = layoutFor(id);
    const grid = buildGrid(zone);
    const from = inFrontOf(zone, 'portal', 2.2);
    for (const place of placeNames(id)) {
      // A fire or a carousel in the middle is walked to from whichever side you come.
      const middle = isTopDown(id) && Math.hypot(place.walk.x, place.walk.z - 0.5) < 0.1;
      if (!middle) expect(isFree(zone, place.walk), place.name).toBe(true);
      const path = findPath(grid, from, place.walk);
      const end = path[path.length - 1];
      expect(end && Math.hypot(end.x - place.walk.x, end.z - place.walk.z), place.name).toBeLessThan(
        middle ? 3 : 1,
      );
    }
  });

  it.each(destinations)('stays a short list of different names in %s', (id) => {
    const names = placeNames(id).map((place) => place.name);
    expect(new Set(names).size).toBe(names.length);
    // A room seen from above is twice as big, and its names are its map.
    expect(names.length).toBeLessThanOrEqual(isTopDown(id) ? 13 : 10);
  });

  it('names every activity in the rooms that have them, close up as well', () => {
    for (const id of destinations) {
      if (!isVenue(id)) continue;
      const always = placeNames(id).filter((place) => place.always);
      const own = always.filter((place) => place.id !== 'landmark');
      expect(own.map((place) => place.id)).toEqual(stops[id].map((stop) => stop.id));
    }
  });

  it('hangs a name over the far edge of its object, whichever way the map is turned', () => {
    const place = { ...placeNames('garden')[0], x: 4, z: 2, w: 6, d: 2 };
    expect(nameAt(place, 0)).toMatchObject({ x: 4, z: 1 });
    expect(nameAt(place, Math.PI / 2).x).toBeCloseTo(1);
  });

  it('moves a name off your own picture by the shorter way, and leaves the others alone', () => {
    const you = { x: 100, y: 100, w: 44, h: 56 };
    const name = (x: number, y: number) => ({ x, y, w: 80, h: 24 });
    const clear = (y: number) => Math.abs(y - you.y) >= (24 + 56) / 2;
    expect(stepAside(name(110, 90), you)).toBeLessThan(90);
    expect(stepAside(name(110, 112), you)).toBeGreaterThan(112);
    for (const y of [70, 90, 100, 112, 135]) expect(clear(stepAside(name(110, y), you))).toBe(true);
    expect(stepAside(name(220, 100), you)).toBe(100);
    expect(stepAside(name(110, 180), you)).toBe(180);
  });
  it('fades a name where someone stands on it, and only there', () => {
    const picture = { x: 100, y: 100, w: 46, h: 46 };
    const name = (x: number, y: number) => ({ x, y, w: 90, h: 28 });
    expect(clearOf(name(100, 100), [picture])).toBe(0);
    expect(clearOf(name(100, 60), [picture])).toBeLessThan(1);
    expect(clearOf(name(100, 40), [picture])).toBe(1);
    expect(clearOf(name(260, 100), [picture])).toBe(1);
    expect(clearOf(name(100, 100), [])).toBe(1);
  });
});
