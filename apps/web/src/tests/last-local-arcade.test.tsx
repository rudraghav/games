import { describe, expect, it } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { spawn } from '@/games/last-local/sim-horde';
import { buildNav } from '@/games/last-local/sim-geometry';
import { createState, step } from '@/games/last-local/simulation';
import { powerFor, charge, cost, ready, unleash } from '@/games/last-local/special';
import { spit } from '@/games/last-local/sim-ballistics';

function fixture(id: string, swarm = true) {
  const s = createState(
    maps.find((m) => m.id === id)!,
    guns[0],
    16,
    swarm,
  );
  s.enemies = [];
  s.pickups = [];
  s.toSpawn = 0;
  s.nav = buildNav([]);
  Object.assign(s.player, { x: 18, y: 12, hp: 60, angle: 0, dashCooldown: 1.5 });
  for (const [x, y] of [
    [20, 12],
    [21, 13],
    [15, 10],
    [15, 14],
    [19, 15],
    [22, 12.5],
    [24, 15],
  ])
    spawn(s, 'walker', { x, y });
  s.remaining = s.enemies.length;
  s.kills = cost(s.swarm);
  return s;
}

describe('Destination powers', () => {
  it('gives every map its own power and distinct instructions', () => {
    const all = maps.map(powerFor);
    expect(new Set(all.map((x) => x.name)).size).toBe(maps.length);
    expect(new Set(all.map((x) => x.hint)).size).toBe(maps.length);
  });
  it.each(maps)('charges, fires and resets on $name', (map) => {
    for (const swarm of [true, false]) {
      const s = fixture(map.id, swarm);
      const saved = s.seed;
      s.kills--;
      expect(unleash(s)).toBe(false);
      expect(charge(s)).toBe(swarm ? 21 : 7);
      s.kills++;
      expect(ready(s)).toBe(true);
      expect(unleash(s)).toBe(true);
      expect(s.special.aim).toBe(0);
      expect(s.seed).toBe(saved);
      expect(charge(s)).toBe(0);
      expect(s.cues.at(-1)?.text).toBe(powerFor(map).name);
      expect(s.shots.length > 0 || s.enemies.some((e) => e.hp < e.maxHp)).toBe(true);
      expect(unleash(s)).toBe(false);
      s.kills += 2 * cost(swarm);
      expect(ready(s)).toBe(false);
      s.time += 3;
      expect(ready(s)).toBe(true);
      expect(charge(s)).toBe(cost(swarm));
      s.over = true;
      expect(unleash(s)).toBe(false);
    }
  });
  it('Four minarets covers the four market lanes independently of aim', () => {
    const s = fixture('charminar');
    s.player.angle = 0.8;
    unleash(s);
    expect(s.shots).toHaveLength(12);
    expect(s.shots.every((b) => b.effect === 'split')).toBe(true);
    for (const [x, y] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ])
      expect(s.shots.filter((b) => b.vx * x + b.vy * y > 17)).toHaveLength(3);
  });
  it('Riptide sweeps pursuers behind you onto opposite banks and leaves the edges alone', () => {
    const s = fixture('bangkok');
    const [, , north, south, outside] = s.enemies;
    unleash(s);
    expect(north.impulseY).toBeLessThan(0);
    expect(south.impulseY).toBeGreaterThan(0);
    expect(outside.hp).toBe(outside.maxHp);
  });
  it('Jackpot counts only visible targets and pays once on seven', () => {
    const s = fixture('vegas');
    const six = fixture('vegas');
    six.nav = buildNav([{ x: 23, y: 14.5, w: 0.5, h: 2 }]);
    const before = s.player.scrap;
    unleash(s);
    unleash(six);
    expect(s.player.scrap).toBe(before + 14);
    expect(six.player.scrap).toBe(before);
    const [full] = s.enemies;
    const [base] = six.enemies;
    expect(full.maxHp - full.hp).toBe(2 * (base.maxHp - base.hp));
  });
  it.each([
    ['antarctica', 'frost', 'shove', 12],
    ['filmcity', 'splash', 'splash', 9],
  ] as const)('%s repeats its volley along the same trajectories', (id, first, second, count) => {
    const s = fixture(id);
    unleash(s);
    const initial = s.shots.filter((b) => b.delay === 0 && b.effect === first);
    const replay = s.shots.filter((b) => b.delay > 0 && b.effect === second);
    expect(initial).toHaveLength(count);
    expect(replay.map((b) => [b.vx, b.vy])).toEqual(initial.map((b) => [b.vx, b.vy]));
  });
  it('Root network interrupts charges and spit attacks without cancelling a boss tell', () => {
    const s = fixture('singapore');
    const [charger, spitter, boss] = s.enemies;
    Object.assign(charger, { kind: 'charger', charge: 0.5 });
    Object.assign(spitter, { kind: 'spitter', windup: 0.5 });
    Object.assign(boss, { kind: 'boss', windup: 0.5 });
    unleash(s);
    expect(charger.charge).toBe(0);
    expect(spitter.windup).toBe(0);
    expect(spitter.special).toBeGreaterThanOrEqual(3);
    expect(boss.windup).toBe(0.5);
  });
  it('Feedback rewards placing the outer ring over the horde', () => {
    const s = fixture('berlin');
    const [near, , , , , far] = s.enemies;
    unleash(s);
    expect(far.maxHp - far.hp).toBe(3 * (near.maxHp - near.hp));
  });
  it('Lantern relay finishes weakened brutes in front and still respects boss health', () => {
    const s = fixture('kyoto');
    const [brute, boss, behind] = s.enemies;
    Object.assign(brute, { kind: 'brute', hp: 90, maxHp: 200 });
    Object.assign(boss, { kind: 'boss', hp: 90, maxHp: 200 });
    unleash(s);
    expect(brute.hp).toBe(0);
    expect(boss.hp).toBeGreaterThan(0);
    expect(boss.burn).toBeGreaterThan(0);
    expect(behind.hp).toBe(behind.maxHp);
  });
  it('Dhol blast clears nearby enemy fire and respects cover', () => {
    const s = fixture('wedding');
    const [blocked, , open] = s.enemies;
    s.nav = buildNav([{ x: 19, y: 12, w: 0.5, h: 4 }]);
    spit(s, open);
    spit(s, blocked);
    unleash(s);
    expect(blocked.hp).toBe(blocked.maxHp);
    expect(open.hp).toBeLessThan(open.maxHp);
    expect(s.shots.map((b) => b.x)).toEqual([blocked.x]);
  });
  it('Rewind flips a volley without creating extra rounds', () => {
    const s = fixture('london');
    spit(s, s.enemies[0], [Math.PI, Math.PI - 0.1]);
    unleash(s);
    expect(s.shots.length).toBe(2);
    expect(s.shots.every((b) => !b.hostile && b.vx > 0)).toBe(true);
    expect(s.player.dashCooldown).toBe(0);
  });
  it('uses the current aim and counts actual casualties exactly once', () => {
    const s = fixture('tokyo', false);
    const n = s.kills;
    step(
      s,
      {
        special: true,
        mx: 0,
        my: 0,
        ax: -1,
        ay: -0.6,
        fire: false,
        reload: false,
        interact: false,
        swap: false,
      },
      1 / 60,
    );
    expect(s.special.aim).toBeCloseTo(Math.atan2(-0.6, -1));
    expect(s.kills).toBeGreaterThan(n);
    expect(s.enemies.length).toBe(s.remaining);
    expect(s.kills - n + s.remaining).toBe(7);
    expect(s.enemies.find((e) => e.x > 19)).toBeDefined();
  });
  it('limits healing, ammunition and the charge even during a crowd clear', () => {
    const s = fixture('bali');
    s.player.hp = 98;
    unleash(s);
    expect(s.player.hp).toBe(100);
    const v = fixture('venice'),
      slot = v.player.primary!;
    slot.ammo = 0;
    slot.reserve = 3;
    unleash(v);
    expect([slot.ammo, slot.reserve]).toEqual([3, 0]);
    const r = fixture('reykjavik');
    r.enemies[1].frozen = 0.3;
    unleash(r);
    expect(r.enemies[0].frozen).toBe(4);
    expect(r.enemies[1].hp).toBeLessThan(r.enemies[0].hp);
  });
});
