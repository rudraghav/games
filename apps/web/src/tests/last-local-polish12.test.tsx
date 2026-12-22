import { afterEach, expect, it, vi } from 'vitest';
import { createState, step } from '@/games/last-local/simulation';
import { fieldRecords } from '@/games/last-local/field-record';
import { refillTarget } from '@/games/last-local/field-guide';
import { recoil } from '@/games/last-local/combat-motion';
import { grass, yard } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { runMenu } from '@/games/last-local/run-menu';
import { updateMarket } from '@/games/last-local/sim-market';
import { splatter } from '@/games/last-local/splatter';

afterEach(() => vi.unstubAllGlobals());

it('only saves finished field runs, isolating paces and preserving higher scores', () => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k),
    setItem: (k: string, v: string) => data.set(k, v),
  });
  const r = fieldRecords();
  const s = createState(grass, guns[0], 42, true, true);
  s.kills = 156;
  expect(r.finish(s)).toBe(false);
  expect(data.size).toBe(0);
  s.over = true;
  expect(r.finish(s)).toBe(true);
  expect(runMenu(s, '', '', r.label(s, true))).toContain('New best · Siege · 156 kills');
  s.kills = 3;
  expect(r.finish(s)).toBe(false);
  expect(fieldRecords().best(s)).toBe(156);
  s.siege = false;
  expect(r.best(s)).toBe(0);
  expect(r.finish(s)).toBe(true);
  s.swarm = false;
  expect(r.best(s)).toBe(0);
  s.map = yard;
  expect(r.finish(s)).toBe(false);
  expect([...data.values()].sort()).toEqual(['156', '3']);
});
it('falls back to session-only records and rejects invalid stored values', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => 'Infinity',
    setItem: () => {
      throw new Error('denied');
    },
  });
  const r = fieldRecords(),
    s = createState(grass, guns[0], 12);
  expect(r.best(s)).toBe(0);
  s.kills = 1;
  s.over = true;
  expect(r.finish(s)).toBe(true);
  expect(r.label(s)).toBe('Best · Classic · 1 kill');
});
it('directs a depleted primary to the nearest refill even with pistol drawn', () => {
  const s = createState(grass, guns[0], 224, true, true);
  const slot = s.player.primary!;
  const ammo = { kind: 'ammo' as const, id: 123, x: 30, y: 15, ttl: 12 };
  const close = { ...ammo, id: 125, x: 17 };
  s.pickups = [ammo, close];
  expect(refillTarget(s)).toBeUndefined();
  slot.reserve = 0;
  expect(refillTarget(s)).toBeUndefined();
  slot.ammo = 0;
  s.player.sidearm = true;
  expect(refillTarget(s)).toBe(close);
  s.player.x = close.x;
  expect(refillTarget(s)).toBeUndefined();
  updateMarket(s, 1 / 60);
  expect(s.cues.at(-1)?.text).toContain('Swap to use');
  expect(refillTarget(s)).toBeUndefined();
  expect(slot.reserve).toBeGreaterThan(0);
});
it('keeps recoil through catch-up ticks without changing aim, and disables it for reduced motion', () => {
  const s = createState(grass, guns[0], 123);
  const input = {
    mx: 0,
    my: 1,
    ax: 1,
    ay: 0,
    fire: true,
    swap: false,
    interact: false,
    reload: false,
  };
  step(s, input, 1 / 60);
  step(s, { ...input, fire: false }, 1 / 30);
  expect(s.cues.some((q) => q.type === 'shot')).toBe(false);
  expect(s.player.lastShotGun).toBe(guns[0].id);
  expect(s.player.angle).toBe(0);
  const age = s.time - s.player.lastShotAt!;
  const kick = (family: string) =>
    recoil(
      guns.find((g) => g.family === family)!,
      age,
      false,
    );
  expect(kick('Laser')).toBeLessThan(kick('Rifle'));
  expect(kick('Shotgun')).toBeGreaterThan(kick('Rifle'));
  for (const g of guns) {
    expect(recoil(g, age, true)).toBe(0);
    expect(recoil(g, 0, false)).toBeGreaterThan(0);
    expect(recoil(g, 0.25, false)).toBe(0);
  }
});
it('bounds the fall history during mass kills and clears it on a retry', () => {
  const s = createState(grass, guns[0], 224, true, true);
  const effects = splatter();
  for (let i = 0; i < 180; i++)
    effects.add(
      {
        type: 'kill',
        x: 10,
        y: 10,
        fallen: {
          angle: 0,
          id: i,
          radius: 0.42,
          kind: 'walker',
          strain: 'crawler',
          impactAngle: 1.2,
        },
      },
      s,
    );
  expect(effects.marks().length).toBeLessThanOrEqual(125);
  expect(effects.marks().at(-1)?.victim?.id).toBe(179);
  expect(effects.marks().at(-1)?.victim?.impactAngle).toBe(1.2);
  effects.clear();
  expect(effects.marks()).toHaveLength(0);
});
