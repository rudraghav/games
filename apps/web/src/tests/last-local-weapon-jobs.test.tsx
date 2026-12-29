import { describe, expect, it } from 'vitest';
import { gunDetail } from '@/games/last-local/armory';
import { buildNav } from '@/games/last-local/sim-geometry';
import { spawn } from '@/games/last-local/sim-horde';
import { createState, step } from '@/games/last-local/simulation';
import { maps } from '@/games/last-local/maps';
import type { EnemyKind, Input } from '@/games/last-local/types';
import { jobs, suited } from '@/games/last-local/weapon-jobs';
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
const gun = (name: string) => guns.find((g) => g.name === name)!;
function range(name: string, ...enemies: [EnemyKind, number, number][]) {
  const s = createState(maps[0], gun(name), 71);
  s.nav = buildNav([]);
  s.map = { ...s.map, hazards: [], blocks: [] };
  Object.assign(s, { toSpawn: 0, enemies: [], pickups: [], supplyCache: undefined });
  Object.assign(s.player, { x: 10, y: 15, angle: 0 });
  for (const [kind, x, y] of enemies) {
    spawn(s, kind, { x, y });
    Object.assign(s.enemies.at(-1)!, { hp: 4000, maxHp: 4000, speed: 0, special: 9 });
  }
  s.remaining = enemies.length + 1;
  return s;
}
const run = (s: ReturnType<typeof range>, seconds: number, input: Partial<Input> = {}) => {
  for (let i = 0; i < seconds * 60; i++) step(s, { ...idle, ...input }, 1 / 60);
};

describe('weapon jobs', () => {
  it('lets a gravity shell from a launcher hurt everyone it pulls in, but no other gravity gun', () => {
    // The front enemy is hit. The one beside it is inside the pull and is never touched.
    const beside = (name: string) => {
      const s = range(name, ['walker', 14, 15], ['walker', 14.4, 16.6]);
      run(s, 1 / 60, { fire: true });
      run(s, 1);
      return 4000 - s.enemies[1].hp;
    };
    // A tenth of 113, a third stronger against a walker.
    expect(beside('Little Planet')).toBeCloseTo(15.3, 0);
    const others = guns.filter((g) => g.effect === 'vortex' && g.family !== 'Launcher');
    expect(others.length).toBeGreaterThan(0);
    for (const { name } of others) expect(jobs[gun(name).family].crush).toBeUndefined();
  });

  it('gives all sixteen families a different job, and no enemy type to both lists', () => {
    const families = [...new Set(guns.map((g) => g.family))];
    expect(Object.keys(jobs).sort()).toEqual(families.sort());
    expect(new Set(Object.values(jobs).map((j) => j.title)).size).toBe(families.length);
    for (const job of Object.values(jobs))
      expect(job.best.filter((kind) => job.weak.includes(kind))).toEqual([]);
    // Every enemy type is somebody's job.
    const covered = new Set(Object.values(jobs).flatMap((j) => j.best));
    expect(covered.size).toBe(6);
  });
  it('shows the job in the Armory, coloured like the enemies', () => {
    const panel = gunDetail(guns.indexOf(gun('Bullet Train')), 0, false, false, '1 / 80');
    expect(panel).toContain('Armour breaker');
    expect(panel).toMatch(/Strong against <b style="color:#c795ff">Brutes<\/b>/);
    expect(panel).toContain('Weak against');
    expect(gunDetail(0, 0, false, false, '1 / 80')).not.toContain('Weak against');
  });
  it('rewards distance for long guns and closeness for shotguns', () => {
    expect(suited('Marksman', 'brute', 14)).toBeGreaterThan(1.6 * suited('Marksman', 'brute', 2));
    expect(suited('Shotgun', 'walker', 2)).toBeGreaterThan(1.6 * suited('Shotgun', 'walker', 8));
    for (const gap of [1, 6, 20]) expect(suited('Rifle', 'boss', gap)).toBe(1);
  });
  it('winds a machine gun up while it fires and slows the player only then', () => {
    const s = range('Main Stage');
    run(s, 0.5, { fire: true });
    const early = s.run.volleys;
    run(s, 2.2, { fire: true });
    const before = s.run.volleys;
    run(s, 0.5, { fire: true });
    expect(s.run.volleys - before).toBeGreaterThan(early);
    run(s, 0.1, { mx: 1, fire: true });
    const braced = s.player.vx;
    run(s, 0.1, { mx: 1 });
    expect(s.player.vx).toBeGreaterThan(braced * 1.15);
  });
  it('stops a rush with one revolver hit, and never moves a boss', () => {
    const s = range('Lucky Charm', ['charger', 13, 15], ['boss', 30, 5]);
    const [charger, boss] = s.enemies;
    Object.assign(charger, { windup: 0.5 });
    Object.assign(boss, { windup: 5 });
    run(s, 0.25, { fire: true });
    expect(charger.windup).toBe(0);
    expect(charger.charge).toBe(0);
    expect(boss.windup).toBeGreaterThan(4);
    const rifle = range('First Light', ['charger', 13, 15]);
    Object.assign(rifle.enemies[0], { windup: 0.5 });
    run(rifle, 0.25, { fire: true });
    expect(rifle.enemies[0].windup).toBeGreaterThan(0);
  });
  it('jumps an electric hit to three more enemies, but never twice to the same one', () => {
    const s = range(
      'Deep House',
      ['walker', 13, 15],
      ['walker', 14, 17],
      ['walker', 15, 19],
      ['walker', 16, 21],
      ['walker', 17, 23],
    );
    s.player.primary!.ammo = 1;
    s.player.primary!.reserve = 0;
    const links: number[] = [];
    for (let i = 0; i < 30; i++) {
      step(s, { ...idle, fire: i === 0 }, 1 / 60);
      links.push(...s.cues.filter((c) => c.type === 'link').map((c) => c.to!.x));
    }
    expect(links).toHaveLength(3);
    expect(new Set(links).size).toBe(3);
    expect(s.enemies.map((e) => e.hp < 4000)).toEqual([true, true, true, true, false]);
  });
  it('passes a fire on when a burning enemy dies, cooler each time', () => {
    const s = range('Golden Hour', ['walker', 13, 15], ['walker', 14.5, 15], ['walker', 20, 15]);
    run(s, 0.2, { fire: true });
    const [first, second, far] = s.enemies;
    expect(first.wildfire).toBe(true);
    const heat = first.burnDps;
    first.hp = 0.01;
    second.burn = second.burnDps = 0;
    run(s, 0.02);
    expect(second.burn).toBeGreaterThan(0);
    expect(second.burnDps).toBeCloseTo(heat * 0.75);
    expect(far.burn).toBe(0);
  });
  it('raises laser damage on one target and forgets it after a pause', () => {
    const s = range('Ultraviolet', ['boss', 16, 15]);
    const boss = s.enemies[0];
    Object.assign(boss, { windup: 99 });
    const hits: number[] = [];
    let hp = boss.hp;
    for (let i = 0; i < 200; i++) {
      step(s, { ...idle, fire: true }, 1 / 60);
      if (boss.hp < hp) hits.push(hp - boss.hp);
      hp = boss.hp;
    }
    expect(hits[4]).toBeGreaterThan(hits[0] * 1.15);
    run(s, 1.2);
    expect(boss.streakUntil).toBeLessThan(s.time);
  });
  it('makes every fifth shot of an oddity count three times', () => {
    const s = range('Buzzkill');
    const damage: number[] = [];
    let id = 0;
    for (let i = 0; i < 160 && damage.length < 5; i++) {
      step(s, { ...idle, fire: true }, 1 / 60);
      if (s.run.volleys > id) {
        id = s.run.volleys;
        damage.push(s.shots.at(-1)!.damage);
      }
    }
    expect(damage[4]).toBeCloseTo(damage[0] * 3);
    expect(damage[3]).toBeCloseTo(damage[0]);
  });
  it('lets the player run with an SMG and dodge sooner with a pistol', () => {
    const walk = (name: string) => {
      const s = range(name);
      run(s, 0.1, { mx: 1 });
      return s.player.vx;
    };
    expect(walk('Bubble Tea') / walk('First Light')).toBeCloseTo(1.12);
    const wait = (name: string) => {
      const s = range(name);
      step(s, { ...idle, dash: true }, 1 / 60);
      let n = 0;
      while (s.player.dashCooldown > 0 && n < 400) {
        step(s, idle, 1 / 60);
        n++;
      }
      return n;
    };
    expect(wait('Switchblade')).toBeLessThan(wait('First Light') * 0.75);
  });
});
