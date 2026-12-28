import { expect, it } from 'vitest';
import { gunDetail } from '@/games/last-local/armory';
import { drillPair, rangeSession } from '@/games/last-local/armory-range';
import { combatVfx } from '@/games/last-local/combat-vfx';
import { grass, maps } from '@/games/last-local/maps';
import { motionView } from '@/games/last-local/presentation';
import { advanceShots } from '@/games/last-local/sim-ballistics';
import { spawn } from '@/games/last-local/sim-horde';
import type { Bullet } from '@/games/last-local/sim-model';
import { createArena } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { View } from '@/games/last-local/world';

const planet = guns.find((g) => g.id === 'little-planet')!;
const rocket = guns.find((g) => g.id === 'firecracker')!;
function lab(team = false) {
  const s = createArena(grass, planet, 49, true, false, team ? rocket : undefined);
  s.wave = 1;
  for (const y of [10, 11.6, 8.4, 12.6, 13.5]) {
    spawn(s, 'walker', { x: 10, y });
    Object.assign(s.enemies.at(-1)!, { hp: 1000, maxHp: 1000, radius: 0.45 });
  }
  const fire = (volley: number, effect: Bullet['effect'], extra: Bullet['extra'] = 'plain') => {
    s.cues.length = 0;
    s.shots = [
      {
        x: 8,
        y: 10,
        vx: 40,
        vy: 0,
        color: '#ffaaff',
        family: 'Launcher',
        hostile: false,
        effect,
        extra,
        volley,
        damage: 10,
        range: 10,
        hitId: -1,
        bounce: false,
        delay: 0,
      },
    ];
    advanceShots(s, 0.05);
    expect(s.cues.filter((c) => c.type === 'blast')).toHaveLength(1);
    return s.cues.find((c) => c.type === 'blast')!;
  };
  return { s, fire };
}
it('charges only in sight, checks cover again at detonation and spends a mark once', () => {
  const { s, fire } = lab();
  const [direct, near, blocked, far, outside] = s.enemies;
  const wall = { x: 10, y: 9.2, w: 2, h: 0.1 };
  s.nav.walls.push(wall);
  const seed = s.seed;
  fire(1, 'vortex');
  expect(direct.gravityUntil).toBe(1.8);
  expect(near.gravityUntil).toBe(1.8);
  expect(near.impulseY).toBeLessThan(0);
  expect(blocked.gravityUntil).toBeUndefined();
  expect(far.gravityUntil).toBe(1.8);
  expect(outside.gravityUntil).toBeUndefined();
  wall.y = 10.8;
  s.time = 1.799;
  expect(fire(2, 'splash').collapsed).toBe(1);
  expect(direct.hp).toBe(956);
  expect(near.hp).toBe(1000);
  expect(blocked.hp).toBeLessThan(1000);
  expect(far.hp).toBe(1000);
  s.nav.walls.length = 0;
  expect(fire(3, 'splash').collapsed).toBe(1);
  expect(direct.hp).toBe(946);
  expect(near.hp).toBeCloseTo(1000 - 24 - 10 * (0.9 - 0.18 * Math.hypot(0.52, 1.6)));
  expect(fire(4, 'splash').collapsed).toBeUndefined();
  expect(s.run).toMatchObject({ collapses: 2, hits: 4 });
  expect(s.seed).toBe(seed);
});
it('requires a later volley, expires exactly on the boundary and never changes partner damage', () => {
  const { s, fire } = lab();
  expect(fire(1, 'vortex', 'splash').collapsed).toBeUndefined();
  s.time = 0.36;
  expect(fire(1, 'vortex', 'splash').collapsed).toBeUndefined();
  expect(fire(2, 'vortex', 'splash').collapsed).toBe(3);
  s.time = 0.36 + 1.8;
  expect(fire(3, 'splash').collapsed).toBeUndefined();
  expect(s.enemies[0].hp).toBe(936);
  const team = lab(true);
  team.fire(1, 'vortex');
  expect(team.s.enemies.every((e) => e.gravityUntil === undefined)).toBe(true);
  expect(team.fire(2, 'splash').collapsed).toBeUndefined();
  expect(team.s.run.collapses).toBeUndefined();
  expect(team.s.enemies[0].hp).toBe(980);
});
it('a quick-reload payload and the slower Supernova shell share one trigger', () => {
  const { s, tick } = rangeSession(maps[0], planet, false, true);
  tick();
  expect(s.shots.map((b) => b.volley)).toEqual([1, 1]);
  for (let i = 0; i < 36; i++) tick();
  expect(s.shots).toHaveLength(0);
  expect(s.run.volleys).toBe(1);
  expect(s.run.collapses).toBeUndefined();
  for (let i = 0; i < 50; i++) tick();
  expect(s.run.collapses).toBeGreaterThan(0);
});
it('starts solo Open Field with a compatible different-family gun, using the original seeded draw', () => {
  for (const g of guns.filter((g) => g.effect === 'vortex' || g.effect === 'splash')) {
    for (const seed of [1, 49, 654321]) {
      const s = createArena(grass, g, seed, true, false);
      const [first, second] = s.pickups.filter((p) => p.gun).map((p) => p.gun!);
      expect(first.effect).toBe(g.effect === 'vortex' ? 'splash' : 'vortex');
      expect(new Set([first.family, second.family, g.family]).size).toBe(3);
      expect(s.seed).toBe(createArena(grass, guns[0], seed, true, false).seed);
    }
  }
});
it('runs every advertised gravity drill in both paces, including two shots from the same Supernova', () => {
  for (const g of guns.filter((g) => g.effect === 'vortex' || g.effect === 'splash'))
    for (const forged of [false, true]) {
      const pair = drillPair(g, forged)!;
      // Forged Soda Pop keeps its original chill + shatter drill.
      if (g.evoEffect === 'frost' && forged) {
        expect(pair[1].id).toBe('bullet-train');
        continue;
      }
      expect(pair[0].effect).toBe('vortex');
      expect(gunDetail(guns.indexOf(g), 0, true, forged, 'Swarm')).toContain(
        'Pull, then blast in 1.8s',
      );
      for (const swarm of [false, true]) {
        const { s, tick } = rangeSession(maps[0], g, swarm, forged, true);
        for (let i = 0; i < 120; i++) {
          tick();
          if (s.run.volleys === 1) expect(s.run.collapses).toBeUndefined();
        }
        expect(s.run.volleys).toBe(2);
        expect(s.run.collapses, g.name + ' ' + forged + ' ' + swarm).toBeGreaterThanOrEqual(1);
        expect(s.player.primary!.gun).toBe(pair[1]);
        if (g === planet && forged) expect(s.player.stowed).toBeUndefined();
      }
    }
});
it('clears pooled status and consolidates the confirmation in both views with reduced motion', () => {
  const { s, fire } = lab();
  const pose = motionView();
  fire(1, 'vortex');
  expect(pose(s, 0.008, false).enemies[0].gravityUntil).toBe(1.8);
  const blast = fire(2, 'splash');
  expect(pose(s, 0.008, false).enemies[0].gravityUntil).toBeUndefined();
  const labels: unknown[][] = [];
  const ctx = new Proxy(
    { fillText: (...args: unknown[]) => labels.push(args) },
    {
      get: (obj, k) => Reflect.get(obj, k) ?? (() => undefined),
    },
  ) as unknown as CanvasRenderingContext2D;
  const fx = combatVfx(ctx);
  const view = new View();
  fx.add(blast, 0);
  for (const flat of [true, false]) {
    view.follow(blast, 390, 844, flat);
    labels.length = 0;
    for (const at of [0.06, 0.18]) {
      s.time = at;
      fx.draw(view, s, true);
    }
    expect(labels).toHaveLength(2);
    expect(labels[0]).toEqual(labels[1]);
    expect(labels[0][0]).toBe('Collapse +72');
  }
  s.time = 0.75;
  labels.length = 0;
  fx.draw(view, s, false);
  expect(labels).toHaveLength(0);
});
