import { describe, expect, it } from 'vitest';
import {
  BOSS_RUSH_RANGE,
  BOSS_SHOT_RANGE,
  bossFor,
  bossPhase,
  bossRushing,
  bossWarnings,
} from '@/games/last-local/bosses';
import { createState } from '@/games/last-local/simulation';
import { advanceShots } from '@/games/last-local/sim-ballistics';
import { buildNav, clear, distance, pointNav } from '@/games/last-local/sim-geometry';
import { harvest, horde, spawn, startWave } from '@/games/last-local/sim-horde';
import { maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';

const dt = 1 / 60;
const roster = [
  {
    id: 'bellkeeper',
    maps: ['london', 'jaipur', 'paris', 'sydney', 'charminar', 'kyoto'],
    patterns: [8, 8, 12, 8, 8],
  },
  {
    id: 'headliner',
    maps: ['moon', 'seoul', 'rio', 'wedding', 'filmcity', 'berlin'],
    patterns: [5, 5, 9, 5, 5],
  },
  {
    id: 'undertow',
    maps: ['venice', 'bali', 'miami', 'santorini', 'bangkok'],
    patterns: [6, 3, 8, 3, 3],
  },
  {
    id: 'breaker',
    maps: ['rome', 'cairo', 'depot', 'mexico', 'antarctica'],
    patterns: ['rush', 5, 'rush', 'rush', 5],
  },
  {
    id: 'mirage',
    maps: ['tokyo', 'manhattan', 'reykjavik', 'dubai', 'vegas', 'singapore'],
    patterns: [1, 3, 3, 'rush', 1],
  },
];

function duel(id: string) {
  const arena = maps.find((a) => a.id === id)!;
  const s = createState({ ...arena, hazards: [] }, guns[0], 412);
  s.nav = buildNav([]);
  s.enemies = [];
  s.toSpawn = 0;
  s.remaining = 1;
  s.wave = 5;
  Object.assign(s.player, { x: 18, y: 15 });
  spawn(s, 'boss', { x: 12, y: 11 });
  const boss = s.enemies[0];
  boss.special = 0;
  return { s, boss };
}

describe('Last Local arena bosses', () => {
  it('refreshes a pursuit route when the player stops just behind a Santorini corner', () => {
    const map = maps.find((a) => a.id === 'santorini')!;
    const s = createState({ ...map, hazards: [] }, guns[0], 88);
    s.toSpawn = 0;
    s.enemies = [];
    // The first position sees the far corner. The last eighth of a tile
    // takes the player behind the wall and the runner needs one more turn.
    pointNav(s.nav, { x: 29.92, y: 13.065 });
    Object.assign(s.player, { x: 29.92, y: 13.19 });
    spawn(s, 'runner', { x: 1, y: 11 });
    const runner = s.enemies[0];
    for (let i = 0; i < 1200 && distance(s.player, runner) > 0.9; i++) horde(s, dt);
    expect(distance(s.player, runner)).toBeLessThanOrEqual(0.9);
  });

  it('assigns each destination to one named boss', () => {
    expect(roster.flatMap((b) => b.maps).sort()).toEqual(maps.map((m) => m.id).sort());
    expect(new Set(maps.map((m) => bossFor(m).name)).size).toBe(5);
    for (const map of maps) {
      expect(bossFor(map).id).toBe(roster.find((b) => b.maps.includes(map.id))?.id);
      expect(bossFor(map).hint).toBeTruthy();
    }
  });

  it('spawns exactly one boss every fifth round, even with extra forge guests and capped waves', () => {
    for (const wave of [1, 4, 5, 6, 9, 10, 30]) {
      const { s } = duel('tokyo');
      s.enemies = [];
      s.wave = wave - 1;
      s.time = 15;
      startWave(s);
      s.forgeGuests = 3;
      let bosses = 0,
        total = 0;
      for (let i = 0; i < 120; i++) {
        bosses += s.enemies.filter((e) => e.kind === 'boss').length;
        total += s.enemies.length;
        if (!s.forgeGuests && !s.toSpawn) break;
        s.enemies = [];
        s.untilSpawn = 0;
        horde(s, dt);
      }
      expect(total).toBe(s.remaining + 3);
      expect(bosses).toBe(wave % 5 === 0 ? 1 : 0);
    }
  });

  it.each(roster)(
    '$id commits to the shown headings across both phases',
    ({ maps: arenas, patterns }) => {
      const { s, boss } = duel(arenas[0]);
      const tells: number[][] = [];
      for (const [i, attack] of patterns.entries()) {
        s.shots = [];
        Object.assign(s.player, { x: 18, y: 15 });
        Object.assign(boss, { x: 12, y: 11, special: 0 });
        expect(bossWarnings(s.map, boss)).toEqual([]);
        horde(s, dt);
        const warning = bossWarnings(s.map, boss);
        tells.push(warning);
        expect(bossPhase(boss)).toBe(i < 2 ? 1 : 2);
        expect(boss.windup).toBeGreaterThanOrEqual(0.6);
        expect(warning.length).toBe(attack === 'rush' ? 1 : attack);
        expect(bossRushing(s.map, boss)).toBe(attack === 'rush');
        if (i === 1) boss.hp = boss.maxHp / 2;
        s.player.y += 4;
        // Crossing half health or dodging must not redirect an attack in progress.
        for (let n = 0; boss.windup > 0 && n < 62; n++) {
          if (s.shots.length || boss.charge > 0)
            throw Error('Attack before the end of its warning');
          horde(s, dt);
        }
        expect(boss.windup).toBe(0);
        expect(bossWarnings(s.map, boss)).toEqual([]);
        if (attack === 'rush') {
          expect(bossRushing(s.map, boss)).toBe(true);
          expect(s.shots).toHaveLength(0);
          for (let n = 0; boss.charge > 0 && n < 60; n++) horde(s, dt);
          expect(bossRushing(s.map, boss)).toBe(false);
          expect(boss.x).toBeCloseTo(12 + Math.cos(warning[0]) * BOSS_RUSH_RANGE);
          expect(boss.y).toBeCloseTo(11 + Math.sin(warning[0]) * BOSS_RUSH_RANGE);
        } else {
          expect(s.shots.length).toBe(attack);
          for (const [j, shot] of s.shots.entries()) {
            const speed = Math.hypot(shot.vx, shot.vy);
            expect(shot.hostile).toBe(true);
            expect(shot.range).toBe(BOSS_SHOT_RANGE);
            expect(shot.vx / speed).toBeCloseTo(Math.cos(warning[j]));
            expect(shot.vy / speed).toBeCloseTo(Math.sin(warning[j]));
          }
        }
      }
      expect(tells[0]).not.toEqual(tells[1]);
      expect(s.cues.filter((c) => c.text === 'Boss phase 2')).toHaveLength(1);
    },
  );

  it.each(['rome', 'tokyo'])('lets cover stop both a rush and a shot in %s', (id) => {
    const { s, boss } = duel(id);
    horde(s, dt);
    expect(boss.windup).toBeGreaterThan(0);
    s.nav = buildNav([{ x: 15, y: 15, w: 0.1, h: 20 }]);
    for (let i = 0; i < 110; i++) {
      horde(s, dt);
      advanceShots(s, dt);
    }
    expect(s.shots).toHaveLength(0);
    expect(s.player.hp).toBe(s.player.maxHp);
    expect(boss.charge).toBe(0);
    expect(boss.x).toBeLessThan(15);
    expect(boss.windup).toBe(0);
  });

  it('cancels an interrupted tell and credits the boss and drops only once', () => {
    const { s, boss } = duel('bali');
    horde(s, dt);
    expect(bossWarnings(s.map, boss).length).toBeGreaterThan(0);
    s.pickups = [];
    boss.hp = 0;
    expect(bossWarnings(s.map, boss)).toEqual([]);
    for (let i = 0; i < 90; i++) {
      horde(s, dt);
      harvest(s);
    }
    expect(s.shots).toHaveLength(0);
    expect(s.run.bosses).toBe(1);
    expect(s.kills).toBe(1);
    expect(s.player.scrap).toBe(75);
    expect(s.pickups.map((p) => p.kind)).toEqual(['gun']);
  });

  it('reaches a clear attack lane from every portal with the gate open or closed', () => {
    for (const map of maps) {
      const s = createState({ ...map, hazards: [] }, guns[0], 213);
      s.toSpawn = 0;
      s.wave = 5;
      for (const walls of [[...map.blocks, map.gate], map.blocks]) {
        s.nav = buildNav(walls);
        for (const portal of map.portals) {
          s.enemies = [];
          spawn(s, 'boss', portal);
          const boss = s.enemies[0];
          for (let i = 0; i < 1500 && !boss.windup && distance(boss, s.player) > 1.7; i++)
            horde(s, dt);
          expect(clear(boss, s.player, walls), map.id).toBe(true);
          expect(boss.windup > 0 || distance(boss, s.player) <= 1.7, map.id).toBe(true);
        }
      }
    }
  });
});
