import { describe, expect, it } from 'vitest';
import { bossFor } from '@/games/last-local/bosses';
import { WARNING, chooseGates, inPassage, lineUp, noRush, outward } from '@/games/last-local/gates';
import { headline } from '@/games/last-local/headline';
import { hordeOf } from '@/games/last-local/hordes';
import { arcadeMaps, grass } from '@/games/last-local/maps';
import { firstBoss } from '@/games/last-local/score-run';
import { distance } from '@/games/last-local/sim-geometry';
import { harvest, spawn } from '@/games/last-local/sim-horde';
import { createState, step } from '@/games/last-local/simulation';
import type { EnemyKind, Input } from '@/games/last-local/types';
import { guns } from '@/games/last-local/weapons';

const walled = arcadeMaps.filter((m) => m !== grass);
const map = (id: string) => arcadeMaps.find((m) => m.id === id)!;
const idle: Input = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  reload: false,
  interact: false,
  swap: false,
};
const score = (id: string, siege = false, seed = 224) =>
  createState(map(id), guns[0], seed, true, siege, 'score');

describe('the plan each map sends its crowd with', () => {
  it('names at least three hordes on every map with gates, no two maps alike', () => {
    expect(hordeOf(grass)).toBeUndefined();
    const everywhere = walled.map((m) => {
      const { sends } = hordeOf(m)!;
      const names = sends.map(([name]) => name);
      expect(names.length, m.id).toBeGreaterThanOrEqual(3);
      expect(new Set(names).size, m.id).toBe(names.length);
      // At least two different moves, so a map never asks the same thing twice in a row.
      expect(new Set(sends.map(([, tactic]) => tactic)).size, m.id).toBeGreaterThan(1);
      return names.join();
    });
    expect(new Set(everywhere).size).toBe(walled.length);
  });

  it('closes a pincer from two sides, and an ambush comes from behind', () => {
    const s = score('charminar');
    let behind = 0;
    for (let i = 0; i < 40; i++) {
      Object.assign(s.player, { x: 20, y: 15, vx: 0, vy: -5 });
      const [a, b] = chooseGates(s, 2, [], 'pincer').map((n) => s.map.portals[n]);
      const p = s.player;
      expect((a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y)).toBeLessThan(0);
      const [back] = chooseGates(s, 1, [], 'behind');
      if (outward(s.map.portals[back]).y > 0) behind++;
    }
    expect(behind).toBeGreaterThan(28);
  });

  it('sends a flood at once and a tide in three parts', () => {
    const kinds = Array.from({ length: 24 }, (): EnemyKind => 'walker');
    const starts = (tactic: 'flood' | 'tide') => {
      const rush = { ...noRush(), gates: [0, 1] };
      lineUp(rush, kinds, tactic, 10);
      expect(rush.line).toHaveLength(24);
      return rush.line.map((e) => e.at - 10);
    };
    expect(Math.max(...starts('flood'))).toBeLessThan(1);
    const tide = starts('tide');
    for (const [from, to] of [
      [0, 0.9],
      [1.8, 2.8],
      [3.7, 4.7],
    ])
      expect(tide.filter((t) => t >= from && t < to)).toHaveLength(8);
  });
});

describe('a score run between walls', () => {
  /** Play on unhurt, taking a few off the front all the time. */
  function watch(s: ReturnType<typeof score>, seconds: number) {
    const seen = new Set(s.enemies.map((e) => e.id));
    const calls: { at: number; text: string }[] = [];
    let empty = 0,
      longest = 0,
      strays = 0,
      elites = 0,
      bosses = 0;
    for (let i = 0; i < seconds * 60; i++) {
      s.player.hp = 100;
      s.pickups = [];
      step(s, idle, 1 / 60);
      for (const c of s.cues.splice(0))
        if (c.type === 'wave' && c.text) calls.push({ at: s.time, text: c.text });
      for (const e of s.enemies)
        if (!seen.has(e.id)) {
          seen.add(e.id);
          if (!inPassage(e)) strays++;
          if (e.kind === 'boss') bosses++;
        }
      elites = Math.max(elites, s.enemies.filter((e) => e.elite).length);
      empty = s.enemies.length ? 0 : empty + 1 / 60;
      longest = Math.max(longest, empty);
      expect(s.intermission).toBe(0);
      if (i % 30 === 0)
        for (const e of s.enemies.filter((one) => !inPassage(one)).slice(0, 5)) e.hp = 0;
    }
    return { calls, longest, strays, elites, bosses };
  }

  it.each(['charminar', 'yard', 'moon'])('never stops, and only uses the gates, on %s', (id) => {
    const s = score(id);
    const { calls, longest, strays, elites, bosses } = watch(s, 110);
    expect(longest).toBeLessThan(1);
    expect(strays).toBe(0);
    expect(elites).toBeGreaterThan(0);
    expect(bosses).toBe(1);
    const names = hordeOf(s.map)!.sends.map(([name]) => name);
    const hordes = calls.filter((c) => c.text.includes(' · '));
    expect(hordes[0].at).toBeCloseTo(40, 0);
    expect(names.some((n) => hordes[0].text.startsWith(n))).toBe(true);
    const boss = hordes.find((c) => c.text.startsWith(bossFor(s.map).name))!;
    expect(boss.at).toBeCloseTo(firstBoss, 0);
  });

  it('lights the gate before a horde comes through it', () => {
    const s = score('rome');
    while (!s.score!.rush.at) {
      s.player.hp = 100;
      step(s, idle, 1 / 60);
    }
    const lit = s.time;
    expect(s.score!.rush.at - lit).toBeCloseTo(WARNING, 1);
    while (s.score!.rush.at) {
      s.player.hp = 100;
      step(s, idle, 1 / 60);
    }
    expect(s.score!.rush.line.length).toBeGreaterThan(8);
    expect(s.time - lit).toBeGreaterThan(1.6);
  });
});

describe('the message under the score', () => {
  it('keeps the name of a horde up while smaller news comes in', () => {
    const line = headline();
    expect(line.say(40, 2.2, true)).toBe(true);
    expect(line.say(40.5, 0.9)).toBe(false);
    expect(line.over(41)).toBe(false);
    expect(line.say(41, 2.2, true)).toBe(true);
    expect(line.over(43.3)).toBe(true);
    expect(line.say(43.3, 0.9)).toBe(true);
    // An ordinary message never blocks the next one.
    expect(line.say(43.4, 0.9)).toBe(true);
    line.say(90, 2.2, true);
    line.clear();
    expect(line.say(0, 1.8)).toBe(true);
  });

  it('calls every horde by name, in 2D and in 3D', () => {
    for (const style of ['score', 'street'] as const) {
      const s = createState(map('tokyo'), guns[0], 224, true, false, style);
      const called: string[] = [];
      for (let i = 0; i < 45 * 60; i++) {
        s.player.hp = 100;
        step(s, idle, 1 / 60);
        for (const c of s.cues.splice(0)) if (c.call) called.push(c.text!);
      }
      const names = hordeOf(s.map)!.sends.map(([name]) => name);
      expect(called.length, style).toBeGreaterThan(0);
      for (const text of called)
        expect(
          [...names, 'They found you'].some((n) => text.startsWith(n + ' · ')),
          text,
        ).toBe(true);
    }
  });
});

describe('room in a 3D crowd', () => {
  it('still pays for the forge in the second round', () => {
    const s = createState(map('tokyo'), guns[0], 3, false, false, 'street');
    let paid = 0;
    for (let i = 0; i < 90 * 60 && s.wave < 3; i++) {
      s.player.hp = 100;
      const before = s.player.scrap;
      for (const e of s.enemies) e.hp = 0;
      harvest(s);
      paid += s.player.scrap - before;
      step(s, idle, 1 / 60);
      s.cues.length = 0;
    }
    expect(s.wave).toBe(3);
    expect(paid).toBeGreaterThanOrEqual(200);
  });

  it('brings fewer than the ordinary rounds and keeps them further apart', () => {
    const start = (style?: 'street') => createState(map('tokyo'), guns[0], 3, true, false, style);
    expect([start().remaining, start('street').remaining]).toEqual([72, 50]);
    const gap = (style?: 'street') => {
      const s = start(style);
      s.enemies = [];
      s.wave = 1;
      s.intermission = 0;
      for (let i = 0; i < 2; i++) spawn(s, 'walker', { x: 20 + i * 0.2, y: 24 });
      for (let i = 0; i < 60; i++) {
        s.player.hp = 100;
        s.untilSpawn = 99;
        step(s, idle, 1 / 60);
        s.cues.length = 0;
      }
      return distance(s.enemies[0], s.enemies[1]) / s.enemies[0].radius;
    };
    expect(gap('street')).toBeGreaterThan(gap() * 1.2);
  });
});
