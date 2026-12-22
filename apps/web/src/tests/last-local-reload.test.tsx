import { describe, expect, it } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { held } from '@/games/last-local/sim-model';
import { createState, step } from '@/games/last-local/simulation';
import { reloadDuration, reloadMeter, shoot } from '@/games/last-local/sim-ballistics';
import { resolveChoice } from '@/games/last-local/tour';
import { runMenu } from '@/games/last-local/run-menu';
import type { Input } from '@/games/last-local/types';

const dt = 1 / 60;
const idle: Input = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  interact: false,
  reload: false,
  swap: false,
};
const tap = { ...idle, reload: true };
const stop = maps.find((m) => m.perkKind === 'reload')!;

function start(index = 0, fast = false) {
  const s = createState(stop, guns[index], 225, fast);
  if (fast) {
    s.player.perk = true;
    s.run.mods.push('reload');
    held(s).upgraded = true;
  }
  held(s).ammo = Math.floor(held(s).gun.mag / 2);
  shoot(s, tap, dt, false);
  return s;
}

describe('Quick reload', () => {
  it.each(guns.map((g, i) => [g.name, i] as const))(
    'uses the displayed interval for %s with and without all speed upgrades',
    (_, index) => {
      for (const fast of [true, false]) {
        const s = start(index, fast),
          slot = held(s);
        const total = slot.ammo + slot.reserve;
        const duration = reloadDuration(s);
        expect(s.player.reload).toBe(duration);
        const meter = reloadMeter(s);
        expect(meter.ready).toBe(false);
        expect((meter.end - meter.start) * duration).toBeGreaterThanOrEqual(0.08);
        for (let i = 0; i < Math.ceil(duration * 60) && !reloadMeter(s).ready; i++)
          shoot(s, idle, dt, false);
        expect(reloadMeter(s).ready).toBe(true);
        expect(s.player.reload).toBeGreaterThan(duration * 0.3);
        shoot(s, tap, dt, false);
        expect(s.player.reload).toBe(0);
        expect(slot.ammo).toBe(slot.gun.mag);
        expect(slot.ammo + slot.reserve).toBe(total);
        expect(s.cues.filter((c) => c.signal === 'quick')).toHaveLength(1);
        expect(s.run.quickLoads).toBe(1);
        expect(reloadMeter(s).available).toBe(false);
      }
    },
  );
  it('gives one attempt, never penalizes a miss, and rearms on a fresh magazine', () => {
    const s = start(),
      control = start();
    for (let i = 0; i < 120; i++) {
      shoot(s, tap, dt, false);
      shoot(control, idle, dt, false);
      expect(s.player.reload).toBe(control.player.reload);
    }
    expect(held(s)).toEqual(held(control));
    expect(s.cues.some((c) => c.signal === 'quick')).toBe(false);
    held(s).ammo--;
    shoot(s, tap, dt, false);
    expect(reloadMeter(s).available).toBe(true);
  });
  it('can finish an automatic reload and fire immediately without creating rounds', () => {
    const s = createState(stop, guns[0], 7);
    const slot = held(s);
    slot.ammo = 1;
    slot.reserve = 3;
    shoot(s, { ...idle, fire: true }, dt, false);
    expect(s.player.reload).toBeGreaterThan(0);
    for (let i = 0; i < 45; i++) shoot(s, idle, dt, false);
    expect(reloadMeter(s).ready).toBe(true);
    shoot(s, { ...tap, fire: true }, dt, false);
    expect([slot.ammo, slot.reserve, s.run.volleys]).toEqual([2, 0, 2]);
    expect(s.run.quickLoads).toBe(1);
  });
  it('does not award a timed reload on swap, and refills the pistol without consuming primary rounds', () => {
    const s = start();
    const weapon = { ...held(s) };
    s.player.reload *= 0.42;
    shoot(s, { ...idle, swap: true }, dt, false);
    expect(s.player.reload).toBe(0);
    expect(s.run.quickLoads).toBeUndefined();
    s.player.backup.ammo = 0;
    shoot(s, idle, dt, false);
    s.player.reload *= 0.42;
    shoot(s, tap, dt, false);
    expect(held(s).ammo).toEqual(held(s).gun.mag);
    expect(s.player.primary).toEqual(weapon);
    expect(s.run.quickLoads).toBe(1);
  });
  it('counts one success over a long frame and keeps the result, not the timer, across a tour stop', () => {
    const s = start();
    s.player.reload *= 0.42;
    step(s, tap, 0.15);
    expect(s.run.quickLoads).toBe(1);
    s.tour = { origin: s.map.id, stage: 1, elapsed: 0 };
    s.wave = 5;
    s.remaining = 0;
    s.intermission = 3;
    s.player.reload = 0.4;
    expect(resolveChoice(s, 'continue')).toBe(true);
    expect(s.player.reload).toBe(0);
    expect(s.run.quickLoads).toBe(1);
    expect(reloadMeter(s).ready).toBe(false);
    s.over = true;
    expect(runMenu(s, '')).toContain('1 quick reload');
  });
});
