import { expect, it } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { clear, crossing } from '@/games/last-local/sim-geometry';
import type { Point, Rect } from '@/games/last-local/types';

function check(a: Point, b: Point, walls: Rect[], pad: number) {
  // Use the exact segment test as an oracle for the fast bounds rejection.
  const unobstructed = walls.every(
    (wall) => crossing(a, b.x - a.x, b.y - a.y, wall, pad) === Infinity,
  );
  expect(clear(a, b, walls, pad)).toBe(unobstructed);
}

it('keeps grazing rays, endpoint contacts and stationary targets consistent with projectile cover', () => {
  const wall = { x: 12, y: 8, w: 1, h: 4 };
  for (const pad of [0, 0.42 - 1e-6, 0.46]) {
    const edge = { x: wall.x - wall.w / 2 - pad, y: wall.y - wall.h / 2 - pad };
    for (const delta of [-1e-5, -1e-9, 0, 1e-9, 1e-5]) {
      const point = { x: edge.x + delta, y: edge.y + delta };
      const left = { x: 1, y: point.y };
      const above = { x: point.x, y: 1 };
      check(point, point, [wall], pad);
      check(left, point, [wall], pad);
      check(point, above, [wall], pad);
      check(above, { x: point.x + 1e-7, y: 14 }, [wall], pad);
      check(left, { x: 27, y: point.y + 1e-7 }, [wall], pad);
    }
  }
});

it('agrees with full wall scans for all arena entries and shop routes', () => {
  for (const map of maps) {
    for (const walls of [map.blocks, [...map.blocks, map.gate]]) {
      for (const a of map.portals) {
        for (const b of [map.spawn, map.shop, map.press]) {
          check(a, b, walls, 0);
          check(b, a, walls, 0.42 - 1e-6);
        }
      }
    }
  }
});
