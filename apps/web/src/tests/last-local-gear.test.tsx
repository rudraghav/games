import { expect, it } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { drop, interact, prompt, updateMarket } from '@/games/last-local/sim-market';
import { held } from '@/games/last-local/sim-model';
import { createState, step } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';

const dt = 1 / 60;
const idle = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  swap: false,
  reload: false,
  interact: false,
};

function exchange(ammo: number, reserve: number, upgraded = true) {
  const s = createState(maps[0], guns[0], 42);
  const slot = held(s);
  Object.assign(slot, { ammo, reserve, upgraded });
  s.pickups.length = 0;
  drop(s, s.player, 'gun');
  expect(prompt(s)).toBe('Take ' + s.pickups[0].gun!.name);
  interact(s);
  expect(held(s)).not.toBe(slot);
  return { s, slot };
}

it('identifies a dropped forged weapon and restores the exact magazine and reserve', () => {
  const { s, slot } = exchange(7, 21);
  expect(prompt(s)).toBe(`Take ${slot.gun.evo} · 7/21`);
  const id = s.pickups[0].id;
  interact(s);
  expect(held(s)).toBe(slot);
  expect(slot).toMatchObject({ upgraded: true, ammo: 7, reserve: 21 });
  expect(s.cues.at(-1)?.text).toBe(slot.gun.evo);
  expect(s.gunBag[id]).toBeUndefined();
});

it('uses the pistol on a dry pickup, then lets the player switch back after finding ammo', () => {
  const { s, slot } = exchange(0, 0);
  expect(prompt(s)).toBe(`Take ${slot.gun.evo} · Empty`);
  interact(s);
  expect(s.player.primary).toBe(slot);
  expect(held(s)).toBe(s.player.backup);
  expect(s.cues.at(-1)?.text).toContain('Pistol');
  for (let i = 0; i < 9; i++) step(s, { ...idle, fire: true }, dt);
  expect(s.player.backup.ammo).toBe(s.player.backup.gun.mag - 1);
  drop(s, s.player, 'ammo');
  step(s, { ...idle, swap: true }, dt);
  expect(held(s)).toBe(slot);
  expect(slot.reserve).toBeGreaterThan(0);
  expect(s.player.reload).toBeGreaterThan(0);
});

it('preserves an ongoing pistol reload when the retrieved primary is empty', () => {
  const { s } = exchange(0, 0);
  s.player.sidearm = true;
  s.player.backup.ammo = 0;
  s.player.reload = 0.4;
  interact(s);
  expect(held(s)).toBe(s.player.backup);
  expect(s.player.reload).toBe(0.4);
});

it('reloads a recovered gun that has spares and forgets expired gear', () => {
  const { s, slot } = exchange(0, 5, false);
  expect(prompt(s)).toBe(`Take ${slot.gun.name} · 0/5`);
  step(s, { ...idle, interact: true }, dt);
  expect(held(s)).toBe(slot);
  expect(s.player.reload).toBeGreaterThan(0);
  expect(Object.keys(s.gunBag)).toHaveLength(1);
  updateMarket(s, 33);
  expect(s.pickups).toHaveLength(0);
  expect(s.gunBag).toEqual({});
});
