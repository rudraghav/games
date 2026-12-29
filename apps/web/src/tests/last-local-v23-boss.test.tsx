import { expect, it, vi } from 'vitest';
import {
  bossCrash,
  bossFor,
  bossWarnings,
  releaseBoss,
  windUpBoss,
} from '@/games/last-local/bosses';
import { drawBossCounter } from '@/games/last-local/hud';
import { arcadeMaps } from '@/games/last-local/maps';
import { motionView } from '@/games/last-local/presentation';
import { advanceShots } from '@/games/last-local/sim-ballistics';
import { buildNav } from '@/games/last-local/sim-geometry';
import { horde, spawn } from '@/games/last-local/sim-horde';
import type { Bullet, Mob, SimState } from '@/games/last-local/sim-model';
import { createArena } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { View } from '@/games/last-local/world';

const dt = 1 / 60;
function duel(id: string, swarm = false, team = false) {
  const map = arcadeMaps.find((m) => m.id === id)!;
  const s = createArena(
    { ...map, hazards: [] },
    guns[0],
    224,
    swarm,
    false,
    team ? [guns[1]] : undefined,
  );
  s.wave = 5;
  s.remaining = 1;
  s.nav = buildNav([]);
  Object.assign(s.player, { x: 17, y: 14 });
  spawn(s, 'boss', { x: 12, y: 14 });
  const boss = s.enemies[0];
  boss.special = 0;
  const tick = () => {
    s.time += dt;
    horde(s, dt);
  };
  return { s, boss, tick };
}
function shoot(s: SimState, e: Mob, count = 1, extra: Partial<Bullet> = {}) {
  s.shots = Array.from({ length: count }, () => ({
    x: e.x - 1.2,
    y: e.y,
    vx: 40,
    vy: 0,
    range: 6,
    color: '#fff',
    hostile: false,
    family: 'Rifle',
    effect: 'plain',
    extra: 'plain',
    damage: 10,
    hitId: -1,
    bounce: false,
    delay: 0,
    ...extra,
  }));
  const hp = e.hp;
  advanceShots(s, dt);
  return hp - e.hp;
}
function finishVolley(s: SimState, boss: Mob) {
  Object.assign(boss, { turn: bossFor(s.map).first.length - 1 });
  windUpBoss(s, boss);
  boss.windup = 0;
  releaseBoss(s, boss);
}

it.each(['london', 'wedding', 'bali', 'rome', 'tokyo'])(
  'locks the %s opening to the announced finisher and pays once across a pellet spread',
  (id) => {
    const { s, boss, tick } = duel(id);
    Object.assign(boss, { turn: 1 });
    tick();
    expect(boss.counter).toBe('pending');
    const angles = bossWarnings(s.map, boss);
    expect(angles.length).toBeGreaterThan(0);
    expect(shoot(s, boss)).toBe(10);
    boss.hp = boss.maxHp / 2;
    s.player.y += 4;
    for (let i = 0; i < 65 && boss.windup > 0; i++) tick();
    expect(s.shots).toHaveLength(angles.length);
    s.shots.forEach((b, i) => {
      const speed = Math.hypot(b.vx, b.vy);
      expect(b.vx / speed).toBeCloseTo(Math.cos(angles[i]));
      expect(b.vy / speed).toBeCloseTo(Math.sin(angles[i]));
    });
    expect(boss.counter).toMatchObject({ bonus: 45 });
    expect(shoot(s, boss, 7)).toBeCloseTo(115);
    expect(boss.counter).toBeUndefined();
    expect(s.cues.filter((f) => f.text === 'Counter +45 damage')).toHaveLength(1);
    expect(s.run.hits).toBe(8);
    expect(shoot(s, boss)).toBeCloseTo(10);
  },
);

it('opens a long counter after an actual wall collision and leaves an unobstructed boss rush intact', () => {
  for (const blocked of [true, false]) {
    const { s, boss, tick } = duel('rome');
    tick();
    expect(boss.counter).toBeUndefined();
    s.player.y = 20;
    if (blocked) s.nav = buildNav([{ x: 16, y: 14, w: 0.1, h: 8 }]);
    for (let i = 0; i < 110 && (boss.windup || boss.charge); i++) tick();
    expect(boss.charge).toBe(0);
    if (blocked) {
      expect(boss.x).toBeLessThan(16);
      expect(boss.counter).toMatchObject({ bonus: 75, duration: 1.1 });
      expect(boss.special).toBeGreaterThanOrEqual(1.1);
      expect(shoot(s, boss)).toBe(85);
      expect(s.cues.at(-1)?.text).toBe('Counter +75 damage');
    } else {
      expect(boss.x).toBeCloseTo(20.25);
      expect(boss.counter).toBeUndefined();
      expect(shoot(s, boss)).toBe(10);
    }
  }
});

it('keeps signature, ordinary, interrupted and World Tour volleys distinct', () => {
  const { s, boss, tick } = duel('wedding', true);
  boss.hp = boss.maxHp / 2;
  tick();
  expect(boss.counter).toBe('pending');
  for (let i = 0; i < 65 && boss.windup > 0; i++) tick();
  expect(boss.counter).toMatchObject({ bonus: 45, duration: 0.8 });
  windUpBoss(s, boss);
  expect(boss.counter).toBeUndefined();
  s.tour = { origin: s.map.id, stage: 1, elapsed: 3 };
  Object.assign(boss, { turn: 2 });
  windUpBoss(s, boss);
  expect(boss.counter).toBe('pending');
  boss.windup = 0;
  boss.special = 1;
  tick();
  expect(boss.counter).toBeUndefined();
  expect(shoot(s, boss)).toBe(10);
});

it('keeps wall shots, splash damage and expired opportunities out of direct-hit rewards', () => {
  const { s, boss, tick } = duel('london');
  finishVolley(s, boss);
  s.nav = buildNav([{ x: 10.95, y: 14, h: 9, w: 0.08 }]);
  expect(shoot(s, boss)).toBe(0);
  expect(boss.counter).toMatchObject({ bonus: 45 });
  s.nav = buildNav([]);
  expect(shoot(s, boss, 1, { effect: 'splash', range: 0.15 })).toBeGreaterThan(0);
  expect(boss.counter).toMatchObject({ bonus: 45 });
  s.time = 0.85;
  expect(shoot(s, boss)).toBe(10);
  tick();
  expect(boss.counter).toBeUndefined();
  expect(s.cues.some((f) => f.text?.includes('Counter'))).toBe(false);
});

it('excludes Field and partner rules and isolates a second Siege boss', () => {
  for (const [id, team] of [
    ['field', false],
    ['wedding', true],
  ] as const) {
    const { s, boss } = duel(id, true, team);
    finishVolley(s, boss);
    expect(boss.counter).toBeUndefined();
    bossCrash(s, boss);
    expect(boss.counter).toBeUndefined();
  }
  const { s, boss } = duel('wedding', true);
  s.siege = true;
  spawn(s, 'boss', { x: 12, y: 22 });
  const twin = s.enemies[1];
  finishVolley(s, boss);
  finishVolley(s, twin);
  expect(shoot(s, boss)).toBe(55);
  expect(twin.counter).toMatchObject({ bonus: 45 });
  expect(shoot(s, twin)).toBe(55);
});

it.each([true, false])(
  'shows the same eight timing marks in both views, drops them at expiry and clears pooled state (overhead %s)',
  (overhead) => {
    const { s, boss } = duel('wedding');
    const view = new View();
    view.follow(s.player, overhead ? 390 : 1366, overhead ? 844 : 768, overhead);
    const noop = () => {};
    const arc = vi.fn();
    const translate = vi.fn();
    const c = {
      save: noop,
      restore: noop,
      arc,
      translate,
      beginPath: noop,
      stroke: noop,
      moveTo: noop,
      lineTo: noop,
      closePath: noop,
      fill: noop,
    } as unknown as CanvasRenderingContext2D;
    const project = motionView();
    finishVolley(s, boss);
    const copy = project(s, 1 / 120, false).enemies[0];
    expect(drawBossCounter(c, view, copy, s.time)?.bonus).toBe(45);
    const at = view.project(copy, 1.04);
    expect(translate).toHaveBeenCalledWith(at.x, at.y);
    expect(arc).toHaveBeenCalledTimes(9);
    arc.mockClear();
    drawBossCounter(c, view, copy, 0.8);
    expect(arc).toHaveBeenCalledTimes(2);
    expect(drawBossCounter(c, view, copy, 0.85)).toBeUndefined();
    s.enemies.shift();
    spawn(s, 'runner', { x: 10, y: 14 });
    const next = project(s, 1 / 120, false).enemies[0];
    expect(next).toBe(copy);
    expect(next.counter).toBeUndefined();
  },
);
