import { expect, it, vi } from 'vitest';
import { InstancedMesh, Mesh, Scene, Vector3 } from 'three';
import { maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { createArena } from '@/games/last-local/simulation';
import { buildSet } from '@/games/last-local/scenery';
import { createActors } from '@/games/last-local/actors';
import { movingLights } from '@/games/last-local/scenery-motion';

it('reduces every district geometry buffer with the same two batches', () => {
  let prior = 0,
    packed = 0;
  for (const map of maps) {
    const scene = new Scene();
    buildSet(scene, map);
    expect(scene.children).toHaveLength(2);
    for (const item of scene.children as Mesh[]) {
      const attrs = item.geometry.attributes;
      const bytes = Object.values(attrs).reduce((n, a) => n + a.array.byteLength, 0);
      const full = attrs.position.count * 36;
      expect(bytes).toBeLessThanOrEqual((full * 21) / 36);
      expect(attrs.color.normalized).toBe(true);
      expect(Boolean(attrs.normal)).toBe(item.name === 'Scenery');
      packed += bytes + item.geometry.index!.array.byteLength;
      prior += full + item.geometry.index!.array.byteLength;
    }
  }
  expect(packed / prior).toBeLessThan(0.66);
});

it('keeps the body shadow aligned with district light as the player aims and lowers it on a dash', () => {
  const state = createArena(maps[0], guns[0], 111, true, true),
    scene = new Scene();
  const pose = createActors(scene, undefined, new Vector3(-1, 1, 0.5));
  const m = scene.getObjectByName('Figures · contacts') as InstancedMesh;
  const sample = (still = false) => {
    pose(state, still);
    const a = m.instanceMatrix.array;
    return [a[12] - state.player.x, a[14] - state.player.y];
  };
  const base = sample();
  expect(base[0]).toBeGreaterThan(0.3);
  expect(base[1] / base[0]).toBeCloseTo(-0.5);
  state.player.angle += Math.PI;
  expect(sample()).toEqual(base);
  state.player.dashTime = 0.09;
  expect(sample()[0]).toBeLessThan(base[0]);
  expect(sample(true)).toEqual(base);
});

it('uses the existing light stream for floor bounce, with no muzzle signal in reduced motion', () => {
  const noop = () => {};
  const ctx = {
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    closePath: noop,
    fill: noop,
    fillRect: noop,
    translate: noop,
    createRadialGradient: () => ({ addColorStop: noop }),
  };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  try {
    const scene = new Scene(),
      draw = movingLights(scene);
    const state = createArena(maps[0], guns[0], 111, true, true);
    const geometry = (scene.children[0] as Mesh).geometry;
    const count = (still: boolean) => {
      draw(state, still);
      return geometry.drawRange.count;
    };
    const resting = count(false),
      still = count(true);
    state.player.lastShotAt = state.time;
    state.player.lastShotGun = guns[0].id;
    expect(count(false)).toBeGreaterThan(resting);
    expect(count(true)).toBe(still);
    expect(scene.children).toHaveLength(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
