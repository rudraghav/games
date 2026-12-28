import { expect, it, vi } from 'vitest';
import { bossWarnings } from '@/games/last-local/bosses';
import { attackLanes, threatOverlay } from '@/games/last-local/fx-threat';
import { grass, maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { View } from '@/games/last-local/world';

function setup(overhead = false) {
  const s = createArena(overhead ? grass : maps[0], guns[0], 229, true, false);
  s.nav.walls = [];
  Object.assign(s.player, { x: 20, y: 15 });
  function charge(kind: 'spitter' | 'charger' | 'boss' | 'brute', x: number, windup: number) {
    spawn(s, kind, { x, y: 15 });
    const e = s.enemies.at(-1)!;
    e.windup = windup;
    return e;
  }
  return { s, charge };
}

it('weights actual contact time over spawn order, proximity and attacks masked by cover', () => {
  const { s, charge } = setup();
  const fast = charge('charger', 15, 0.06);
  const behind = charge('spitter', 22, 0.03);
  const slow = charge('spitter', 17, 0.65);
  s.nav.walls.push({ x: 21, y: 15, w: 0.3, h: 2 });
  const order = [...s.enemies];
  const lanes = attackLanes(s);
  expect(lanes.map((l) => l.source)).toEqual([behind, slow, fast]);
  expect(lanes[0].eta).toBe(Infinity);
  expect(lanes[0].length).toBeCloseTo(22 - 21.15);
  expect(lanes[2].eta).toBeCloseTo(0.06 + (5 - fast.radius - s.player.radius - 0.06) / 10);
  expect(s.enemies).toEqual(order);
  s.player.y += 3;
  const dodged = attackLanes(s);
  expect(dodged.every((l) => l.eta === Infinity)).toBe(true);
  expect(dodged.every((l) => l.angle === l.source.angle)).toBe(true);
});

it('preserves every locked boss ray and draws a leading field lunge even on a miss', () => {
  const { s, charge } = setup();
  const boss = charge('boss', 14, 0.64);
  Object.assign(boss, { pattern: 'midnight' });
  expect(attackLanes(s).map((l) => l.angle)).toEqual(bossWarnings(s.map, boss));
  const field = setup(true);
  const brute = field.charge('brute', 14, 0.5);
  brute.shoulder = 'ready';
  brute.angle = Math.PI / 2;
  expect(attackLanes(field.s)).toMatchObject([{ rush: true, angle: Math.PI / 2, length: 6.5 }]);
  brute.windup = 0;
  expect(attackLanes(field.s)).toEqual([]);
});

it.each([true, false])(
  'keeps two strong lanes, all directions and a clear player cutout on mobile (overhead %s)',
  (overhead) => {
    const { s, charge } = setup(overhead);
    for (let i = 0; i < 8; i++) charge('spitter', 12 + i * 0.7, 0.5);
    const v = new View();
    v.follow(s.player, 390, 844, overhead);
    const hero = v.project(s.player, 1.04);
    const pen = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
      arc: vi.fn(),
      clip: vi.fn(),
      rect: vi.fn(),
      stroke: vi.fn(),
      globalAlpha: 1,
      strokeStyle: '',
    };
    const emphasis: number[] = [],
      tails: number[] = [];
    pen.stroke.mockImplementation(() => {
      if (pen.strokeStyle === '#ff79523d') tails.push(pen.lineTo.mock.lastCall![0]);
      if (pen.strokeStyle === '#300b15') emphasis.push(pen.globalAlpha);
    });
    const paint = threatOverlay(pen as unknown as CanvasRenderingContext2D);
    paint(v, s, hero);
    expect(pen.clip).toHaveBeenCalledWith('evenodd');
    expect(pen.arc).toHaveBeenCalledExactlyOnceWith(
      hero.x,
      hero.y,
      expect.any(Number),
      0,
      Math.PI * 2,
    );
    expect(pen.rotate).toHaveBeenCalledTimes(8);
    expect(emphasis).toHaveLength(8);
    expect(tails).toHaveLength(8);
    for (const end of tails) expect(end).toBeCloseTo(14 * v.scale);
    expect(emphasis.filter((a) => a > 0.7)).toHaveLength(2);
    expect(pen.save.mock.calls.length).toBe(pen.restore.mock.calls.length);
    s.enemies.length = 0;
    paint(v, s, hero);
    expect(pen.clip).toHaveBeenCalledOnce();
  },
);
