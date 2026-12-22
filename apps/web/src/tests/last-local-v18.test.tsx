import { expect, it } from 'vitest';
import { arcadeMaps, grass, maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { gunDetail } from '@/games/last-local/armory';
import { bossFor, bossWarnings } from '@/games/last-local/bosses';
import { createArena, createState, step } from '@/games/last-local/simulation';
import { shoot } from '@/games/last-local/sim-ballistics';
import { horde, spawn, startWave } from '@/games/last-local/sim-horde';
import { payloadFor } from '@/games/last-local/forge-volley';
import { buildNav } from '@/games/last-local/sim-geometry';
import { assignWing, cutOff } from '@/games/last-local/pincer';

const dt = 1 / 60;
const fire = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: true,
  reload: false,
  interact: false,
  swap: false,
};
const tap = { ...fire, fire: false, reload: true };
const mapFor = (id: string) => arcadeMaps.find((m) => m.id === id)!;

// Keep one case per arena so an expensive layout can be identified directly.
it.each(arcadeMaps)('fires every standard gun on $name with the actual layout', (map) => {
  for (const gun of guns) {
    const s = createState(map, gun, 224);
    const target = s.enemies[0];
    const input = { ...fire, ax: target.x - s.player.x, ay: target.y - s.player.y };
    for (let i = 0; i < 18; i++) step(s, input, dt);
    expect(s.run.volleys, gun.name).toBeGreaterThan(0);
    expect(s.remaining).toBe(s.enemies.length + s.toSpawn);
    expect(s.shots.every((b) => Number.isFinite(b.x + b.y + b.damage + b.vx + b.vy))).toBe(true);
    expect(s.enemies.every((e) => Number.isFinite(e.x + e.y + e.hp))).toBe(true);
  }
});

it('arms a unique extra volley for each family without spending extra rounds', () => {
  const names = new Set<string>();
  const effects = new Set<string>();
  for (const [i, gun] of guns.entries()) {
    const s = createArena(maps[0], gun, 12, false, false);
    const slot = s.player.primary!;
    slot.upgraded = true;
    const mode = payloadFor(gun);
    names.add(mode.name);
    effects.add(mode.effect + ' ' + mode.extra);
    expect(gunDetail(i, i, false, true, 'Classic')).toContain(mode.name);
    shoot(s, fire, dt, false);
    const count = s.shots.length;
    s.shots = [];
    shoot(s, tap, dt, false);
    s.player.reload *= 0.42;
    shoot(s, tap, dt, false);
    expect(slot.primed).toBe(true);
    expect(slot.reserve).toBe(gun.reserve - 1);
    s.player.cooldown = 0;
    shoot(s, fire, dt, false);
    expect(s.shots).toHaveLength(count + mode.angles.length);
    expect(
      s.shots
        .slice(count)
        .every(
          (b) =>
            b.effect === mode.effect &&
            b.extra === mode.extra &&
            b.family === gun.family &&
            b.damage > 0,
        ),
    ).toBe(true);
    expect(slot.ammo).toBe(gun.mag - 1);
    expect(slot.primed).toBe(false);
    s.shots = [];
    s.player.cooldown = 0;
    shoot(s, fire, dt, false);
    expect(s.shots).toHaveLength(count);
  }
  expect(names.size).toBe(16);
  expect(effects.size).toBe(16);
});

it('keeps Open Field and standard guns uncharged, and honours a missed reload', () => {
  for (const [map, forged, miss] of [
    [grass, true, false],
    [maps[0], false, false],
    [maps[0], true, true],
  ] as const) {
    const s = createArena(map, guns[0], 0, false, false);
    const slot = s.player.primary!;
    slot.upgraded = forged;
    slot.ammo--;
    shoot(s, tap, dt, false);
    s.player.reload *= miss ? 0.9 : 0.42;
    shoot(s, tap, dt, false);
    expect(slot.primed).toBeFalsy();
  }
});

function contest(id: string) {
  const s = createArena({ ...mapFor(id), hazards: [] }, guns[0], 224, true, true);
  s.wave = 2;
  startWave(s);
  const leaders = s.enemies.filter((e) => e.champion);
  expect(leaders).toHaveLength(1);
  const leader = leaders[0];
  s.enemies = [leader];
  s.nav = buildNav([]);
  s.toSpawn = 0;
  Object.assign(s.player, { x: 20, y: 15 });
  Object.assign(leader, { x: 15, y: 15, special: 0 });
  return { s, leader };
}

it('gives both artillery targets a full warning and cancels the second on freeze', () => {
  const { s, leader } = contest('bali');
  horde(s, dt);
  expect(leader.mark).toEqual({ x: 20, y: 15 });
  s.player.y = 18;
  for (let i = 0; i < 80 && !leader.secondSalvo; i++) horde(s, dt);
  expect(leader.mark).toEqual({ x: 20, y: 18 });
  expect(leader.windup).toBe(1.25);
  expect(s.player.hp).toBe(100);
  leader.frozen = 1;
  horde(s, dt);
  expect(leader.mark).toBeUndefined();
  expect(leader.secondSalvo).toBe(false);
});
it('marches the shield without tracking a dodge', () => {
  const { s, leader } = contest('dubai');
  horde(s, dt);
  s.player.y = 18;
  for (let i = 0; i < 45; i++) horde(s, dt);
  expect(leader.x).toBeGreaterThan(15);
  expect(leader.angle).toBeCloseTo(0);
  expect(leader.windup).toBeGreaterThan(0);
});
it('organises visible allies into a pincer, then releases them to close in', () => {
  const { s } = contest('wedding');
  for (const y of [13, 17]) spawn(s, 'walker', { x: 15, y });
  for (let i = 0; i < 62; i++) horde(s, dt);
  const a = s.enemies[1],
    b = s.enemies[2];
  expect([a.wing, b.wing]).toEqual([-1, 1]);
  expect(cutOff(s, a, 5)).toBeLessThan(a.angle);
  expect(cutOff(s, b, 5)).toBeGreaterThan(b.angle);
  expect(cutOff(s, a, 2)).toBe(a.angle);
});
it('leads moving targets without steering into a wall, or changing the tour or field', () => {
  const s = createArena(mapFor('tokyo'), guns[0], 224, false, false);
  s.wave = 3;
  s.remaining = 5;
  Object.assign(s.player, { x: 20, y: 15, vy: 5 });
  spawn(s, 'runner', { x: 15, y: 15 });
  const e = s.enemies[0];
  assignWing(s, e, 2);
  s.nav = buildNav([]);
  expect(cutOff(s, e, 5)).toBeGreaterThan(0.4);
  s.nav = buildNav([{ x: 16, y: 16, w: 1, h: 0.5 }]);
  expect(cutOff(s, e, 5)).toBe(0);
  for (const tour of [false, true]) {
    const run = createArena(tour ? maps[0] : grass, guns[0], 224, true, true);
    if (tour) run.tour = { origin: maps[0].id, stage: 1, elapsed: 0 };
    run.wave = 2;
    startWave(run);
    expect(run.enemies.some((e) => e.wing || e.champion)).toBe(false);
  }
});
it('locks five distinct phase-two signatures to the angles shown before the dodge', () => {
  const styles = new Set<string>();
  for (const id of ['wedding', 'dubai', 'bali', 'london', 'rome']) {
    const { s, leader } = contest(id);
    s.enemies = [];
    spawn(s, 'boss', { x: leader.x, y: leader.y });
    const boss = s.enemies[0];
    boss.hp = boss.maxHp / 2;
    boss.special = 0;
    horde(s, dt);
    const angles = bossWarnings(s.map, boss);
    expect(angles.length).toBeGreaterThan(1);
    styles.add(bossFor(s.map).signature);
    s.player.y = 18;
    for (let i = 0; i < 65 && boss.windup > 0; i++) horde(s, dt);
    expect(s.shots.length).toBe(angles.length);
    s.shots.forEach((shot, i) => {
      const speed = Math.hypot(shot.vx, shot.vy);
      expect(shot.vx / speed).toBeCloseTo(Math.cos(angles[i]));
      expect(shot.vy / speed).toBeCloseTo(Math.sin(angles[i]));
    });
  }
  expect(styles.size).toBe(5);
});
