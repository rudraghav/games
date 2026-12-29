import { describe, expect, it } from 'vitest';
import { bite, pace, swarmSpecial } from '@/games/last-local/difficulty';
import { grass, maps } from '@/games/last-local/maps';
import { hurt } from '@/games/last-local/sim-model';
import { spawn } from '@/games/last-local/sim-horde';
import { createState } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';

type Mode = 'classic' | 'swarm' | 'siege';
const state = (mode: Mode, map = maps[0], wave = 5) => {
  const s = createState(map, guns[0], 7, mode !== 'classic', mode === 'siege');
  s.enemies = [];
  s.wave = wave;
  return s;
};
// Enemies in a tight ring around the player, all close enough to bite.
const crowd = (s: ReturnType<typeof state>, count: number) => {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    spawn(s, 'walker', { x: s.player.x + Math.cos(a) * 0.6, y: s.player.y + Math.sin(a) * 0.6 });
  }
  return s.enemies[0];
};

describe('Last Local difficulty', () => {
  it('asks more of you in Swarm than in Classic', () => {
    const [classic, swarm, siege] = (['classic', 'swarm', 'siege'] as const).map((m) =>
      pace(state(m)),
    );
    for (const hard of [swarm, siege]) {
      expect(hard.growth).toBeGreaterThan(classic.growth);
      expect(hard.bite).toBeGreaterThan(classic.bite);
      expect(hard.grace).toBeLessThan(classic.grace);
      expect(hard.spit).toBeGreaterThan(classic.spit);
      expect(hard.volley).toBeGreaterThan(classic.volley);
      expect(hard.boss).toBeGreaterThanOrEqual(2);
    }
    expect(siege.bite).toBeGreaterThan(swarm.bite);
    expect(siege.grace).toBeLessThan(swarm.grace);
  });

  it('makes a crowd hurt more than one enemy, up to a limit, but never in Classic', () => {
    const hit = (mode: Mode, count: number) => {
      const s = state(mode);
      return bite(s, crowd(s, count), 12);
    };
    for (const mode of ['swarm', 'siege'] as const) {
      expect(hit(mode, 3)).toBeGreaterThan(hit(mode, 1));
      expect(hit(mode, 6)).toBeGreaterThan(hit(mode, 3));
      expect(hit(mode, 12)).toBe(hit(mode, 6));
      expect(hit(mode, 12)).toBeLessThan(35);
    }
    expect(hit('classic', 12)).toBe(hit('classic', 1));
  });

  it('starts a crowd gently and reaches full strength in round five', () => {
    const at = (wave: number) => {
      const s = state('swarm', maps[0], wave);
      return bite(s, crowd(s, 6), 12);
    };
    expect(at(1)).toBeLessThan(at(3));
    expect(at(3)).toBeLessThan(at(5));
    expect(at(9)).toBe(at(5));
  });

  it('gives the promised safe time after a hit', () => {
    for (const mode of ['classic', 'swarm', 'siege'] as const) {
      const s = state(mode);
      s.player.invulnerable = 0;
      hurt(s, 5);
      expect(s.player.invulnerable).toBe(pace(s).grace);
    }
  });

  it('holds special Swarm enemies back until you have met the basics', () => {
    const kinds = (wave: number) => {
      const s = state('swarm', maps[0], wave);
      return new Set(Array.from({ length: 1000 }, (_, i) => swarmSpecial(s, i / 1000)));
    };
    expect([...kinds(1)]).toEqual([undefined]);
    expect(kinds(2)).toEqual(new Set([undefined, 'charger']));
    expect(kinds(3)).toEqual(new Set([undefined, 'charger', 'spitter']));
    expect(kinds(4)).toEqual(new Set([undefined, 'charger', 'spitter', 'brute']));
  });

  it('leaves Open Field, and so two-player runs, on its original numbers', () => {
    for (const mode of ['swarm', 'siege'] as const) {
      const s = state(mode, grass);
      expect(pace(s)).toMatchObject({ growth: 0.055, bite: 0.5, crowd: 0, grace: 0.68, spit: 7 });
      expect(bite(s, crowd(s, 6), 12)).toBe(6);
    }
    expect(pace(state('classic', grass))).toMatchObject({ growth: 0.085, bite: 1, grace: 0.68 });
  });
});
