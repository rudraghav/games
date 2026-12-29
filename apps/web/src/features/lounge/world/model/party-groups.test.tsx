import { describe, expect, it } from 'vitest';
import { CIRCLE_MEMBERS as WIRE_MEMBERS } from '@games/api-client/house-party';
import { destinations } from '@/shared/lounge-path';
import { besideLandmark, layoutFor } from './destinations';
import { wallBetween } from './hearing';
import type { Point } from './layout';
import { canWalkTo, isFree } from './navigation';
import { goForDrink, partyWorld } from './party-visit';
import { isVenue, stops } from './venues';
import {
  CIRCLE_MEMBERS,
  Goodbyes,
  formation,
  gatherings,
  ringRadius,
  stepAside,
  voiceScope,
  widestGap,
} from './party-groups';

const group = (hostId: string, memberIds: string[], open = true) => ({ hostId, memberIds, open });
const at = (entries: Record<string, [number, number]>) =>
  new Map(Object.entries(entries).map(([id, [x, z]]) => [id, { x, z }]));

describe('circles seen across the room', () => {
  it('holds as many people as the server does', () => {
    expect(CIRCLE_MEMBERS).toBe(WIRE_MEMBERS);
  });

  it('draws one ring round people standing together, with who is talking', () => {
    const [ring] = gatherings(
      [group('a', ['a', 'b', 'c'])],
      at({ a: [0, 0], b: [2, 0], c: [1, 1.7], stranger: [1, 0.6] }),
      'stranger',
      new Set(['b', 'stranger']),
    );
    expect(ring).toMatchObject({ id: 'a', count: 3, open: true, mine: false });
    expect(ring.x).toBeCloseTo(1);
    expect(ring.members.filter((m) => m.speaking).map((m) => m.id)).toEqual(['b']);
    // The way in never lies on top of a member.
    for (const member of ring.members)
      expect(Math.abs(Math.sin((member.angle - ring.gap) / 2))).toBeGreaterThan(0.4);
  });

  it('leaves out a member who wandered off, and any ring of one', () => {
    const groups = [group('a', ['a', 'b', 'c'], false)];
    const [ring] = gatherings(groups, at({ a: [0, 0], b: [1.5, 0], c: [14, 8] }), 'c');
    expect(ring.members.map((m) => m.id)).toEqual(['a', 'b']);
    expect(ring).toMatchObject({ count: 3, mine: true, open: false });
    expect(gatherings(groups, at({ a: [0, 0], b: [9, 0], c: [-9, 8] }), 'c')).toEqual([]);
    expect(gatherings(groups, at({ a: [0, 0] }), 'c')).toEqual([]);
  });

  it('shows no way into a full circle', () => {
    const ids = Array.from({ length: CIRCLE_MEMBERS }, (_, i) => 'p' + i);
    const people = new Map(ids.map((id, i) => [id, { x: Math.cos(i), z: Math.sin(i) }]));
    expect(gatherings([group('p0', ids)], people, 'x')[0].open).toBe(false);
  });

  it('opens towards the viewer when several spaces are as wide', () => {
    expect(widestGap([0, Math.PI])).toBeCloseTo(Math.PI / 2);
    expect(widestGap([0, Math.PI], Math.PI * 1.5)).toBeCloseTo(Math.PI * 1.5);
    expect(widestGap([0, 1, 2])).toBeCloseTo(1 + Math.PI + 0);
  });

  it.each(destinations)('stands everyone round the same ring on free floor in %s', (id) => {
    const zone = layoutFor(id);
    let even = 0;
    for (const side of [
      { x: 9, z: 0 },
      { x: -9, z: 1 },
      { x: 1, z: 9 },
    ])
      for (const count of [2, 3, 4, 5, 8]) {
        const host = besideLandmark(side);
        const places = formation(zone, host, count);
        expect(places).toHaveLength(count);
        expect(places[0]).toEqual(host);
        // Every device works out the same circle.
        expect(formation(zone, host, count)).toEqual(places);
        if (count <= 5) for (const p of places.slice(1)) expect(isFree(zone, p)).toBe(true);
        const middle = {
          x: places.reduce((sum, p) => sum + p.x, 0) / count,
          z: places.reduce((sum, p) => sum + p.z, 0) / count,
        };
        const reach = places.map((p) => Math.hypot(p.x - middle.x, p.z - middle.z));
        if (
          [undefined, 1.65].some((elbow) =>
            reach.every((r) => Math.abs(r - ringRadius(count, elbow)) < 0.01),
          )
        )
          even++;
        // Where the floor is too narrow for a true ring, nobody is left in the middle of it.
        for (const [index, p] of places.entries()) {
          expect(reach[index]).toBeGreaterThan(0.6);
          for (const other of places.slice(0, index))
            expect(Math.hypot(p.x - other.x, p.z - other.z)).toBeGreaterThan(1.1);
        }
      }
    expect(even).toBeGreaterThanOrEqual(5);
  });

  it.each(destinations)(
    'keeps faces apart and everyone in the ring, wherever it starts in %s',
    (id) => {
      const zone = layoutFor(id);
      const { minX, maxX, minZ, maxZ } = zone.bounds;
      for (const count of [5, 8]) {
        let spots = 0;
        let crowded = 0;
        for (let x = minX + 1; x < maxX; x += 1.7)
          for (let z = minZ + 1; z < maxZ; z += 1.7) {
            const host = { x, z };
            if (!isFree(zone, host) || !canWalkTo(zone, host)) continue;
            spots++;
            const places = formation(zone, host, count);
            // Any closer and one face covers the next, seen from the slanted camera.
            if (
              places.some((a, i) =>
                places.slice(0, i).some((b) => Math.hypot(a.x - b.x, a.z - b.z) < 1.42),
              )
            )
              crowded++;
            const ids = places.map((_, i) => 'p' + i);
            const people = new Map(places.map((p, i) => ['p' + i, p]));
            expect(gatherings([group('p0', ids)], people, 'x')[0].members).toHaveLength(count);
          }
        expect(spots).toBeGreaterThan(50);
        expect(crowded / spots).toBeLessThan(0.05);
      }
    },
  );

  it('leaves nearly every name in view under its face', () => {
    let circles = 0;
    let hidden = 0;
    for (const id of destinations) {
      const zone = layoutFor(id);
      const { minX, maxX, minZ, maxZ } = zone.bounds;
      for (let x = minX + 1; x < maxX; x += 2.3)
        for (let z = minZ + 1; z < maxZ; z += 2.3) {
          const host = { x, z };
          if (!isFree(zone, host) || !canWalkTo(zone, host)) continue;
          for (const count of [4, 5, 6]) {
            circles++;
            const places = formation(zone, host, count);
            // A name reaches 1 below its face's middle. Depth looks 0.82 as long from the camera.
            hidden += places.filter((p) =>
              places.some((other) => {
                const below = (other.z - p.z) * 0.82;
                return below > 0 && below < 1.55 && Math.abs(other.x - p.x) < 0.85;
              }),
            ).length;
          }
        }
    }
    expect(circles).toBeGreaterThan(1000);
    expect(hidden / circles).toBeLessThan(0.4);
  });

  it.each(destinations)('finds room for a second circle a few steps away in %s', (id) => {
    const zone = layoutFor(id);
    const from = besideLandmark({ x: 9, z: 0 });
    const spot = stepAside(zone, from, [from]);
    expect(spot).not.toBeNull();
    expect(isFree(zone, spot!)).toBe(true);
    expect(wallBetween(id, from, spot!)).toBeFalsy();
    expect(Math.hypot(spot!.x - from.x, spot!.z - from.z)).toBeGreaterThan(3.9);
  });

  it('keeps an open circle on the floor’s own voice', () => {
    expect(voiceScope({ id: 'c', open: false })).toBe('c');
    expect(voiceScope({ id: 'c', open: true })).toBeNull();
    expect(voiceScope({ id: null, open: false })).toBeNull();
    expect(voiceScope(null)).toBeNull();
  });
});

describe('goodbyes', () => {
  it('tells only the people someone was talking with, and only for a moment', () => {
    const seen = new Goodbyes();
    seen.accept([group('a', ['a', 'b', 'c'])], 0);
    expect(seen.from('b')).toBeUndefined();
    seen.accept([group('a', ['a', 'c'])], 1000);
    expect(seen.from('b')).toEqual(['a', 'b', 'c']);
    expect(seen.from('a')).toBeUndefined();
    seen.accept([group('a', ['a', 'c'])], 9100);
    expect(seen.from('b')).toBeUndefined();
  });

  it('is no goodbye when they moved to another circle', () => {
    const seen = new Goodbyes();
    seen.accept([group('a', ['a', 'b', 'c'])], 0);
    seen.accept([group('a', ['a', 'c']), group('d', ['d', 'b'])], 1000);
    expect(seen.from('b')).toBeUndefined();
  });
});

describe('grabbing a drink', () => {
  const self = { id: 'me', name: 'Asha', avatar: 1, frame: null };
  const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  it.each(destinations)('walks you well away from the circle you left in %s', (zone) => {
    const world = partyWorld(zone, self, 0, true);
    // Leave from the door, and from wherever that first drink took you.
    for (let turn = 0; turn < 2; turn++) {
      const from = { ...world.position };
      const circle = [
        { x: from.x + 1.3, z: from.z },
        { x: from.x - 1.3, z: from.z },
      ];
      goForDrink(zone, world, true, circle);
      expect(canWalkTo(world.zone, world.position)).toBe(true);
      const bar = isVenue(zone) && stops[zone].find((s) => s.id === 'bar' || s.id === 'chai');
      if (bar) expect(far(world.position, bar.approach)).toBeLessThan(1);
      else for (const mate of circle) expect(far(world.position, mate)).toBeGreaterThan(4);
    }
  });
});
