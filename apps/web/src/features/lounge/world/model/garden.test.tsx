import { describe, expect, it } from 'vitest';
import { destinations } from '@/shared/lounge-path';
import { besideLandmark, centre, nearLandmark } from './destinations';
import { benchRect, fill, trail } from './floor-plan';
import {
  bamboo,
  crossings,
  garden,
  gardenPlan,
  isWater,
  KOI,
  koiAt,
  onDeck,
  paths,
  ring,
  rocks,
  trees,
} from './garden';
import { SEAT_DISTANCE, salon } from './layout';
import { buildGrid, findPath, isFree } from './navigation';
import { arrivalPoints } from './party-visit';

const grid = buildGrid(garden);
const reach = (from: { x: number; z: number }, to: { x: number; z: number }) =>
  findPath(grid, from, to).length > 0;

describe('the moonlit garden', () => {
  it('keeps the salon tables, seats, anchors, door and wall fixtures', () => {
    const seats = (zone: typeof salon) => zone.spots.map((s) => [s.id, s.seats.length]);
    expect(seats(garden)).toEqual(seats(salon));
    const ids = (zone: typeof salon) =>
      zone.anchors.filter((a) => a.kind !== 'hearth').map((a) => a.id);
    expect(ids(garden)).toEqual(ids(salon));
    expect(garden.portal).toBe(salon.portal);
    expect(garden.jukebox).toBe(salon.jukebox);
    expect(garden.guestbook).toBe(salon.guestbook);
    for (const spot of garden.spots)
      for (const seat of spot.seats)
        expect(Math.hypot(seat.x - spot.x, seat.z - spot.z)).toBeCloseTo(SEAT_DISTANCE, 2);
  });

  it('lets a guest walk to every seat, bench, standing spot, fixture and side of the pool', () => {
    for (const place of [
      ...garden.anchors,
      { id: 'door', x: 16, z: 0.5 },
      { id: 'cabinet', x: 15.6, z: 6.1 },
    ]) {
      expect(isFree(garden, place), place.id).toBe(true);
      expect(reach(garden.spawn, place), place.id).toBe(true);
    }
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24;
      const beside = besideLandmark({ x: 12 * Math.cos(a), z: 0.5 + 12 * Math.sin(a) });
      expect(isFree(garden, beside)).toBe(true);
      expect(nearLandmark(beside)).toBe(true);
    }
  });

  it('crosses the water only on decking and stones, and joins every bank', () => {
    const banks = {
      north: { x: 1, z: -5.4 },
      south: { x: 1.4, z: 6.7 },
      west: { x: -11, z: 1.3 },
      east: { x: 9, z: 0 },
    };
    for (const [name, bank] of Object.entries(banks)) expect(isFree(garden, bank), name).toBe(true);
    const list = Object.values(banks);
    for (const a of list)
      for (const b of list) {
        if (a === b) continue;
        const route = findPath(grid, a, b);
        expect(route.length).toBeGreaterThan(0);
        let from = a;
        for (const to of route) {
          for (let t = 0; t <= 1; t += 0.05) {
            const [x, z] = [from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t];
            expect(isWater(x, z), `${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
          }
          from = to;
        }
      }
    // Each crossing is wide enough for two people to pass.
    for (const { line } of Object.values(crossings))
      for (const [x, z] of line) expect(isWater(x, z) || !isFree(garden, { x, z })).toBe(false);
    for (const { width } of Object.values(crossings)) expect(width).toBeGreaterThanOrEqual(1.9);
    expect(isFree(garden, centre)).toBe(false);
    expect(isWater(-5, 4)).toBe(true);
    expect(isFree(garden, { x: -5, z: 4 })).toBe(false);
  });

  it('keeps planting off the paths, and the two quiet places off the through routes', () => {
    const through = paths.slice(0, 5).map(({ line, width }) => ({ far: trail(line), width }));
    for (const { far, width } of through) {
      for (const [x, z, r] of rocks) expect(far(x, z) - r * 0.8).toBeGreaterThan(width / 2 - 0.45);
      for (const [x, z] of trees) expect(far(x, z)).toBeGreaterThan(width / 2 + 0.4);
      for (const b of bamboo) expect(far(b.x, b.z)).toBeGreaterThan(width / 2 + 0.4);
      for (const bench of gardenPlan.benches) {
        const { minX, maxX, minZ, maxZ } = benchRect(bench);
        const closest = Math.min(
          ...[minX, bench.x, maxX].flatMap((x) => [minZ, bench.z, maxZ].map((z) => far(x, z))),
        );
        expect(closest).toBeGreaterThan(width / 2 - 0.3);
      }
    }
  });

  it('swims every koi in water, and brings all of them to the pool to feed', () => {
    for (let i = 0; i < KOI; i++)
      for (let t = 0; t < 60; t += 1.7) {
        const fed = koiAt(i, t, 1);
        expect(Math.hypot(fed.x, fed.z - 0.5)).toBeLessThan(ring.inner);
        const { x, z, heading } = koiAt(i, t, 0);
        expect(Number.isFinite(heading)).toBe(true);
        expect(isWater(x, z) || onDeck(x, z), `fish ${i} at ${t}`).toBe(true);
      }
  });

  it('covers an area with rectangles that do not overlap', () => {
    const inside = (x: number, z: number) => Math.hypot(x, z) < 2;
    const rects = fill(inside, { minX: -3, maxX: 3, minZ: -3, maxZ: 3 });
    const area = rects.reduce(
      (n, o) =>
        n + (o.kind === 'rect' ? (o.rect.maxX - o.rect.minX) * (o.rect.maxZ - o.rect.minZ) : 0),
      0,
    );
    expect(area).toBeGreaterThan(12);
    expect(area).toBeLessThan(13.1);
    expect(rects.length).toBeLessThan(24);
  });
});

it.each(destinations)(
  'gives each of fifty private guests a free place of their own in %s',
  (id) => {
    const points = arrivalPoints(id);
    expect(points).toHaveLength(50);
    for (const [i, a] of points.entries())
      for (const b of points.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.45);
  },
);
