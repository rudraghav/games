import { expect, it } from 'vitest';
import { combatVfx } from '@/games/last-local/combat-vfx';
import { grass } from '@/games/last-local/maps';
import { advanceShots } from '@/games/last-local/sim-ballistics';
import { harvest, horde, spawn } from '@/games/last-local/sim-horde';
import type { Bullet } from '@/games/last-local/sim-model';
import { createArena } from '@/games/last-local/simulation';
import { splatter } from '@/games/last-local/splatter';
import { guns } from '@/games/last-local/weapons';
import { View } from '@/games/last-local/world';

function shot(family: string, effect: Bullet['effect'] = 'plain', chill = false) {
  const s = createArena(grass, guns[0], 94, true, false);
  s.player.x = 8;
  s.player.y = 10;
  spawn(s, 'walker', { x: 10, y: 10 });
  spawn(s, 'walker', { x: 10, y: 11.3 });
  const [target, other] = s.enemies;
  target.hp = chill ? 68 : 8;
  other.hp = 8;
  target.frozen = chill ? 1 : 0;
  const bullet: Bullet = {
    x: 8,
    y: 10,
    vx: 40,
    vy: 0,
    color: '#89bcff',
    family,
    hostile: false,
    effect,
    extra: 'plain',
    damage: 55,
    range: 14,
    hitId: -1,
    bounce: false,
    delay: 0,
  };
  s.shots = [bullet];
  s.player.angle = Math.PI;
  s.player.sidearm = true;
  advanceShots(s, 0.05);
  bullet.family = 'Pistol';
  bullet.color = '#110011';
  harvest(s);
  const kills = s.cues.filter((c) => c.type === 'kill');
  return { s, other, kills, event: kills[0] };
}

it('carries the actual lethal round through harvest after switching to the sidearm', () => {
  const { event, s, other } = shot('Laser');
  expect(event.family).toBe('Laser');
  expect(event.fallen?.finish).toEqual({ family: 'Laser', color: '#89bcff', effect: 'plain' });
  expect(event.fallen?.impactAngle).toBe(0);
  expect(other.finish).toBeUndefined();
  expect(other.hp).toBe(8);
  expect(s.run.hits).toBe(1);
  expect(s.kills).toBe(1);
});

it.each([
  ['Arc', 'chain', 'chain'],
  ['Launcher', 'splash', 'splash'],
  ['Revolver', 'plain', 'frost'],
] as const)(
  'preserves secondary %s kills and the direction to each victim',
  (family, fx, outcome) => {
    const { kills, s } = shot(family, fx, outcome === 'frost');
    expect(kills).toHaveLength(2);
    expect(kills[1].fallen?.finish).toMatchObject({ family, effect: outcome });
    expect(kills[1].fallen?.impactAngle).toBeGreaterThan(1);
    expect(s.run.hits).toBe(1);
  },
);

it('separates delayed burn damage from earlier direct shots', () => {
  const { s, other } = shot('Pistol');
  s.cues.length = 0;
  other.burn = 0.05;
  other.burnDps = 40;
  other.hp = 1;
  horde(s, 0.05);
  harvest(s);
  expect(s.cues.find((c) => c.type === 'kill')?.fallen?.finish?.effect).toBe('burn');
});

it('lands shotgun victims farther away than pistol victims and keeps the original bearing', () => {
  function landing(family: string, wall = false) {
    const { s, event } = shot(family);
    if (wall) s.nav.walls.push({ x: event.x + 0.54, y: event.y, w: 0.08, h: 2 });
    const ink = splatter();
    const seed = s.seed;
    ink.add(event, s);
    const mark = ink.marks()[0];
    expect(mark.landing?.y).toBe(event.y);
    expect(s.seed).toBe(seed);
    return mark.landing!.x - event.x;
  }
  expect(landing('Shotgun')).toBeGreaterThan(landing('Pistol'));
  expect(landing('Shotgun', true)).toBeLessThan(0.5);
});

it.each([true, false])(
  'projects distinct directional debris in overhead=%s with a fixed cap, lifetime and reduced motion',
  (overhead) => {
    const view = new View();
    const signatures = new Set<string>();
    const ops: [string, number[]][] = [];
    const c = new Proxy({} as Record<string, unknown>, {
      get: (o, key: string) => o[key] ?? ((...values: number[]) => ops.push([key, values])),
    }) as unknown as CanvasRenderingContext2D;
    const fx = combatVfx(c);
    const families = [
      'Pistol',
      'Rifle',
      'Shotgun',
      'Marksman',
      'Launcher',
      'Arc',
      'Ray',
      'Laser',
      'Frost',
      'Flame',
    ];
    for (const family of families) {
      const { s, event } = shot(family);
      s.player.hp = 0;
      s.shots = [];
      view.follow(event, 844, 390, overhead);
      fx.clear();
      event.fallen!.impactAngle = 0.52;
      fx.add(event, 0);
      s.time = 0.08;
      const draw = (still = false) => {
        ops.length = 0;
        fx.draw(view, s, still);
        return ops.filter(([k]) => k === 'rotate');
      };
      expect(draw()).toContainEqual(['rotate', [family === 'Flame' ? -Math.PI / 2 : 0.52]]);
      const p = view.project(event, 1.04);
      expect(ops).toContainEqual(['translate', [p.x, p.y]]);
      if (family !== 'Flame') expect(ops).toContainEqual(['scale', [1, view.squash]]);
      signatures.add(JSON.stringify(ops));
      for (let i = 0; i < 125; i++) fx.add(event, 0);
      expect(draw()).toHaveLength(72);
      expect(draw(true)).toHaveLength(0);
      s.time = 0.24;
      expect(draw()).toHaveLength(0);
    }
    expect(signatures.size).toBe(families.length);
  },
);
