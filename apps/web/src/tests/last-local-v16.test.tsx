import { InstancedMesh, Scene } from 'three';
import { expect, it } from 'vitest';
import { createActors } from '@/games/last-local/actors';
import { actionTravel, footwork } from '@/games/last-local/combat-motion';
import { grass, maps } from '@/games/last-local/maps';
import { cue } from '@/games/last-local/sim-model';
import { createArena } from '@/games/last-local/simulation';
import { spawn } from '@/games/last-local/sim-horde';
import { soundPreview } from '@/games/last-local/audio';
import { sampleRate, render } from '@/games/last-local/sound-synthesis';
import { reflections, shot } from '@/games/last-local/sound-weapons';
import { falls, splatter } from '@/games/last-local/splatter';
import { guns } from '@/games/last-local/weapons';

it('keeps footsteps locked to distance across refresh rates and presentation copies', () => {
  const walk = (rate: number) => {
    const stride = footwork();
    for (let i = 0; i <= rate; i++) {
      stride.sample({ id: 4, x: i / rate, y: 0 }, i / rate, false, 1);
      stride.finish(i / rate);
    }
    const body = { id: 4, x: 1, y: 0 };
    const step = { ...stride.sample(body, 1, false, 1) };
    expect(step.effort).toBeGreaterThan(0.85);
    expect(stride.sample(body, 1.05, false, 1).phase).toBe(step.phase);
    expect(stride.sample(body, 1.06, true, 1).effort).toBe(0);
    stride.finish(2);
    expect(stride.sample(body, 2.05, false, 1).effort).toBe(0);
    return step.phase;
  };
  expect(walk(60)).toBeCloseTo(walk(120), 8);
  for (const gun of guns) {
    expect(actionTravel(gun, 0.015, false)).toBeGreaterThan(0);
    expect(actionTravel(gun, 0.015, true)).toBe(0);
    expect(actionTravel(gun, 0.24, false)).toBe(0);
  }
});

it.each([grass, maps[0]])('lands fallen figures short of a barricade on $name', (map) => {
  const arena = createArena(map, guns[0], 8, false, false);
  arena.nav.walls = [{ x: 11, y: 10, w: 1, h: 2 }];
  spawn(arena, 'walker', { x: 10, y: 10 });
  const victim = arena.enemies[0];
  victim.impactAngle = 0;
  const stains = splatter();
  for (let i = 0; i < 26; i++) stains.add(cue(arena, 'kill', victim), arena);
  expect(stains.marks()[0].angle).toBe(0);
  expect(stains.marks()[0].landing?.x).toBeCloseTo(10.08);
  const seen: number[] = [];
  const draw = (t: number) => falls(stains, t, 4, (_, x) => seen.push(x));
  draw(0);
  draw(0.16);
  draw(0.62);
  expect(seen).toHaveLength(8);
  expect(seen[0]).toBe(10);
  expect(seen[4]).toBeGreaterThan(10);
  expect(seen[4]).toBeLessThanOrEqual(10.08);
  expect(victim.x).toBe(10);
});

it('renders a short 3D fall in existing batches, and removes it instantly with reduced motion', () => {
  const scene = new Scene(),
    stains = splatter();
  const draw = createActors(scene, stains);
  const count = () => scene.children.reduce((total, m) => total + (m as InstancedMesh).count, 0);
  const arena = createArena(maps[0], guns[0], 1, false, false);
  spawn(arena, 'walker', { x: 6, y: 16 });
  stains.add(cue(arena, 'kill', arena.enemies.pop()!), arena);
  draw(arena, true);
  const atRest = count();
  arena.time = 0.15;
  draw(arena);
  expect(count()).toBeGreaterThan(atRest);
  expect(scene.children).toHaveLength(11);
  draw(arena, true);
  expect(count()).toBe(atRest);
  arena.time = 0.5;
  draw(arena);
  expect(count()).toBe(atRest);
});

it('keeps every gun attack dry until the first reflection and leaves room for other voices', () => {
  for (const gun of guns) {
    const dry = render(shot(gun, false, false));
    const room = dry.slice();
    reflections(room, sampleRate, 'ward', gun);
    expect(room.length).toBe(dry.length);
    expect(room.every((v) => Number.isFinite(v) && Math.abs(v) < 1)).toBe(true);
    expect(room.subarray(0, 500).every((v, i) => v === dry[i])).toBe(true);
    expect(room.some((v, i) => Math.abs(v - dry[i]) > 0.005)).toBe(true);
  }
});

it('uses the projectile family for sounds even after a weapon swap', () => {
  const hit = (family: string, gun: (typeof guns)[number]) => {
    const preview = soundPreview(grass, true, false, 0.4);
    preview.play(0, { type: 'hit', x: 7, y: 7, to: { x: 8, y: 7 }, family }, gun, false);
    return preview.finish();
  };
  const laser = hit('Laser', guns[0]);
  const other = hit('Laser', guns[18]);
  expect(laser.every((x, i) => x === other[i])).toBe(true);
  const ice = hit('Frost', guns[0]);
  expect(laser.some((x, i) => Math.abs(x - ice[i]) > 0.07)).toBe(true);
});
