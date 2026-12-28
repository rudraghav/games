import { supplyOffset } from '@/games/last-local/loot';
import { View } from '@/games/last-local/world';
import { expect, it, vi } from 'vitest';
import { graphicsLabel, unavailable, watchSurface } from '@/games/last-local/graphics';
import { grass, maps } from '@/games/last-local/maps';
import { runMenu } from '@/games/last-local/run-menu';
import { createState } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';

it('labels the active surface and keeps retries off deliberate low graphics and Arcade', () => {
  const state = createState(maps[0], guns[0], 43);
  const menu = (arcade: boolean, simple: boolean, light: boolean) =>
    runMenu(state, '', '', '', graphicsLabel(arcade, simple, light));
  const gpu = menu(false, false, false);
  expect(gpu).toContain('3D · WebGL 2');
  expect(gpu).not.toContain('Retry 3D');
  const fallback = menu(false, true, false);
  expect(fallback).toContain(unavailable);
  expect(fallback).toContain('data-action="retry-3d"');
  expect(fallback).toContain('data-action="resume"');
  expect(menu(false, true, true)).not.toContain('Retry 3D');
  expect(
    runMenu(createState(grass, guns[0], 1), '', '', '', graphicsLabel(true, false, true)),
  ).toContain('Arcade 2D');
  state.over = true;
  expect(menu(false, true, false)).not.toContain('Retry 3D');
});

it('ignores deliberately retired WebGL surfaces and handles an unexpected loss only once', () => {
  const canvas = new EventTarget() as HTMLCanvasElement;
  const lost = vi.fn();
  watchSurface(canvas, lost)();
  const signal = () => canvas.dispatchEvent(new Event('webglcontextlost'));
  signal();
  expect(lost).not.toHaveBeenCalled();
  const release = watchSurface(canvas, lost);
  signal();
  signal();
  release();
  expect(lost).toHaveBeenCalledTimes(1);
});

it('moves a supply badge clear of a dropped gun without moving the actual pickup', () => {
  for (const map of [grass, maps[4]]) {
    const state = createState(map, guns[0], 24);
    const view = new View();
    const item = {
      x: state.player.x + 2,
      y: state.player.y,
      kind: 'health' as const,
      id: 42,
      ttl: 5,
    };
    const gun = { ...item, kind: 'gun' as const, id: 43, gun: guns[1] };
    state.pickups = [item, gun];
    const start = { ...item };
    for (const [w, h] of [
      [390, 844],
      [844, 390],
      [1440, 960],
    ]) {
      view.follow(state.player, w, h, !!map.overhead);
      expect(supplyOffset(view, state, item)).toBeGreaterThanOrEqual(24);
      expect(supplyOffset(view, state, { ...item, x: item.x + 8 })).toBe(0);
      expect(supplyOffset(view, state, { ...item, y: item.y + 8 })).toBe(0);
      expect(item).toEqual(start);
    }
    state.pickups.pop();
    expect(supplyOffset(view, state, item)).toBe(0);
  }
});
