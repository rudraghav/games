import { expect, it, vi } from 'vitest';
import { LUNGE_RANGE } from '@/games/last-local/field-lunge';
import { arcadeMaps, grass } from '@/games/last-local/maps';
import { motionView } from '@/games/last-local/presentation';
import { assignRole } from '@/games/last-local/pressure';
import { horde, spawn, startWave } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { brushes } from '@/games/last-local/actor-paint';
import { infected } from '@/games/last-local/threat-art';

const dt = 1 / 60;
function run(swarm = true) {
  const s = createArena(grass, guns[0], 224, swarm, false);
  s.wave = 3;
  s.remaining = 1;
  const p = s.player;
  Object.assign(p, { x: -70, y: 110, vx: 0, vy: 5.8 });
  spawn(s, 'brute', { x: p.x + 2.9, y: p.y + 2.1 });
  const e = s.enemies[0];
  e.special = 0;
  assignRole(s, e, 0);
  function advance(ticks = 1) {
    for (let i = 0; i < ticks; i++) {
      s.time += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      horde(s, dt);
    }
  }
  return { s, p, e, advance };
}

it('assigns a sparse melee role only on solo grass after wave two without changing RNG', () => {
  for (const map of arcadeMaps.filter((m) => m.overhead)) {
    for (const partner of [undefined, [guns[1]]])
      for (const wave of [2, 3, 12]) {
        const s = createArena(map, guns[0], 224, true, true, partner);
        s.wave = wave;
        for (let n = 0; n < 12; n++) {
          spawn(s, 'brute', { x: 5, y: 10 + n });
          const seed = s.seed;
          assignRole(s, s.enemies[n], n);
          expect(s.seed).toBe(seed);
        }
        expect(s.enemies.filter((m) => m.shoulder)).toHaveLength(
          map.id === 'field' && !partner && wave >= 3 ? 4 : 0,
        );
      }
  }
  const s = createArena(grass, guns[0], 224, true, true);
  s.wave = 9;
  startWave(s);
  expect(s.enemies.some((m) => m.shoulder)).toBe(true);
  expect(s.enemies.every((m) => !m.shoulder || m.kind === 'brute')).toBe(true);
});

it.each([true, false])(
  'leads a moving target after the full warning and only lands one contact (swarm %s)',
  (swarm) => {
    const { s, p, e, advance } = run(swarm);
    const start = { x: e.x, y: e.y };
    advance();
    expect(e.windup).toBeCloseTo(0.6);
    expect(Math.sin(e.angle)).toBeGreaterThan(0);
    const heading = e.angle;
    advance(35);
    expect(e.windup).toBeGreaterThan(0);
    expect(e.charge).toBe(0);
    expect(e.angle).toBe(heading);
    expect(e).toMatchObject(start);
    advance();
    expect(e.charge).toBeCloseTo(0.45);
    advance(27);
    expect(p.hp).toBe(swarm ? 89 : 78);
    expect(e.shoulder).toBe('recover');
    expect(s.shots).toHaveLength(0);
    expect(s.cues.filter((c) => c.type === 'hurt')).toHaveLength(1);
  },
);

it('locks position under pressure, misses a sidestep, and leaves a contact-free recovery window', () => {
  const { s, p, e, advance } = run();
  const start = { x: e.x, y: e.y };
  advance();
  const heading = e.angle;
  p.vy = -5.8;
  spawn(s, 'walker', { x: e.x - 0.13, y: e.y });
  e.impulseX = 6;
  advance(36);
  expect(e).toMatchObject(start);
  s.enemies.pop();
  advance(27);
  expect(e.x).toBeCloseTo(start.x + Math.cos(heading) * LUNGE_RANGE);
  expect(e.y).toBeCloseTo(start.y + Math.sin(heading) * LUNGE_RANGE);
  expect(e.charge).toBe(0);
  expect(e.special).toBeCloseTo(0.9);
  expect(p.hp).toBe(100);
  Object.assign(p, { x: e.x, y: e.y, vy: 0 });
  advance(53);
  expect(p.hp).toBe(100);
  advance();
  expect(p.hp).toBe(89);
  expect(e.shoulder).toBe('ready');
  expect(e.special).toBeGreaterThan(2);
  expect(s.shots).toHaveLength(0);
});

it.each([8, 42])('freezing during tick %d cancels the attack without spitting', (tick) => {
  const { e, p, s, advance } = run();
  advance(tick);
  expect(e.charge + e.windup).toBeGreaterThan(0);
  e.frozen = 1;
  advance();
  expect(e.windup + e.charge).toBe(0);
  expect(e.shoulder).toBe('recover');
  advance(40);
  expect(p.hp).toBe(100);
  expect(s.shots).toHaveLength(0);
});

it('allows only one shoulder warning and never predicts an idle, fleeing or dashing target', () => {
  const { s, p, e, advance } = run();
  p.vy = 0;
  advance();
  expect(e.windup).toBe(0);
  p.vx = -5.8;
  advance();
  expect(e.windup).toBe(0);
  p.vx = 0;
  p.vy = 5.8;
  p.dashTime = 0.1;
  advance();
  expect(e.windup).toBe(0);
  p.dashTime = 0;
  spawn(s, 'brute', { x: p.x - 2.9, y: p.y + 2.1 });
  Object.assign(s.enemies[1], { special: 0, shoulder: 'ready' });
  advance(30);
  expect(s.enemies.filter((m) => m.windup)).toHaveLength(1);
});

it('retains the silhouette and warning in motion copies and clears them on slot reuse', () => {
  const { s, e, advance } = run();
  const present = motionView();
  advance();
  for (const still of [true, false]) {
    const shown = present(s, 0.008, still).enemies[0];
    expect(shown.shoulder).toBe('ready');
    expect(shown.windup).toEqual(e.windup);
    expect(shown.angle).toEqual(e.angle);
  }
  s.enemies.length = 0;
  spawn(s, 'walker', { x: 7, y: 10 });
  expect(present(s, 0.008, false).enemies[0].shoulder).toBeUndefined();
});

it('paints a distinct striped guard that swings forward in the charge pose', () => {
  vi.stubGlobal(
    'Path2D',
    class {
      ellipse() {}
      roundRect() {}
    },
  );
  try {
    const translate = vi.fn();
    const gradient = () => ({ addColorStop() {} });
    const c = new Proxy(
      { translate, createLinearGradient: gradient, createRadialGradient: gradient },
      { get: (obj, k) => Reflect.get(obj, k) ?? (() => {}) },
    );
    const b = brushes(c as unknown as CanvasRenderingContext2D);
    const ink = {
      a: '#815',
      b: '#321',
      s: '#864',
      i: '#eee',
      E: '#987',
      d: '#100',
      p: '#686',
      m: '#222',
    };
    for (const [pose, x, y] of [
      [8, 5, -8],
      [9, 10, -5],
      [10, -3, -8],
    ]) {
      infected(b, ink, 17, pose, 'field', 'breaker');
      expect(translate).toHaveBeenLastCalledWith(x, y);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
