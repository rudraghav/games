import { controls } from '@/games/last-local/input';
import { expect, it, describe, vi } from 'vitest';
import { createState, step } from '@/games/last-local/simulation';
import { decision, choose, aim, record } from '@/games/last-local/survival';
import { MODS, offer } from '@/games/last-local/upgrades';
import type { Mod } from '@/games/last-local/sim-model';
import { maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { spawn } from '@/games/last-local/sim-horde';
import { reloadDuration } from '@/games/last-local/sim-ballistics';
import { hurt } from '@/games/last-local/sim-model';
import { buildNav, inside, clear, distance } from '@/games/last-local/sim-geometry';
import { runMenu } from '@/games/last-local/run-menu';
import type { Input } from '@/games/last-local/types';
const idle: Input = { mx: 0, my: 0, ax: 1, ay: 0, interact: false, swap: false, reload: false, fire: false };
const arena = () => {
  const s = createState(maps[0], guns[0], 701);
  s.toSpawn = 0;
  s.enemies = [];
  s.pickups = [];
  s.remaining = 1;
  s.player.x = 20;
  s.player.y = 15;
  s.nav = buildNav([]);
  return s;
};
function checkpoint(wave: number) {
  const s = arena();
  s.wave = wave;
  s.remaining = 0;
  s.intermission = 4;
  return s;
}
// Find a run whose random draw includes this upgrade.
function offering(s: ReturnType<typeof arena>, mod: Mod) {
  while (!offer(s).includes(mod)) s.run.luck++;
  return s;
}
describe('Last Local second build', () => {
  it('lets a player shoot backwards while dashing, protects briefly, and cannot spend a second dodge', () => {
    const s = arena(),
      p = s.player;
    step(s, { ...idle, mx: -1, dash: true, fire: true }, 0.18);
    expect(s.shots[0].vx).toBeGreaterThan(0);
    expect(p.x).toBeCloseTo(16.85, 5);
    expect(s.cues.filter((c) => c.type === 'dash')).toHaveLength(1);
    hurt(s, 10);
    expect(p.hp).toBe(100);
    step(s, { ...idle, dash: true }, 0.12);
    hurt(s, 10);
    expect(p.hp).toBe(90);
    expect(s.cues.some((c) => c.type === 'dash')).toBe(false);
    expect(p.x).toBeCloseTo(16.85, 5);
  });
  it.each(maps)('keeps a dodge in bounds and out of solid cover on $id', (m) => {
    const s = createState(m, guns[0], 13);
    for (let k = 0; k < 24; k++) {
      const angle = (k * Math.PI) / 12;
      Object.assign(s.player, m.spawn, { dashTime: 0, dashCooldown: 0 });
      step(s, { ...idle, dash: true, mx: Math.cos(angle), my: Math.sin(angle) }, 0.18);
      expect(s.nav.walls.some((w) => inside(s.player, w, 0.419))).toBe(false);
      expect(distance(s.player, m.spawn)).toBeLessThanOrEqual(3.1501);
    }
  });
  it('keeps touch assist inside its cone, respects cover and leaves mouse aim manual', () => {
    const s = arena();
    spawn(s, 'walker', { x: 27, y: 15.6 });
    const finger = { ...idle, fire: true, assist: true };
    expect(aim(s, finger)).toBeGreaterThan(0.04);
    expect(aim(s, { ...finger, assist: false })).toBe(0);
    s.nav = buildNav([{ x: 23, y: 15, w: 1, h: 2 }]);
    expect(aim(s, finger)).toBe(0);
    s.nav = buildNav([]);
    s.enemies[0].y = 19;
    expect(aim(s, finger)).toBe(0);
  });
  it('allows only the offered upgrades, once, and applies each at once', () => {
    const s = offering(checkpoint(2), 'dash');
    expect(runMenu(s, '')).toContain('Quickstep');
    const other = (Object.keys(MODS) as Mod[]).find((id) => !offer(s).includes(id))!;
    expect(choose(s, other)).toBe(false);
    expect(choose(s, 'leave')).toBe(false);
    expect(choose(s, 'dash')).toBe(true);
    expect(choose(s, 'dash')).toBe(false);
    expect(s.player).toMatchObject({ hp: 90, maxHp: 90 });
    step(s, { ...idle, dash: true }, 1 / 60);
    expect(s.player.dashCooldown).toBeCloseTo(1.4);
    s.wave = 4;
    expect(choose(offering(s, 'reload'), 'reload')).toBe(true);
    expect(reloadDuration(s)).toBeCloseTo(guns[0].reload * 0.6);
    s.wave = 7;
    expect(choose(offering(s, 'bulwark'), 'bulwark')).toBe(true);
    s.intermission = 0.01;
    step(s, idle, 0.02);
    expect(s.player.invulnerable).toBeGreaterThan(4.9);
  });
  it('applies cold snap to nearby visible enemies only', () => {
    const s = offering(checkpoint(4), 'aftershock');
    expect(choose(s, 'aftershock')).toBe(true);
    spawn(s, 'runner', { x: 18, y: 15 });
    spawn(s, 'brute', { x: 22, y: 15 });
    s.nav = buildNav([{ x: 21, y: 15, w: 0.5, h: 2 }]);
    step(s, { ...idle, dash: true }, 1 / 60);
    expect(s.enemies[0].frozen).toBeGreaterThan(1);
    expect(s.enemies[1].frozen).toBe(0);
  });
  it('prevents stacking upgrades and exit choices on duplicate intermissions or dead players', () => {
    const s = checkpoint(5);
    expect(decision(s)?.kind).toBe('exit');
    expect(choose(s, 'continue')).toBe(true);
    expect(decision(s)).toBeUndefined();
    expect(choose(s, 'leave')).toBe(false);
    expect(s.over).toBe(false);
    s.wave = 10;
    expect(choose(s, 'leave')).toBe(true);
    const before = s.time;
    step(s, idle, 0.25);
    expect(s.time).toBe(before);
    expect(s.run.extracted).toBe(true);
    expect(runMenu(s, '')).toContain('Extracted');
    const fresh = arena();
    expect(fresh.run.mods).toEqual([]);
    expect(fresh.run.extracted).toBe(false);
  });
  it('records simultaneous eliminations once and cannot revive a defeated player', () => {
    const s = arena();
    s.run.mods = ['siphon'];
    s.player.hp = 60;
    s.kills = 11;
    record(s, 11);
    expect(s.player.hp).toBe(72);
    expect(s.run.streak).toBe(11);
    s.player.hp = 0;
    s.time = 3;
    s.kills = 15;
    record(s, 4);
    expect(s.player.hp).toBe(0);
    expect(s.run.bestStreak).toBe(11);
    expect(s.run.streak).toBe(4);
  });
  it('changes cadence, low-health damage and reserve capacity without altering the gun definition', () => {
    const s = arena(),
      normal = arena();
    s.run.mods = ['cadence', 'overdrive', 'reserve'];
    s.player.hp = 40;
    const primary = s.player.primary!;
    s.run.volleys = 2;
    for (const z of [s, normal]) step(z, { ...idle, fire: true }, 1 / 60);
    expect(s.player.cooldown).toBeLessThan(normal.player.cooldown);
    expect(s.shots[0].damage).toBeCloseTo(normal.shots[0].damage * 1.8);
    // The third shot is free.
    expect(primary.ammo).toBe(guns[0].mag);
  });
  it('completes five waves, collects a forged primary and extracts on the real wedding course', () => {
    const s = createState(maps[0], guns[0], 701),
      p = s.player;
    let returned = false;
    for (let i = 0; i < 9000 && !s.over; i++) {
      const d = decision(s);
      if (d) {
        if (d.kind === 'exit') {
          choose(s, 'leave');
          break;
        }
        const want = s.wave === 2 ? 'armor' : 'siphon';
        choose(offering(s, want), want);
      }
      // Strafe around the dance floor while tracking the nearest clear target.
      // Break the loop to deposit and collect, then dodge through closing gaps.
      const go = (p.scrap >= 200 && !s.run.forged) || !!s.forging;
      const goal = go
        ? s.map.press
        : { x: 21 + 4.3 * Math.cos(s.time * 0.98), y: 17 + 4.3 * Math.sin(s.time * 0.98) };
      const walk = distance(p, goal) > 0.5;
      const e = s.enemies
        .filter((e) => clear(p, e, s.nav.walls))
        .sort((a, b) => distance(p, a) - distance(p, b))[0];
      step(
        s,
        {
          ...idle,
          mx: walk ? goal.x - p.x : 0,
          my: walk ? goal.y - p.y : 0,
          ax: e ? e.x - p.x : 1,
          ay: e ? e.y - p.y : 0,
          fire: !!e,
          dash: !go && !!e && distance(p, e) < 1.95 && walk,
          interact: p.scrap >= 200 && !s.run.forged && !s.forging && distance(p, goal) < 1.2,
        },
        1 / 60,
      );
      if (s.player.primary?.upgraded) returned = true;
    }
    expect(s.run.mods).toEqual(['armor', 'siphon']);
    expect(returned).toBe(true);
    expect(s.run.bosses).toBe(1);
    expect(s.run.extracted).toBe(true);
  });
});

it('dodges once mid-burst and stops shooting when the first mouse button is released', () => {
  vi.stubGlobal('window', new EventTarget());
  try {
    const surface = Object.assign(new EventTarget(), { setPointerCapture: vi.fn() });
    const c = controls(surface as unknown as HTMLElement, vi.fn());
    const input = (type: string, button: number, buttons: number) => {
      surface.dispatchEvent(
        Object.assign(new Event(type), {
          button,
          buttons,
          pointerType: 'mouse',
          pointerId: 1,
          clientX: 80,
          clientY: 42,
        }),
      );
      return c.sample({ x: 50, y: 42 }, 1);
    };
    expect(input('pointerdown', 0, 1)).toMatchObject({ fire: true, dash: false });
    expect(input('pointermove', 2, 3)).toMatchObject({ fire: true, dash: true });
    expect(input('pointermove', -1, 3)).toMatchObject({ fire: true, dash: false });
    expect(input('pointermove', 0, 2)).toMatchObject({ fire: false, dash: false });
    expect(input('pointerup', 2, 0)).toMatchObject({ fire: false, dash: false });
    c.destroy();
  } finally {
    vi.unstubAllGlobals();
  }
});
