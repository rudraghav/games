import { describe, expect, it } from 'vitest';
import { besideLandmark, centre, layoutFor, nearLandmark } from './destinations';
import { SEAT_DISTANCE, salon } from './layout';
import { buildGrid, findPath, isFree } from './navigation';
import { arrivalPoints } from './party-visit';
import { benchRect } from './floor-plan';
import { coral, orbits, planets, planters, roomPlans, shelter } from './room-plans';

const rooms = ['terrace', 'reef', 'stars'] as const;

describe.each(rooms)('the %s floor plan', (id) => {
  const zone = layoutFor(id);
  const grid = buildGrid(zone);
  const plan = roomPlans[id];

  it('keeps the salon tables, seats, anchors, door and wall fixtures', () => {
    expect(zone.spots.map((s) => [s.id, s.seats.length])).toEqual(
      salon.spots.map((s) => [s.id, s.seats.length]),
    );
    expect(zone.anchors.map((a) => a.id)).toEqual(
      salon.anchors.filter((a) => a.kind !== 'hearth').map((a) => a.id),
    );
    expect(zone.portal).toBe(salon.portal);
    expect(zone.jukebox).toBe(salon.jukebox);
    expect(zone.guestbook).toBe(salon.guestbook);
    for (const spot of zone.spots)
      for (const seat of spot.seats)
        expect(Math.hypot(seat.x - spot.x, seat.z - spot.z)).toBeCloseTo(SEAT_DISTANCE, 2);
  });

  it('lets a guest walk to every seat, bench, standing spot, fixture and side of the middle', () => {
    for (const place of [
      ...zone.anchors,
      { id: 'door', x: 16, z: 0.5 },
      { id: 'cabinet', x: 15.6, z: 6.1 },
    ]) {
      expect(isFree(zone, place), place.id).toBe(true);
      expect(findPath(grid, zone.spawn, place).length, place.id).toBeGreaterThan(0);
    }
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24;
      const beside = besideLandmark({ x: 12 * Math.cos(a), z: 0.5 + 12 * Math.sin(a) });
      expect(isFree(zone, beside)).toBe(true);
      expect(nearLandmark(beside)).toBe(true);
    }
    expect(isFree(zone, centre)).toBe(false);
  });

  it('leaves room between tables, benches and walls', () => {
    const tables = Object.values(plan.tables);
    for (const [i, a] of tables.entries()) {
      for (const b of tables.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(plan.pad + 0.6);
      expect(Math.abs(a.x)).toBeLessThan(18 - plan.pad / 2);
      expect(Math.abs(a.z)).toBeLessThan(12 - plan.pad / 2);
      for (const bench of plan.benches) {
        const { minX, maxX, minZ, maxZ } = benchRect(bench);
        const near = Math.hypot(
          a.x - Math.max(minX, Math.min(maxX, a.x)),
          a.z - Math.max(minZ, Math.min(maxZ, a.z)),
        );
        expect(near).toBeGreaterThan(plan.pad / 2 - 0.1);
      }
    }
  });

  it('gives fifty private guests a free place to arrive', () => {
    for (const p of arrivalPoints(id).slice(0, 50)) {
      expect(isFree(zone, p)).toBe(true);
      expect(findPath(grid, zone.spawn, p).length).toBeGreaterThan(0);
    }
  });
});

it('keeps the terrace benches that face the brazier inside the dry shelter', () => {
  for (const bench of roomPlans.terrace.benches.slice(0, 3)) {
    const { minX, maxX, minZ, maxZ } = benchRect(bench);
    expect(minX).toBeGreaterThanOrEqual(shelter.minX);
    expect(maxX).toBeLessThanOrEqual(shelter.maxX);
    expect(minZ).toBeGreaterThanOrEqual(shelter.minZ);
    expect(maxZ).toBeLessThanOrEqual(shelter.maxZ);
  }
  expect(planters.length).toBeGreaterThan(0);
});

it('opens every coral alcove toward the pearl', () => {
  for (const [i, table] of Object.values(roomPlans.reef.tables).entries()) {
    const inward = Math.atan2(centre.z - table.z, centre.x - table.x);
    for (const head of coral.filter((c) => c.alcove === i)) {
      const a = Math.atan2(head.z - table.z, head.x - table.x);
      const apart = Math.abs(Math.atan2(Math.sin(a - inward), Math.cos(a - inward)));
      expect(apart).toBeGreaterThan(1.6);
    }
  }
});

it('stands every observatory table and planet on a painted orbit', () => {
  for (const { x, z } of [...Object.values(roomPlans.stars.tables), ...planets]) {
    const far = Math.hypot(x - centre.x, z - centre.z);
    expect(Math.min(...orbits.map((r) => Math.abs(r - far)))).toBeLessThan(0.01);
  }
});
