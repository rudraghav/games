import { expect, it, vi } from 'vitest';
import { Scene, type InstancedMesh } from 'three';
import { createActors } from '@/games/last-local/actors';
import { drawLoot } from '@/games/last-local/loot';
import { maps } from '@/games/last-local/maps';
import { loadGun } from '@/games/last-local/sim-model';
import { spawn } from '@/games/last-local/sim-horde';
import { createState } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { View } from '@/games/last-local/world';

function stage() {
  const scene = new Scene(),
    view = new View();
  const state = createState(maps[0], guns[0], 89);
  const pose = createActors(scene);
  const x = state.player.x + 3,
    y = state.player.y;
  state.pickups = [{ kind: 'gun', gun: guns[0], id: 8, x, y, ttl: 31 }];
  view.follow(state.player, 1280, 720);
  const batches = scene.children as InstancedMesh[];
  const count = () => batches.reduce((n, m) => n + m.count, 0);
  const draw = (still = true) => pose(state, still, view);
  return { state, view, batches, draw, count, x, y };
}

it('renders the whole armory and the actual forged attachments in the shared actor batches', () => {
  const { state, view, batches, draw, count } = stage();
  const item = state.pickups[0];
  for (const gun of guns) {
    item.gun = gun;
    delete state.gunBag[item.id];
    draw();
    const standard = count();
    expect(view.modeledPickups.has(item.id), gun.id).toBe(true);
    state.gunBag[item.id] = { ...loadGun(gun), upgraded: true };
    draw();
    expect(count(), gun.id).toBeGreaterThan(standard);
    expect(batches).toHaveLength(11);
    for (const m of batches)
      expect(m.instanceMatrix.array.subarray(0, m.count * 16).every(Number.isFinite)).toBe(true);
  }
});

it('keeps supplies distinct and reserves overlapping and obscured drops for the faded HUD', () => {
  const { state, view, batches, draw, x, y } = stage();
  const silhouettes = new Set<string>();
  for (const kind of ['health', 'shield', 'scrap', 'ammo'] as const) {
    const supply = { x: x - 6, y, id: 9, kind, ttl: 18 };
    state.pickups[1] = supply;
    draw();
    expect([...view.modeledPickups]).toEqual([8, 9]);
    silhouettes.add(batches.map((m) => m.count).join(','));
    supply.x = x;
    draw();
    expect([...view.modeledPickups]).toEqual([8]);
  }
  expect(silhouettes.size).toBe(4);
  spawn(state, 'walker', { x, y });
  draw();
  expect(view.modeledPickups.size).toBe(0);
  state.pickups[0].x = x + 99;
  state.pickups.length = 1;
  draw();
  expect(view.modeledPickups.size).toBe(0);
});

it('keeps the approach caption and one ring without overlaying a second gun', () => {
  const { state, view, draw } = stage();
  const fillText = vi.fn(),
    ellipse = vi.fn(),
    fill = vi.fn();
  const ctx = { globalAlpha: 1, fillText, ellipse, fill, measureText: () => ({ width: 100 }) };
  const pen = new Proxy(ctx, {
    get: (target, key) => Reflect.get(target, key) ?? (() => {}),
  }) as unknown as CanvasRenderingContext2D;
  draw();
  drawLoot(pen, view, state, true);
  expect(ellipse).toHaveBeenCalledTimes(1);
  expect(fill).not.toHaveBeenCalled();
  expect(fillText.mock.calls[0][0]).toBe(guns[0].name);
  view.follow(state.player, 390, 844);
  expect(view.modeledPickups.size).toBe(0);
  view.follow(state.player, 390, 844, true);
  draw();
  expect(view.modeledPickups.size).toBe(0);
});

it('presents the finished forge gun without changing its gameplay state', () => {
  const { state, view, draw, x, y } = stage();
  state.pickups = [];
  state.map = { ...state.map, press: { x, y } };
  state.forging = loadGun(guns[0]);
  state.forgeTime = 0.2;
  draw();
  expect(view.modeledPickups.size).toBe(0);
  state.forgeTime = 0;
  draw();
  expect([...view.modeledPickups]).toEqual([0]);
  expect(state.forging.upgraded).toBe(false);
});
