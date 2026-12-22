import { expect, it } from 'vitest';
import { classicMaps } from '@/games/last-local/classic-maps';
import { arcadeMaps, maps } from '@/games/last-local/maps';
import { createArena, createState } from '@/games/last-local/simulation';
import { spawn } from '@/games/last-local/sim-horde';
import { spit } from '@/games/last-local/sim-ballistics';
import { contracts, contractStart, contractMask } from '@/games/last-local/contracts';
import { bossFor } from '@/games/last-local/bosses';
import { cacheName } from '@/games/last-local/cache';
import { guns } from '@/games/last-local/weapons';
import { itinerary, resolveChoice } from '@/games/last-local/tour';
import { inside, clear, pointNav, buildNav } from '@/games/last-local/sim-geometry';
import { powerFor, unleash } from '@/games/last-local/special';
import { radar } from '@/games/last-local/radar';

it('keeps the 28 shared maps and offers six overhead maps with 99 total Arcade contracts', () => {
  expect(maps).toHaveLength(28);
  expect(arcadeMaps.filter((a) => a.overhead).map((a) => a.id)).toEqual([
    'yard',
    'field',
    'ward',
    'base',
    'farm',
    'hollow',
  ]);
  expect(arcadeMaps.flatMap((a) => contracts(a, true))).toHaveLength(99);
  expect(new Set(classicMaps.map((a) => powerFor(a).name)).size).toBe(4);
  expect(new Set(classicMaps.map((a) => bossFor(a).name)).size).toBe(4);
});
it.each(classicMaps)(
  'keeps $name reachable, with a useful shortcut, usable supply and local contracts',
  (a) => {
    const s = createState(a, guns[20], 224, true, true);
    expect(s.doors).toBeUndefined();
    expect(s.supplyCache?.wave).toBe(1);
    expect(cacheName(a.id)).not.toBe('Supply cache');
    expect(radar(a, s)).toContain(a.name + ' floor plan');
    const across = [
      { x: a.gate.x, y: a.gate.y - 1.5 },
      { x: a.gate.x, y: a.gate.y + 1.5 },
    ];
    for (const closed of [true, false]) {
      const nav = buildNav(closed ? [...a.blocks, a.gate] : a.blocks);
      expect(clear(across[0], across[1], nav.walls, 0.42)).toBe(!closed);
      for (const q of [...a.portals, a.spawn, a.shop, a.press, s.supplyCache!, ...across]) {
        expect(nav.walls.some((w) => inside(q, w, 0.42))).toBe(false);
        pointNav(nav, q, true);
        expect(nav.corners.every((c) => Number.isFinite(c.cost))).toBe(true);
      }
    }
    expect(a.hazards.some((h) => inside(s.supplyCache!, h, 0.55))).toBe(false);
    const start = contractStart(s);
    expect(start.goals).toHaveLength(3);
    expect(new Set(start.goals.map((goal) => goal.name)).size).toBe(3);
    const h = a.hazards[0];
    s.player.x = h.x;
    s.player.y = h.y;
    s.player.dashTime = 0.1;
    s.cues.push({ type: 'shot', x: h.x, y: h.y });
    s.time = h.offset - 0.2;
    expect(contractMask(s, start) & 1).toBe(0);
    s.time = h.offset + 0.1;
    expect(contractMask(s, start) & 1).toBe(1);
  },
);
it.each(classicMaps)(
  'begins a three-boss tour on $name, then changes arena and removes local effects',
  (a) => {
    const route = itinerary(a.id);
    expect(route[0]).toBe(a);
    expect(new Set(route.map((m) => bossFor(m).name)).size).toBe(3);
    const s = createArena(a, guns[9], 123, true, true);
    s.wave = 5;
    s.intermission = 3.5;
    s.kills = 42;
    s.tour = { origin: a.id, stage: 1, elapsed: 0 };
    expect(resolveChoice(s, 'continue')).toBe(true);
    expect(s.map).toBe(route[1]);
    expect(s.map.overhead).toBeFalsy();
    expect(s.special.spent).toBe(42);
    expect(s.player.primary?.gun).toBe(guns[9]);
  },
);
function arena(id: string) {
  const s = createArena(
    classicMaps.find((a) => a.id === id)!,
    guns[0],
    224,
    false,
    false,
  );
  s.wave = 3;
  s.kills = 8;
  s.player.angle = 0;
  s.time = 3;
  for (const x of [22, 18]) spawn(s, 'brute', { x, y: 15 });
  return s;
}
it('heals per target within sight and caps the ward benefit at 24', () => {
  const s = arena('ward');
  s.player.hp = 12;
  for (let i = 0; i < 6; i++) spawn(s, 'walker', { x: 20, y: 11 + i * 0.6 });
  spawn(s, 'walker', { x: 30, y: 15 });
  expect(unleash(s)).toBe(true);
  expect(s.player.hp).toBe(36);
  expect(s.enemies[0].frozen).toBeGreaterThan(2);
  expect(s.enemies.at(-1)?.frozen).toBe(0);
  expect(unleash(s)).toBe(false);
});
it('shatters plates only inside a forward breach lane', () => {
  const s = arena('base');
  spawn(s, 'walker', { x: 23, y: 17 });
  for (const e of s.enemies) {
    e.plate = 45;
    e.strain = 'armored';
  }
  expect(unleash(s)).toBe(true);
  expect(s.enemies.map((e) => e.plate)).toEqual([0, 45, 45]);
  expect(s.enemies.map((e) => e.maxHp - e.hp)).toEqual([124, 0, 0]);
});
it('harvest restores reserve for the primary even while using the backup', () => {
  const s = arena('farm');
  const slot = s.player.primary!;
  slot.reserve = slot.gun.reserve - 2;
  s.player.sidearm = true;
  expect(unleash(s)).toBe(true);
  expect(slot.reserve).toBe(slot.gun.reserve);
  expect(s.enemies.map((e) => e.maxHp - e.hp)).toEqual([65, 0]);
});
it('last rites removes nearby hostile fire and spares bosses from execution', () => {
  const s = arena('hollow');
  spawn(s, 'boss', { x: 20, y: 18 });
  const [victim, healthy, boss] = s.enemies;
  victim.hp = 60;
  boss.hp = 60;
  spit(s, victim);
  spit(s, healthy);
  spit(s, boss);
  s.shots[1].hostile = false;
  s.shots[2].x = 32;
  expect(unleash(s)).toBe(true);
  expect(victim.hp).toBe(0);
  expect(boss.hp).toBe(32);
  expect(healthy.hp).toBe(healthy.maxHp - 28);
  expect(s.shots.map((b) => b.hostile)).toEqual([false, true]);
});
it.each(classicMaps)('blocks $name power through a solid obstacle', (a) => {
  const s = arena(a.id);
  s.nav = buildNav([{ x: 21, y: 15, w: 0.3, h: 4 }]);
  expect(unleash(s)).toBe(true);
  expect(s.enemies[0].hp).toBe(s.enemies[0].maxHp);
});
