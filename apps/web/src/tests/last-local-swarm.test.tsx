import { describe, expect, it } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { createState, step } from '@/games/last-local/simulation';
import { clear, distance, inside, buildNav } from '@/games/last-local/sim-geometry';
import { horde, harvest, spawn, startWave } from '@/games/last-local/sim-horde';
import { choose, decision } from '@/games/last-local/survival';
import { drop } from '@/games/last-local/sim-market';
import type { Input } from '@/games/last-local/types';

const dt = 1 / 60;
const idle: Input = {
  mx: 0,
  my: 0,
  ax: 0,
  ay: 0,
  fire: false,
  interact: false,
  swap: false,
  reload: false,
};
const arcade = () => createState(maps[0], guns[0], 224, true);

describe('Last Local Swarm', () => {
  it('leaves classic starts and ammunition unchanged by default', () => {
    const s = createState(maps[0], guns[0], 224);
    expect(s).toEqual(createState(maps[0], guns[0], 224, false));
    expect(s.enemies).toHaveLength(4);
    expect(s.remaining).toBe(9);
    expect(s.enemies[0].hp).toBe(40);
    expect(s.player.primary?.ammo).toBe(guns[0].mag);
  });

  it.each(maps)('$name opens with a dense, separated pack and space to dodge', (map) => {
    for (const seed of [0, 224, 113530]) {
      const s = createState(map, guns[0], seed, true);
      expect(s.enemies).toHaveLength(42);
      expect(s.remaining).toBe(72);
      let visible = 0;
      for (const [i, e] of s.enemies.entries()) {
        if (Math.abs(e.x - s.player.x) < 10 && Math.abs(e.y - s.player.y) < 6.75) visible++;
        expect(distance(e, s.player)).toBeGreaterThan(5.5);
        expect(s.nav.walls.some((w) => inside(e, w, 0.42))).toBe(false);
        expect(s.enemies.slice(0, i).some((other) => distance(e, other) < 0.9)).toBe(false);
      }
      expect(visible).toBeGreaterThanOrEqual(30);
    }
  });

  it('hurries a lone pursuer around cover and slows it back down in view', () => {
    const s = arcade();
    s.nav = buildNav([{ x: 15, y: 10, w: 1, h: 8 }]);
    s.enemies = [];
    s.toSpawn = 0;
    s.remaining = 1;
    s.stragglerTime = 2.98;
    Object.assign(s.player, { x: 18, y: 10 });
    spawn(s, 'runner', { x: 12, y: 10 });
    const runner = s.enemies[0];
    horde(s, dt);
    expect(Math.hypot(runner.vx, runner.vy)).toBeCloseTo(runner.speed);
    horde(s, dt);
    expect(Math.hypot(runner.vx, runner.vy)).toBeGreaterThan(runner.speed);
    Object.assign(s.player, { x: 8, y: 10 });
    horde(s, dt);
    expect(Math.hypot(runner.vx, runner.vy)).toBeCloseTo(runner.speed);
  });

  it('separates reinforcements into bursts with quiet windows', () => {
    const s = arcade();
    // Nobody survives this long standing still. Watch the arrivals, not the player.
    s.player.hp = s.player.maxHp = 10_000;
    for (let i = 0; i < 150; i++) step(s, idle, dt);
    expect(s.toSpawn).toBe(30);
    for (let i = 0; i < 12; i++) step(s, idle, dt);
    expect(s.toSpawn).toBe(15);
    expect(s.enemies.length).toBeGreaterThanOrEqual(50);
    for (let i = 0; i < 120; i++) step(s, idle, dt);
    expect(s.toSpawn).toBe(15);
    for (let i = 0; i < 75; i++) step(s, idle, dt);
    expect(s.toSpawn).toBe(0);
  });

  it('reaches the crowd cap, drains queued guests and waves, and never loses a boss', () => {
    const s = arcade();
    s.enemies = [];
    s.wave = 14;
    startWave(s);
    s.forgeGuests = 3;
    s.remaining += 3;
    let peak = 0;
    for (let i = 0; i < 50 && s.remaining; i++) {
      s.untilSpawn = 0;
      horde(s, dt);
      peak = Math.max(peak, s.enemies.length);
      if (s.enemies.length === 125 || !s.toSpawn) for (const e of s.enemies.slice(0, 36)) e.hp = 0;
      harvest(s);
      expect(s.remaining).toBe(s.toSpawn + s.forgeGuests + s.enemies.length);
      expect(s.enemies.length).toBeLessThanOrEqual(125);
    }
    expect(peak).toBe(125);
    expect(s.remaining).toBe(0);
    expect(s.kills).toBe(243);
    expect(s.run.bosses).toBe(1);
    expect(s.intermission).toBe(4);
  });

  it('cuts a lane through a front rank, pays arcade scrap and resupplies at close range', () => {
    const s = arcade();
    s.nav = buildNav([]);
    s.enemies = [];
    s.pickups = [];
    s.remaining = 3;
    s.toSpawn = 0;
    const p = s.player;
    Object.assign(p, { x: 10, y: 10 });
    for (const x of [12, 13, 14]) spawn(s, 'walker', { x, y: 10 });
    const slot = p.primary!;
    slot.reserve = 0;
    drop(s, { x: 8.3, y: 10 }, 'ammo');
    step(s, { ...idle, ax: 1, fire: true }, dt);
    for (let i = 0; i < 8; i++) step(s, idle, dt);
    expect(s.kills).toBe(2);
    expect(p.scrap).toBe(4);
    expect(slot.reserve).toBe(Math.ceil(slot.gun.reserve / 2));
  });

  it('clears a five-round arcade run with live movement, reloading, pickups and upgrades', () => {
    const s = arcade(),
      p = s.player;
    // The route is a plain circle. Extra health keeps this about the run, not the difficulty.
    p.hp = p.maxHp = 1000;
    for (let i = 0; i < 150 * 60 && !s.over; i++) {
      const d = decision(s);
      if (d?.kind === 'exit') {
        choose(s, 'leave');
        break;
      }
      if (d?.kind === 'mods') choose(s, d.options[1] ?? d.options[0]);
      const target = s.enemies
        .filter((e) => clear(p, e, s.nav.walls))
        .sort((a, b) => distance(a, p) - distance(b, p))[0];
      const a = target ? Math.atan2(target.y - p.y, target.x - p.x) : 0;
      step(
        s,
        {
          ...idle,
          mx: Math.cos(0.8 * s.time),
          my: Math.sin(0.8 * s.time),
          ax: Math.cos(a),
          ay: Math.sin(a),
          fire: !!target,
        },
        dt,
      );
      if (s.remaining !== s.toSpawn + s.forgeGuests + s.enemies.length)
        throw Error('Swarm count drift');
      if (i === 1199) expect(s.kills).toBeGreaterThanOrEqual(72);
    }
    expect(s.kills).toBe(580);
    expect(s.run.bosses).toBe(1);
    expect(s.run.mods.length).toBe(2);
    expect(s.run.extracted).toBe(true);
    expect(p.hp).toBeGreaterThan(0);
  });
});
