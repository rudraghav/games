import { expect, it } from 'vitest';
import { arcadeMaps, grass, maps } from '@/games/last-local/maps';
import { runMenu } from '@/games/last-local/run-menu';
import { distance } from '@/games/last-local/sim-geometry';
import { createState, prompt, step } from '@/games/last-local/simulation';
import { charge, ready, unleash } from '@/games/last-local/special';
import { decision } from '@/games/last-local/survival';
import { guns } from '@/games/last-local/weapons';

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
const dt = 1 / 60;

it('keeps Open Field overhead, exclusive to Arcade and free of obstacles or stations', () => {
  expect(arcadeMaps[1]).toBe(grass);
  expect(maps).not.toContain(grass);
  expect(grass.overhead).toBe(true);
  expect(grass.blocks).toEqual([]);
  expect(grass.hazards).toEqual([]);
  const s = createState(grass, guns[0], 224, true);
  expect(s.doors).toBeUndefined();
  expect(s.nav.walls).toEqual([]);
  expect(s.supplyCache).toBeUndefined();
  // Field has no economy. Even a funded player can only interact with guns.
  s.player.scrap = 500;
  s.pickups = [];
  for (const at of [grass.press, grass.shop, grass.gate]) {
    Object.assign(s.player, { x: at.x, y: at.y });
    expect(prompt(s)).toBe('');
  }
  Object.assign(s.player, grass.spawn);
  for (let i = 0; i < 60; i++) step(s, { ...idle, mx: -1, fire: true }, dt);
  expect(s.player.x).toBeCloseTo(grass.spawn.x - 5.8);
  expect(s.player.angle).toBeCloseTo(0);
  expect(s.run.volleys).toBeGreaterThan(0);
});

it('offers two other weapon families, auto-collects ammo and lets players trade back by choice', () => {
  const s = createState(grass, guns[0], 42, true);
  const p = s.player;
  const options = s.pickups.filter((item) => item.kind === 'gun');
  const ammo = s.pickups.find((item) => item.kind === 'ammo')!;
  expect(s.pickups).toHaveLength(3);
  expect(options).toHaveLength(2);
  expect(new Set([guns[0].family, ...options.map((item) => item.gun!.family)]).size).toBe(3);
  p.primary!.reserve = 0;
  Object.assign(p, { x: ammo.x, y: ammo.y });
  step(s, idle, dt);
  expect(s.pickups).not.toContain(ammo);
  expect(p.primary!.reserve).toBeGreaterThan(0);
  const original = p.primary;
  const item = options[0];
  Object.assign(p, { x: item.x, y: item.y });
  step(s, idle, dt);
  expect(p.primary).toBe(original);
  expect(prompt(s)).toContain(item.gun!.name);
  step(s, { ...idle, interact: true }, dt);
  expect(p.primary!.gun).toBe(item.gun);
  step(s, { ...idle, interact: true }, dt);
  expect(p.primary).toBe(original);
  expect(p.scrap).toBe(0);
});

it.each([
  [false, false, 4, 9],
  [true, false, 42, 72],
  [true, true, 76, 144],
] as const)(
  'feeds six uninterrupted waves with only gun and ammo drops (swarm %s, siege %s)',
  (swarm, siege, count, total) => {
    const s = createState(grass, guns[20], 224, swarm, siege);
    expect(s.enemies).toHaveLength(count);
    expect(s.remaining).toBe(total);
    expect(s.enemies.every((e) => distance(e, s.player) >= 6)).toBe(true);
    s.pickups = [];
    const drops = new Set<string>();
    // Fast-forward only the reinforcement timer and defeat each arriving batch.
    // The game still owns spawn selection, kill accounting, drops and wave transitions.
    for (let round = 1; round <= 6; round++) {
      expect(s.wave).toBe(round);
      const target = s.kills + s.remaining;
      for (let attempts = 0; s.remaining && attempts < 120; attempts++) {
        for (const e of s.enemies) {
          expect(e.elite).toBeUndefined();
          expect(['walker', 'runner', 'brute']).toContain(e.kind);
          e.hp = 0;
        }
        s.untilSpawn = 0;
        step(s, idle, dt);
        expect(s.remaining).toBe(s.enemies.length + s.toSpawn);
      }
      expect(s.kills).toBe(target);
      expect(s.intermission).toBeCloseTo(1.5);
      expect(decision(s)).toBeUndefined();
      for (const item of s.pickups) drops.add(item.kind);
      expect(s.player.scrap).toBe(0);
      expect(s.supplyCache).toBeUndefined();
      expect(s.tour).toBeUndefined();
      for (let i = 0; i < 91; i++) step(s, idle, dt);
      expect(s.wave).toBe(round + 1);
    }
    expect(drops).toEqual(new Set(['gun', 'ammo']));
    expect(charge(s)).toBe(0);
    expect(ready(s)).toBe(false);
    expect(unleash(s)).toBe(false);
    expect(s.run.mods).toEqual([]);
    expect(s.run.extracted).toBe(false);
  },
);

it('shows only usable supplies and relevant stats on pause and defeat', () => {
  const s = createState(grass, guns[0], 224, true, true);
  const paused = runMenu(s, '');
  expect(paused).toContain('Open Field floor plan');
  expect(paused).toContain('Guns');
  expect(paused).toContain('Ammo');
  expect(paused).toContain('Resume');
  s.over = true;
  const ended = runMenu(s, '');
  expect(ended).toContain('Try again');
  expect(ended).toContain('Map select');
  for (const menu of [paused, ended])
    expect(menu).not.toMatch(/forge|shop|scrap|local power|contract|world tour|boss|elite/i);
});
