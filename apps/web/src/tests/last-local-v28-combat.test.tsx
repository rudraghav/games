import { Color, InstancedMesh, Matrix4, Scene, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createActors } from '@/games/last-local/actors';
import {
  actionDuration,
  actionTravel,
  recoil,
  shoulderTravel,
} from '@/games/last-local/combat-motion';
import { maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { shot } from '@/games/last-local/sound-weapons';
import { guns } from '@/games/last-local/weapons';

function rig(family: string) {
  const gun = guns.find((g) => g.family === family)!;
  const state = createArena(maps[0], gun, 224, true, true);
  const scene = new Scene();
  const draw = createActors(scene);
  const positions = (name: string, paint?: number) => {
    const mesh = scene.getObjectByName('Figures · ' + name) as InstancedMesh;
    const color = new Color(),
      frame = new Matrix4();
    const points = [];
    for (let i = 0; i < mesh.count; i++) {
      mesh.getColorAt(i, color);
      if (paint !== undefined && color.getHex() !== paint) continue;
      mesh.getMatrixAt(i, frame);
      points.push(new Vector3().setFromMatrixPosition(frame));
    }
    return points;
  };
  const fire = (time: number) => {
    state.player.lastShotAt = state.time = time;
    state.player.lastShotGun = gun.id;
    draw(state);
  };
  return { state, fire, positions, draw, scene, gun };
}

it('links pump movement and both rack transients across the arsenal', () => {
  for (const gun of guns) {
    const close = actionDuration(gun);
    expect(actionTravel(gun, close / 4, false)).toBeCloseTo(1);
    expect(actionTravel(gun, close, false)).toBe(0);
    expect(shoulderTravel(gun, 0.015, true)).toBe(0);
    expect(shoulderTravel(gun, 0.015, false)).toBeGreaterThan(0);
    expect(shoulderTravel(gun, 1 / gun.rate, false)).toBe(0);
    if (!['Shotgun', 'Scatter', 'Marksman'].includes(gun.family)) continue;
    for (const arcade of [true, false]) {
      const report = shot(gun, false, arcade);
      expect(report.some((l) => l.at === close / 4 && l.from === 2370)).toBe(true);
      expect(report.some((l) => l.at === close && l.from === 3960)).toBe(true);
    }
  }
  const rifle = guns[0];
  expect(recoil({ ...rifle, damage: 48 }, 0, false)).toBeGreaterThan(
    recoil({ ...rifle, damage: 12 }, 0, false),
  );
});

it('ejects once per trigger into world space, clears on still and drops no stale cases', () => {
  const { state, draw, fire, positions, gun } = rig('Shotgun');
  const shells = () => positions('limbs', 0xcd453b);
  fire(0);
  expect(shells()).toHaveLength(0);
  state.time = actionDuration(gun) / 4;
  draw(state);
  const origin = shells()[0];
  state.time += 0.09;
  draw(state);
  const rising = shells();
  expect(rising).toHaveLength(1);
  expect(rising[0].y).toBeGreaterThan(origin.y);
  state.player.angle += Math.PI;
  state.player.x += 2;
  state.player.sidearm = true;
  draw(state);
  expect(shells()).toEqual(rising);
  state.time += 0.18;
  draw(state);
  expect(shells()[0].y).toBeLessThan(origin.y);
  draw(state, true);
  expect(shells()).toHaveLength(0);
  draw(state);
  expect(shells()).toHaveLength(0);
});

it('keeps the casing pool bounded and reserves it for ejecting weapons in full detail', () => {
  for (const family of ['Revolver', 'Flame', 'Ray', 'Rail', 'Rifle']) {
    const { state, draw, fire, positions, scene } = rig(family);
    for (let i = 0; i < 36; i++) fire(i / 120);
    const brass = () => positions('limbs', 0xffe592).length;
    if (family === 'Rifle') expect(brass()).toBeGreaterThan(0);
    else expect(brass()).toBe(0);
    expect(brass()).toBeLessThanOrEqual(8);
    expect(scene.children).toHaveLength(11);
    draw(state, false, undefined, true);
    expect(brass()).toBe(0);
  }
});

it('rebounds at the waist after impact while feet stay planted and the aim stays fixed', () => {
  const { state, draw, positions } = rig('Rifle');
  draw(state);
  const start = positions('forms').length;
  spawn(state, 'walker', state.player);
  const walker = state.enemies[0];
  walker.angle = 0;
  walker.impactAngle = Math.PI / 2;
  const frame = (hit: number) => {
    walker.hit = hit;
    draw(state);
    return positions('forms').slice(start, start + 5);
  };
  const rest = frame(0),
    initial = frame(0.11),
    settle = frame(0.0275);
  expect(initial.slice(0, 4)).toEqual(rest.slice(0, 4));
  expect(settle.slice(0, 4)).toEqual(rest.slice(0, 4));
  expect(initial[4].z).toBeGreaterThan(rest[4].z);
  expect(settle[4].z).toBeLessThan(rest[4].z);
  expect(walker.angle).toBe(0);
});
