import { describe, expect, it } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { runMenu } from '@/games/last-local/run-menu';
import { reloadDuration } from '@/games/last-local/sim-ballistics';
import { buildNav } from '@/games/last-local/sim-geometry';
import { spawn } from '@/games/last-local/sim-horde';
import { hurt, type Mod } from '@/games/last-local/sim-model';
import { createState, step } from '@/games/last-local/simulation';
import { needed } from '@/games/last-local/special';
import { choose, decision, grant, record } from '@/games/last-local/survival';
import type { Input } from '@/games/last-local/types';
import { MODS, offer } from '@/games/last-local/upgrades';
import { guns } from '@/games/last-local/weapons';

const idle: Input = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  swap: false,
  interact: false,
  reload: false,
};
const ids = Object.keys(MODS) as Mod[];
function arena(mods: Mod[] = [], seed = 5, swarm = false) {
  const s = createState(maps[0], guns[0], seed, swarm);
  s.nav = buildNav([]);
  s.map = { ...s.map, hazards: [], blocks: [] };
  Object.assign(s, { toSpawn: 0, enemies: [], pickups: [], remaining: 1, supplyCache: undefined });
  Object.assign(s.player, { x: 20, y: 15 });
  for (const mod of mods) grant(s, mod);
  return s;
}
function clearRound(s: ReturnType<typeof arena>, wave: number) {
  return Object.assign(s, { wave, remaining: 0, intermission: 4 });
}

describe('upgrades', () => {
  it('states a gain and a cost on every card, and four of each kind', () => {
    expect(ids).toHaveLength(16);
    expect(new Set(ids.map((id) => MODS[id].icon)).size).toBe(16);
    for (const group of ['attack', 'defence', 'movement', 'supply'])
      expect(ids.filter((id) => MODS[id].group === group)).toHaveLength(4);
    for (const id of ids) {
      expect(MODS[id].gain.length, id).toBeGreaterThan(10);
      expect(MODS[id].cost.length, id).toBeGreaterThan(10);
    }
  });
  it('offers three different kinds, the same ones for the same run, and never one you own', () => {
    const seen = new Set<Mod>();
    const hands = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const s = clearRound(arena([], seed), 2);
      const options = offer(s);
      expect(options).toHaveLength(3);
      expect(new Set(options.map((id) => MODS[id].group)).size).toBe(3);
      expect(offer(s)).toEqual(options);
      s.wave = 4;
      grant(s, options[0]);
      expect(offer(s)).not.toContain(options[0]);
      options.forEach((id) => seen.add(id));
      hands.add(options.join());
    }
    expect(seen.size).toBe(16);
    expect(hands.size).toBeGreaterThan(100);
  });
  it('keeps offering until all sixteen are owned, then stops asking', () => {
    const s = clearRound(arena(ids.slice(0, 14)), 12);
    expect(offer(s)).toHaveLength(1);
    grant(s, ids[14]);
    grant(s, ids[15]);
    expect(decision(s)).toBeUndefined();
  });
  it('shows both sides on the card and pays scrap for a skip', () => {
    const s = clearRound(arena(), 2);
    const menu = runMenu(s, '');
    for (const id of offer(s)) expect(menu).toContain(`<em>${MODS[id].cost}</em>`);
    expect(choose(s, 'skip')).toBe(true);
    expect(s.player.scrap).toBe(60);
    expect(s.run.mods).toEqual([]);
    expect(decision(s)).toBeUndefined();
    expect(choose(clearRound(arena(), 5), 'skip')).toBe(false);
  });
  it('charges for each dial it turns', () => {
    const glass = arena(['glass']);
    hurt(glass, 10);
    expect(glass.player.hp).toBe(87);
    expect(arena(['armor']).player).toMatchObject({ hp: 160, maxHp: 160 });
    expect(arena(['dash']).player).toMatchObject({ hp: 90, maxHp: 90 });
    expect(arena(['dash']).player.dashPeriod).toBeCloseTo(1.4);
    expect(arena(['dash', 'aftershock']).player.dashPeriod).toBeCloseTo(1.9);
    expect(reloadDuration(arena(['roll']))).toBeCloseTo(guns[0].reload * 1.15);
    expect(needed(arena(['battery'], 5, true))).toBe(11);
    expect(needed(arena(['thorns'], 5, true))).toBe(28);
    const walk = (mods: Mod[]) => {
      const s = arena(mods);
      step(s, { ...idle, mx: 1 }, 1 / 60);
      return s.player.vx;
    };
    expect(walk(['boots']) / walk([])).toBeCloseTo(1.18);
    expect(walk(['armor']) / walk([])).toBeCloseTo(0.94);
    const health = (mods: Mod[]) => {
      const s = arena(mods);
      s.wave = 1;
      spawn(s, 'brute', { x: 30, y: 15 });
      return s.enemies[0].hp;
    };
    expect(health(['greed']) / health([])).toBeCloseTo(1.05, 1);
  });
  it('never kills a player by taking an upgrade with less health', () => {
    const s = arena();
    s.player.hp = 3;
    grant(s, 'dash');
    expect(s.player).toMatchObject({ hp: 3, maxHp: 90 });
  });
  it('reloads on a dodge, burns what touches you and feeds health by the size of the horde', () => {
    const roll = arena(['roll']);
    roll.player.primary!.ammo = 1;
    step(roll, { ...idle, dash: true }, 1 / 60);
    expect(roll.player.primary).toMatchObject({
      ammo: guns[0].mag,
      reserve: guns[0].reserve - guns[0].mag + 1,
    });
    const coat = arena(['thorns']);
    spawn(coat, 'brute', { x: 20.6, y: 15 });
    step(coat, idle, 1 / 60);
    expect(coat.player.hp).toBeLessThan(100);
    expect(coat.enemies[0].burn).toBeGreaterThan(1);
    for (const [swarm, health] of [
      [false, 74],
      [true, 56],
    ] as const) {
      const wind = arena(['siphon'], 5, swarm);
      wind.player.hp = 50;
      wind.kills = 20;
      record(wind, 20);
      expect(wind.player.hp).toBe(health);
    }
  });
});
