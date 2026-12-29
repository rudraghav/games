import { InstancedMesh, Scene } from 'three';
import { expect, it } from 'vitest';
import { createActors } from '@/games/last-local/actors';
import { maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { muzzleLight, View, worldResolution } from '@/games/last-local/world';

function stage() {
  const s = createArena(maps[0], guns[0], 224, true, true);
  const scene = new Scene();
  const pose = createActors(scene);
  const batches = scene.children.filter((o): o is InstancedMesh => o instanceof InstancedMesh);
  const matrices = () => batches.map((m) => m.instanceMatrix.array.slice(0, m.count * 16));
  const count = () => batches.reduce((total, b) => total + b.count, 0);
  return { s, scene, pose, batches, matrices, count };
}

it.each([false, true])(
  'keeps the world inside its budget and restores clarity after repeated load changes (Light %s)',
  (light) => {
    const quality = worldResolution(light);
    for (const [width, height, dpr] of [
      [320, 650, 3],
      [844, 390, 2],
      [390, 844, 3],
      [1280, 720, 1],
      [3840, 2160, 2],
      [9000, 300, 3],
    ]) {
      quality.reset();
      const ratio = () => quality.ratio(width, height, dpr);
      const full = ratio();
      expect(full).toBeLessThanOrEqual(dpr);
      expect(full * Math.max(width, height)).toBeLessThanOrEqual(4096);
      expect(Math.floor(width * full) * Math.floor(height * full)).toBeLessThanOrEqual(
        light ? 1690000 : 2400000,
      );
      if (width === 390) expect(full).toBe(light ? 1.75 : 2);
      expect(quality.compact()).toBe(false);
      for (let i = 0; i < 3; i++) {
        const old = ratio();
        quality.lower();
        expect(ratio()).toBeLessThan(old);
        expect(quality.compact()).toBe(true);
      }
      const floor = ratio();
      quality.lower();
      expect(ratio()).toBe(floor);
      for (let i = 0; i < 3; i++) {
        const old = ratio();
        quality.raise();
        expect(ratio()).toBeGreaterThan(old);
      }
      expect(ratio()).toBe(full);
      expect(quality.compact()).toBe(false);
    }
  },
);

it('times muzzle illumination to the actual shot and respects motion preferences, death and swapping', () => {
  const s = createArena(maps[0], guns[0], 52, true, false);
  expect(muzzleLight(s, false)).toBe(0);
  s.player.lastShotGun = guns[0].id;
  s.player.lastShotAt = s.time;
  const maximum = muzzleLight(s, false);
  expect(maximum).toBeGreaterThan(0);
  expect(maximum).toBeLessThanOrEqual(1);
  expect(muzzleLight(s, true)).toBe(0);
  s.player.sidearm = true;
  expect(muzzleLight(s, false)).toBe(0);
  s.player.sidearm = false;
  s.player.hp = 0;
  expect(muzzleLight(s, false)).toBe(0);
  s.player.hp = 100;
  s.time += 0.045;
  expect(muzzleLight(s, false)).toBeCloseTo(maximum / 4);
  s.time += 0.045;
  expect(muzzleLight(s, false)).toBe(0);
});

it('keeps the same movement phase across presentation copies without changing hitboxes or aim', () => {
  const first = stage(),
    second = stage();
  for (const { s } of [first, second]) {
    spawn(s, 'runner', { x: 21, y: 18 });
    s.player.vx = 5.8;
    s.enemies[0].vy = 3.5;
  }
  const initial = first.matrices();
  for (let i = 0; i < 12; i++) {
    const t = i / 120;
    first.s.time = second.s.time = t;
    first.pose(first.s);
    second.pose({
      ...second.s,
      player: { ...second.s.player },
      enemies: second.s.enemies.map((e) => ({ ...e })),
    });
  }
  expect(first.matrices()).not.toEqual(initial);
  expect(first.matrices()).toEqual(second.matrices());
  expect(first.s.player.x).toBe(first.s.map.spawn.x);
  expect(first.s.player.angle).toBe(0);
});

it('freezes secondary movement, including gait, dash and reload, in reduced motion', () => {
  const { s, pose, matrices } = stage();
  spawn(s, 'walker', { x: 21, y: 18 });
  s.player.vx = 5.8;
  s.enemies[0].vy = 1.9;
  pose(s);
  s.time = 0.2;
  pose(s);
  pose(s, true);
  const before = matrices();
  s.player.reload = 0.3;
  s.player.dashTime = 0.09;
  s.player.lastShotGun = guns[0].id;
  s.player.lastShotAt = s.time = 0.7;
  pose(s, true);
  expect(matrices()).toEqual(before);
  pose(s, false);
  expect(matrices()).not.toEqual(before);
});

it('preserves the hero and nearby details, trims distant figures and culls offscreen ones', () => {
  const { s, pose, batches, count } = stage();
  const v = new View();
  v.follow(s.player, 844, 390);
  pose(s, false, v);
  const solo = count();
  expect(batches.find((b) => b.name.endsWith('player marker'))?.count).toBe(3);
  spawn(s, 'runner', { x: s.player.x + 2, y: s.player.y });
  pose(s, false, v);
  const near = count();
  expect(near).toBeGreaterThan(solo);
  pose(s, false, v, true);
  expect(count()).toBe(near);
  s.enemies[0].x = s.player.x + 7;
  pose(s, false, v, true);
  expect(count()).toBeLessThan(near);
  expect(count()).toBeGreaterThan(solo);
  s.enemies[0].x = s.player.x + 28;
  pose(s, false, v, true);
  expect(count()).toBe(solo);
});

it('fits crowded shots in eleven fixed batches, retaining local costumes and valid transforms for every gun', () => {
  const { s, pose, batches, scene } = stage();
  for (let i = 0; i < 125; i++)
    spawn(s, i % 7 ? 'walker' : 'brute', { x: 5 + (i % 12), y: 6 + Math.floor(i / 12) });
  const buffers = batches.map((b) => b.instanceMatrix);
  for (const [i, gun] of guns.entries()) {
    s.time = i / 60;
    s.map = maps[i % maps.length];
    s.player.primary = {
      gun,
      upgraded: !!(i % 2),
      ammo: Math.ceil(gun.mag / 2),
      reserve: gun.reserve,
    };
    s.player.lastShotAt = s.time;
    s.player.lastShotGun = gun.id;
    pose(s);
    expect(scene.children).toHaveLength(11);
    for (const [j, m] of batches.entries()) {
      expect(m.instanceMatrix).toBe(buffers[j]);
      expect(m.count).toBeLessThanOrEqual(m.instanceMatrix.count);
      expect(
        m.instanceMatrix.array.subarray(0, 16 * Math.min(m.count, 45)).every(Number.isFinite),
      ).toBe(true);
    }
  }
});
