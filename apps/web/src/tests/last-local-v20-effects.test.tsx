import { expect, it } from 'vitest';
import { combatVfx, firstContact, sightLine } from '@/games/last-local/combat-vfx';
import { rangeSession } from '@/games/last-local/armory-range';
import { grass, maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { View } from '@/games/last-local/world';

function scene() {
  const s = createArena(grass, guns[0], 123, true, false);
  s.player.x = s.player.y = 12;
  const view = new View();
  view.follow(s.player, 844, 390, true);
  return { s, view };
}

function recorder() {
  const ops: { op: string; args: number[]; style: string }[] = [];
  const pen = new Proxy({} as Record<string, unknown>, {
    get: (target, key: string) =>
      target[key] ??
      ((...args: number[]) => {
        if (args.some((n) => typeof n === 'number' && !Number.isFinite(n)))
          throw new Error('Invalid draw coordinate');
        ops.push({ op: key, args, style: String(target.strokeStyle) });
      }),
  }) as unknown as CanvasRenderingContext2D;
  const calls = (kind: string) => ops.filter(({ op }) => op === kind);
  return { fx: combatVfx(pen), ops, calls };
}

it('takes the nearest hull along the centre ray, including a graze, and respects live cover', () => {
  const { s } = scene();
  spawn(s, 'brute', { x: 16, y: 12 });
  spawn(s, 'walker', { x: 13, y: 12 });
  spawn(s, 'walker', { x: 12.25, y: 13.5 });
  spawn(s, 'walker', { x: 11, y: 12 });
  const [brute, front] = s.enemies;
  const pick = () => firstContact(s, sightLine(s, s.player, 0, 16));
  expect(pick()).toBe(front);
  front.y += front.radius + 0.069;
  expect(pick()).toBe(front);
  front.y += 0.01;
  expect(pick()).toBe(brute);
  front.y = 12;
  front.hp = 0;
  expect(firstContact(s, sightLine(s, s.player, 0, 2))).toBeUndefined();
  s.nav.walls.push({ x: 14, y: 12, w: 0.3, h: 2 });
  expect(pick()).toBeUndefined();
  s.nav.walls.length = 0;
  expect(pick()).toBe(brute);
  expect(firstContact(s, s.player)).toBeUndefined();
});

it('anchors touch hit confirmation at contact even if aim turns, and ignores wall chips', () => {
  const { s, view } = scene();
  const { fx, ops, calls } = recorder();
  const target = { x: 15, y: 12 };
  fx.add({ type: 'hit', x: 14.5, y: 12, family: 'Rifle' }, 0);
  s.time = 0.025;
  fx.draw(view, s, false);
  expect(calls('rotate')).toHaveLength(0);
  const contact = { type: 'hit' as const, x: 14.5, y: 12, to: target, family: 'Rail' };
  fx.add(contact, s.time);
  s.player.angle = Math.PI;
  fx.draw(view, s, false);
  const mark = view.project(target, 1.04);
  expect(calls('translate').at(-1)?.args).toEqual([mark.x, mark.y]);
  expect(calls('rotate').at(-1)?.args).toEqual([Math.PI / 4]);
  fx.add({ type: 'kill', ...target }, s.time);
  fx.draw(view, s, false);
  expect(calls('stroke').at(-1)?.style).toBe('#ffcb70');
  s.time += 1 / 60;
  fx.add(contact, s.time);
  fx.draw(view, s, false, { x: 60, y: 40 });
  expect(calls('stroke').at(-1)?.style).toBe('#fff5d9');
  expect(calls('translate').at(-1)?.args).toEqual([60, 40]);
  fx.clear();
  ops.length = 0;
  fx.draw(view, s, false);
  expect(calls('rotate')).toHaveLength(0);
});

it('keeps offscreen confirmation on the impact bearing and ignores unrelated deaths', () => {
  const { s, view } = scene();
  const { fx, calls } = recorder();
  s.player.angle = Math.PI;
  fx.add({ type: 'hit', family: 'Rail', x: 38, y: 12, to: { x: 39, y: 12 } }, 0);
  fx.add({ type: 'kill', x: 24, y: 12 }, 0);
  s.time = 0.04;
  fx.draw(view, s, false);
  const marker = calls('translate').at(-1)!.args;
  expect(marker[0]).toBeGreaterThan(view.project(s.player, 1.04).x);
  expect(marker[0]).toBeLessThan(view.width);
  expect(calls('stroke').at(-1)?.style).toBe('#fff5d9');
});

it('keeps shotgun sights distinct, including a stationary sight in reduced motion', () => {
  const { s, view } = scene();
  const { fx, calls, ops } = recorder();
  const aim = { x: 200, y: 170 };
  const draw = (still: boolean) => {
    ops.length = 0;
    fx.draw(view, s, still, aim);
    return calls('arc').find(({ args }) => args[2] > 8)?.args[2];
  };
  expect(draw(false)).toBeUndefined();
  s.player.primary!.gun = guns.find((g) => g.family === 'Shotgun')!;
  const idle = draw(false)!;
  expect(idle).toBeGreaterThan(10);
  fx.add({ type: 'shot', ...aim }, s.time);
  expect(draw(false)).toBeGreaterThan(idle);
  expect(draw(true)).toBe(idle);
});

it('draws distinct energy contacts, suppresses animated effects in still mode, and expires impacts', () => {
  const { s, view } = scene();
  const signatures = new Set<string>();
  for (const family of ['Laser', 'Ray', 'Arc', 'Frost', 'Rifle']) {
    const { fx, calls, ops } = recorder();
    fx.add({ type: 'hit', family, x: 14, y: 12, to: { x: 14.5, y: 12 } }, 0);
    s.time = 0.05;
    fx.draw(view, s, false);
    signatures.add(JSON.stringify(ops));
    ops.length = 0;
    fx.draw(view, s, true);
    expect(calls('ellipse')).toHaveLength(0);
    expect(calls('scale')).toHaveLength(0);
    s.time = 0.2;
    ops.length = 0;
    fx.draw(view, s, false);
    expect(calls('translate')).toHaveLength(0);
  }
  expect(signatures.size).toBe(5);
});

it('draws all forged range previews with balanced canvas state and no simulation changes', () => {
  for (const gun of guns) {
    const { s, tick } = rangeSession(maps[0], gun, true, true);
    const { fx, calls, ops } = recorder();
    const view = new View();
    view.follow(s.player, 390, 844, false);
    for (let i = 0; i < 36; i++) {
      tick();
      for (const event of s.cues) fx.add(event, s.time);
      if (i % 5) continue;
      const before = JSON.stringify([s.player, s.enemies, s.shots, s.seed, s.time]);
      ops.length = 0;
      fx.draw(view, s, false, { x: 180, y: 420 });
      expect(calls('restore').length).toBe(calls('save').length);
      expect(JSON.stringify([s.player, s.enemies, s.shots, s.seed, s.time])).toBe(before);
    }
  }
});
