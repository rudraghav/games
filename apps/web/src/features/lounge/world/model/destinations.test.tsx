import { describe, expect, it } from 'vitest';
import { destinationOf, destinations, loungePath } from '@/shared/lounge-path';
import { LoungeWorld } from '../lounge-world';
import { bubbleWords } from './bubbles';
import { besideLandmark, centre, layoutFor, nearLandmark, places } from './destinations';
import { salon } from './layout';
import { buildGrid, findPath, isFree } from './navigation';
import { isTopDown } from './top-down';
import { isVenue, stops } from './venues';

describe('lounge destinations', () => {
  it('keeps existing links and rejects unregistered and repeated ids', () => {
    expect(layoutFor('salon')).toBe(salon);
    expect(loungePath('salon')).toBe('/lounge');
    expect(loungePath('salon', 't3')).toBe('/lounge/watch/t3');
    for (const input of ['unknown', 'salon/a', '__proto__', null, ['garden', 'reef']])
      expect(destinationOf(input)).toBe('salon');
    for (const id of destinations.slice(1)) {
      expect(loungePath(id, 't3')).toBe('/lounge/watch/t3?zone=' + id);
      expect(loungePath(id)).toBe('/lounge?zone=' + id);
    }
  });

  it.each(destinations.slice(1))(
    'can reach each table, the door and both sides of the object in %s',
    (id) => {
      const zone = layoutFor(id);
      const grid = buildGrid(zone);
      expect(isFree(zone, centre)).toBe(false);
      expect(isFree(zone, zone.spawn)).toBe(true);
      // From above you arrive at the edge of the middle, with the landmark in view.
      if (isTopDown(id)) expect(Math.hypot(zone.spawn.x, zone.spawn.z - centre.z)).toBeLessThan(9.5);
      else expect(nearLandmark(zone.spawn)).toBe(true);
      // The salon's fireplace cushions stay in the salon. The two older venues have seats round their
      // fire; from above there are benches.
      const fire = isVenue(id) && !isTopDown(id)
        ? stops[id].find((s) => s.id === 'firepit' || s.id === 'camp')!
        : null;
      const warm = zone.anchors.filter((anchor) => anchor.kind === 'hearth');
      expect(warm).toHaveLength(fire ? 4 : 0);
      for (const seat of warm) {
        expect(Math.hypot(seat.x - fire!.x, seat.z - fire!.z)).toBeLessThan(3);
        expect(isFree(zone, seat)).toBe(true);
        expect(findPath(grid, zone.spawn, seat).length).toBeGreaterThan(0);
      }
      for (const target of [
        ...zone.spots.flatMap((spot) => spot.seats),
        { x: 16, z: 0.5 },
        { x: -15, z: 0.5 },
      ]) {
        const beside = besideLandmark(target);
        expect(isFree(zone, beside)).toBe(true);
        expect(nearLandmark(beside)).toBe(true);
        expect(findPath(grid, target, beside).length).toBeGreaterThan(0);
        expect(findPath(grid, zone.spawn, target).length).toBeGreaterThan(0);
      }
    },
  );

  it.each(destinations.slice(1))('only a local, heard action animates %s', (id) => {
    const world = new LoungeWorld(layoutFor(id));
    const place = places[id];
    const me = { id: 'me', name: 'Asha', avatar: 0, frame: null };
    world.setProfile(me);
    world.setPeople([{ ...me, id: 'other', name: 'Ben' }], false);
    world.walkTo(besideLandmark(world.position), true);
    world.receive('other', { x: 2.5, z: 0.5, seat: null, held: null }, 0);
    const message = { id: 'hello', userId: 'other', body: place.token, sentAt: 100 };
    world.hear({ ...message, body: '/wave' }, 50);
    expect(world.landmarkActive(50)).toBe(false);
    world.hear(message, 100);
    expect(world.landmarkActive(100)).toBe(true);
    expect(world.landmarkLine).toBe('Ben ' + place.result);
    expect(bubbleWords(world.bubbles.get('other')!, 'Ben', 100)).toBe(world.landmarkLine);
    expect(world.landmarkActive(6110)).toBe(false);
    world.mute('other', true);
    expect(world.hear(message, 6500)).toBe(false);
    expect(world.landmarkActive(6500)).toBe(false);
    world.mute('other', false);
    world.setBlocked(['other']);
    expect(world.hear(message, 6700)).toBe(false);
    world.setBlocked([]);
    world.walkTo({ x: -16, z: 0.5 }, true);
    expect(world.hear(message, 6800)).toBe(false);
    world.said(place.token, 7000);
    expect(world.landmarkActive(7000)).toBe(false);
    world.walkTo(besideLandmark(world.position), true);
    world.said(place.token, 8000);
    expect(world.landmarkLine).toBe('Asha ' + place.result);
    expect(world.landmarkActive(8001)).toBe(true);
  });
});
