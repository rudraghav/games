import { expect, it } from 'vitest';
import { gunDetail } from '@/games/last-local/armory';
import { drillPair, rangeSession } from '@/games/last-local/armory-range';
import { soundPreview } from '@/games/last-local/audio';
import { battlefield } from '@/games/last-local/battlefield';
import { combatVfx } from '@/games/last-local/combat-vfx';
import { grass, maps } from '@/games/last-local/maps';
import { advanceShots } from '@/games/last-local/sim-ballistics';
import { createArena, createState } from '@/games/last-local/simulation';
import { spawn } from '@/games/last-local/sim-horde';
import { hurt, type Bullet } from '@/games/last-local/sim-model';
import { splatter } from '@/games/last-local/splatter';
import { guns } from '@/games/last-local/weapons';
import type { Cue, Contact } from '@/games/last-local/types';
import { View } from '@/games/last-local/world';
import { canShatter, cold, heavyRound } from '@/games/last-local/ice';

const shot: Bullet = {
  x: 8,
  y: 10,
  vx: 40,
  vy: 0,
  damage: 10,
  range: 10,
  hitId: -1,
  hostile: false,
  effect: 'plain',
  extra: 'plain',
  bounce: false,
  color: '#edc557',
  delay: 0,
  family: 'Revolver',
};
function lab() {
  const s = createArena(grass, guns[0], 7, true, false);
  s.wave = 1;
  spawn(s, 'brute', { x: 10, y: 10 });
  const e = s.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, frozen: 1, angle: Math.PI });
  const fire = (overrides: Partial<Bullet> = {}) => {
    s.cues.length = 0;
    s.shots = [{ ...shot, ...overrides }];
    advanceShots(s, 0.045);
    return s.cues[0];
  };
  return { s, e, fire };
}
it('charges exactly once per chill and respects cover, living targets and direct hit counts', () => {
  const { s, e, fire } = lab();
  for (const [x, y] of [
    [10, 11.5],
    [10, 8.5],
    [10, 12.11],
    [9.8, 11],
  ])
    spawn(s, 'brute', { x, y });
  const [, near, across, far, dead] = s.enemies;
  s.nav.walls.push({ x: 10, y: 9.4, w: 1, h: 0.1 });
  dead.hp = 0;
  near.frozen = 1.1;
  const seed = s.seed;
  expect(fire().contact).toBe('ice');
  expect(e.hp).toBe(958);
  expect(e.frozen).toBe(0);
  expect(near.frozen).toBe(1.1);
  expect(near.hp).toBe(near.maxHp - 12);
  expect(across.hp).toBe(across.maxHp);
  expect(far.hp).toBe(far.maxHp);
  expect(dead.hp).toBe(0);
  expect(fire().contact).toBeUndefined();
  expect(e.hp).toBe(948);
  expect(s.run.hits).toBe(2);
  expect(s.run.shatters).toBe(1);
  expect(s.seed).toBe(seed);
});
it('keeps frost, flames, failed shots and team sessions separate from shatter', () => {
  const { s, e, fire } = lab();
  expect(fire({ family: 'Shotgun', effect: 'frost' }).contact).toBeUndefined();
  expect(fire({ family: 'Rail', extra: 'frost' }).contact).toBeUndefined();
  expect(fire({ family: 'Flame', effect: 'burn' }).contact).toBeUndefined();
  expect(e.frozen).toBeGreaterThan(0);
  s.partner = { ...s.player, id: 1 };
  expect(fire({ family: 'Rail' }).contact).toBeUndefined();
  expect(e.frozen).toBeGreaterThan(0);
  expect(s.run.shatters).toBeUndefined();
});
it('distinguishes blocked rounds, shield flanks and the single breach without painting fake wounds or wall scars', () => {
  const { s, e, fire } = lab();
  Object.assign(e, { frozen: 0, elite: 'guard', windup: 1 });
  const marks = splatter(),
    field = battlefield();
  function contact() {
    const event = fire();
    marks.add(event, s);
    field.add(event, s);
    return event.contact;
  }
  expect(contact()).toBe('guard');
  e.windup = 0;
  e.plate = 11;
  expect(contact()).toBe('plate');
  expect(contact()).toBe('breach');
  expect(e.impulseX).toBeGreaterThan(0);
  expect(field.count()).toBe(0);
  expect(marks.marks()).toHaveLength(0);
  expect(contact()).toBeUndefined();
  expect(marks.marks()).toHaveLength(1);
  e.plate = 5;
  e.angle = 0;
  expect(contact()).toBeUndefined();
  expect(e.plate).toBe(5);
  e.angle = Math.PI;
  expect(fire({ effect: 'pierce' }).contact).toBeUndefined();
  expect(e.plate).toBe(5);
});
it('pushes the operator away from the source only when damage actually landed', () => {
  const { s } = lab(),
    p = s.player;
  hurt(s, 7, p, { x: p.x, y: p.y + 3 });
  expect(p.impactAngle).toBeCloseTo(-Math.PI / 2);
  hurt(s, 7, p, { x: p.x - 1, y: p.y });
  expect(p.impactAngle).toBeCloseTo(-Math.PI / 2);
  p.invulnerable = 0;
  hurt(s, 7, p);
  expect(p.impactAngle).toBeUndefined();
});
it('breaks a cache along the actual shot path and preserves the projectile for further contact', () => {
  const s = createState(maps[0], guns[0], 7, true);
  s.enemies = [];
  s.cues = [];
  const box = s.supplyCache!;
  s.shots = [{ ...shot, x: box.x - 1, y: box.y }];
  advanceShots(s, 0.055);
  expect(s.cues).toHaveLength(1);
  expect(s.cues[0]).toMatchObject({ contact: 'cache', angle: 0, family: 'Revolver' });
  expect(s.shots[0].x).toBeGreaterThan(box.x);
});
it('makes the first solo field pickup complement a cold or heavy starter without duplicating any family', () => {
  for (const gun of guns) {
    for (const seed of [1, 3423, 76543]) {
      const s = createState(grass, gun, seed, true);
      const [first, second] = s.pickups.filter((i) => i.gun).map((i) => i.gun!);
      if (cold(gun)) expect(canShatter(first)).toBe(true);
      else if (heavyRound(gun.family)) expect(cold(first)).toBe(true);
      expect(new Set([gun.family, first.family, second.family]).size).toBe(3);
    }
  }
});
it('runs every advertised cold combo through real projectiles with both trigger rates and gun forms', () => {
  let combos = 0;
  for (const [index, g] of guns.entries())
    for (const forged of [false, true]) {
      const pair = drillPair(g, forged);
      expect(gunDetail(index, 0, true, forged, 'Swarm').includes('Try combo')).toBe(!!pair);
      if (cold(g, forged) || heavyRound(g.family)) {
        expect(pair).toBeDefined();
        expect(pair![0].effect).not.toBe('vortex');
      }
      if (!pair || pair[0].effect === 'vortex') continue;
      for (const swarm of [false, true]) {
        const { s, tick } = rangeSession(grass, g, swarm, forged, true);
        for (let i = 0; i < 120; i++) tick();
        expect(s.run.volleys).toBe(2);
        // Salt Spray gains piercing pellets when forged. Both it and Bullet
        // Train then reach the rear target, so each frozen body breaks once.
        const two = g.name === 'Salt Spray' && forged;
        expect(s.run.shatters, g.name + ' ' + forged).toBe(two ? 2 : 1);
        expect(s.enemies[0].frozen).toBe(0);
        expect(s.player.primary!.gun).toBe(pair[1]);
        expect(s.player.stowed![0].gun).toBe(pair[0]);
        expect(s.enemies[1].hp).toBeLessThan(s.enemies[1].maxHp);
        combos++;
      }
    }
  expect(combos).toBeGreaterThanOrEqual(100);
});
it('renders bounded bursts, lets reduced motion settle, and retires past impacts', () => {
  const { s } = lab();
  const view = new View();
  view.follow(s.enemies[0], 390, 844, true, true);
  const ops: number[][] = [];
  const c = new Proxy({} as Record<PropertyKey, unknown>, {
    get: (obj, k) =>
      obj[k] ??
      ((...args: number[]) => {
        ops.push(args);
      }),
  }) as unknown as CanvasRenderingContext2D;
  const fx = combatVfx(c);
  const kinds: Contact[] = ['plate', 'breach', 'ice', 'guard', 'ricochet'];
  for (let n = 0; n < 160; n++)
    fx.add({ x: 10, y: 10, type: 'hit', contact: kinds[n % 5], angle: n }, 0);
  s.time = 0.06;
  fx.draw(view, s, false);
  expect(ops.length).toBeGreaterThan(120);
  expect(ops.length).toBeLessThan(6500);
  expect(
    ops
      .flat()
      .filter((a) => typeof a === 'number')
      .every(Number.isFinite),
  ).toBe(true);
  ops.length = 0;
  fx.draw(view, s, true);
  const frozen = JSON.stringify(ops);
  s.time = 0.08;
  ops.length = 0;
  fx.draw(view, s, true);
  expect(JSON.stringify(ops)).toBe(frozen);
  s.time = 0.5;
  ops.length = 0;
  fx.draw(view, s, false);
  expect(ops.length).toBeLessThan(30);
});
it('keeps audio signatures distinct with blood disabled and limits repeated impact voices', () => {
  const kinds: Contact[] = ['plate', 'breach', 'ice', 'guard', 'ricochet', 'cache'];
  const samples = new Set<string>();
  for (const contact of kinds) {
    const cue: Cue = { x: 1, y: 1, color: '#ffd888', type: 'hit', contact };
    const a = soundPreview(maps[0], false, false, 0.32);
    a.play(0, cue, guns[0], false);
    const pcm = a.finish();
    expect(pcm.every((x) => Number.isFinite(x) && Math.abs(x) <= 1)).toBe(true);
    for (let i = 0; i < 20; i++) a.play(0, cue, guns[0], false);
    expect(a.finish().every((v, i) => v === pcm[i])).toBe(true);
    samples.add(pcm.slice(0, 500).join(','));
  }
  expect(samples.size).toBe(kinds.length);
});

it('limits projected combat light on tilted maps and skips it in reduced motion', () => {
  const s = createState(
    maps.find((m) => !m.overhead)!,
    guns[0],
    3,
    true,
  );
  const marks = battlefield(),
    view = new View();
  view.follow(s.player, 1100, 720);
  const colors: string[] = [];
  const c = {
    save() {},
    restore() {},
    fillRect() {},
    createRadialGradient() {
      return {
        addColorStop(n: number, color: string) {
          if (n === 0) colors.push(color);
        },
      };
    },
  } as unknown as CanvasRenderingContext2D;
  for (let i = 0; i < 20; i++)
    marks.add({ type: 'shot', x: s.player.x, y: s.player.y, family: 'Rifle' }, s);
  marks.add({ type: 'hit', x: s.player.x, y: s.player.y, contact: 'ice' }, s);
  expect(marks.count()).toBe(0);
  marks.draw(c, view, s, true);
  expect(colors).toHaveLength(0);
  marks.draw(c, view, s, false);
  expect(colors).toHaveLength(8);
  expect(colors[7]).not.toBe(colors[0]);
  s.time += 0.12;
  marks.draw(c, view, s, false);
  expect(colors).toHaveLength(8);
});
