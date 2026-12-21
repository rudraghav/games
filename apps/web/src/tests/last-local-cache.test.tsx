import { describe, expect, it } from 'vitest';
import { cacheName, cacheStyle, hitCache, setupCache } from '@/games/last-local/cache';
import { maps } from '@/games/last-local/maps';
import { clear, distance, inside, pointNav } from '@/games/last-local/sim-geometry';
import { advanceShots } from '@/games/last-local/sim-ballistics';
import { updateMarket } from '@/games/last-local/sim-market';
import { createState } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';

describe('Last Local supply caches', () => {
  it('marks every destination with a distinct cache name', () => {
    expect(maps).toHaveLength(28);
    expect(new Set(maps.map((m) => cacheName(m.id))).size).toBe(maps.length);
    expect(new Set(maps.map((m) => cacheStyle(m.id))).size).toBe(4);
  });
  it.each(maps)(
    'places $name supplies on safe floor reachable before buying the shortcut',
    (map) => {
      const s = createState(map, guns[0], 23);
      const box = s.supplyCache!;
      expect(box).toMatchObject({ opened: false, wave: 1 });
      expect(box).toEqual(createState(map, guns[1], 121, true, true).supplyCache);
      expect(s.gateOpen).toBe(false);
      expect(s.nav.walls.some((w) => inside(box, w, 0.9))).toBe(false);
      expect(map.hazards.some((h) => inside(box, h, 0.9))).toBe(false);
      expect(inside(box, map.hazards[0], 2.1)).toBe(true);
      expect(distance(box, map.spawn)).toBeGreaterThan(4);
      for (const p of [map.press, map.shop, ...map.portals, ...s.pickups])
        expect(distance(p, box)).toBeGreaterThan(2);
      pointNav(s.nav, map.spawn);
      const reachable =
        clear(box, map.spawn, s.nav.walls, 0.42) ||
        s.nav.corners.some((c) => Number.isFinite(c.cost) && clear(box, c, s.nav.walls, 0.42));
      expect(reachable).toBe(true);
    },
  );
  it.each(['health', 'ammo', 'scrap'] as const)(
    'drops %s once per wave and requires collection',
    (kind) => {
      const s = createState(maps[0], guns[0], 91);
      const box = s.supplyCache!;
      const p = s.player,
        slot = p.primary!;
      s.pickups = [];
      if (kind === 'health') p.hp -= 40;
      if (kind !== 'scrap') slot.reserve -= 5;
      const before = { ...p, primary: { ...slot } },
        seed = s.seed;
      const from = { x: box.x - 2, y: box.y },
        to = { x: box.x + 2, y: box.y };
      hitCache(s, from, { x: box.x - 1, y: box.y });
      expect(box.opened).toBe(false);
      hitCache(s, from, to);
      setupCache(s);
      hitCache(s, to, from);
      expect(s.seed).toBe(seed);
      expect(s.supplyCache).toBe(box);
      expect(box.opened).toBe(true);
      expect(s.pickups).toHaveLength(1);
      expect(s.pickups[0]).toMatchObject({ x: box.x, y: box.y, kind });
      updateMarket(s, 0.01);
      expect(p).toEqual(before);
      p.x = box.x;
      p.y = box.y;
      updateMarket(s, 0.01);
      expect(s.pickups).toHaveLength(0);
      expect(p.hp).toBe(before.hp + (kind === 'health' ? 32 : 0));
      expect(p.scrap).toBe(kind === 'scrap' ? 20 : 0);
      expect(slot.reserve).toBe(kind === 'ammo' ? slot.gun.reserve : before.primary.reserve);
      s.wave++;
      setupCache(s);
      expect(s.supplyCache).toMatchObject({ wave: 2, opened: false });
    },
  );
  it('ignores hostile shots and never absorbs a friendly round', () => {
    const s = createState(maps[0], guns[0], 71);
    s.enemies = [];
    const box = s.supplyCache!;
    const bullet = {
      x: box.x - 1,
      y: box.y,
      vx: 20,
      vy: 0,
      range: 10,
      hitId: -1,
      delay: 0,
      bounce: false,
      color: '#fff',
      effect: 'plain' as const,
      extra: 'plain' as const,
      damage: 12,
      hostile: true,
    };
    s.shots.push({ ...bullet });
    advanceShots(s, 0.1);
    expect(box.opened).toBe(false);
    s.shots = [{ ...bullet, hostile: false }];
    advanceShots(s, 0.1);
    expect(box.opened).toBe(true);
    expect(s.shots[0].x).toBeCloseTo(box.x + 1);
    expect(s.shots[0].damage).toBe(12);
    expect(s.player.hp).toBe(s.player.maxHp);
  });
});
