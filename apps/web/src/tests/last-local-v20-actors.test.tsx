import { afterEach, expect, it, vi } from 'vitest';
import { arcadeActors } from '@/games/last-local/arcade-actors';
import { arcadeMaps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { loadGun } from '@/games/last-local/sim-model';
import { createArena } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { View } from '@/games/last-local/world';

afterEach(() => vi.unstubAllGlobals());

function angledScene() {
  vi.stubGlobal(
    'Path2D',
    class {
      roundRect() {}
      ellipse() {}
    },
  );
  const fills = vi.fn();
  const washes = vi.fn();
  const gradient = () => ({
    addColorStop(_: number, color: string) {
      if (!color) throw Error('Missing paint colour');
    },
  });
  const blits: string[] = [];
  const pen = new Proxy(
    {
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      fill: fills,
      fillRect: washes,
      drawImage(_: unknown, x: number, y: number) {
        blits.push(x + ',' + y);
      },
    },
    { get: (o, key) => Reflect.get(o, key) ?? (() => {}) },
  ) as unknown as CanvasRenderingContext2D;
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
  const s = createArena(
    arcadeMaps.find((m) => !m.overhead)!,
    guns[0],
    224,
    true,
    true,
  );
  const view = new View();
  view.follow(s.player, 844, 390, false);
  const actors = arcadeActors();
  function draw() {
    blits.length = 0;
    actors.draw(pen, view, s, false);
    return blits;
  }
  return { s, draw, fills, washes };
}

it('wraps angles without repainting and keeps all eight directions, roles and washes separate', () => {
  const { s, draw, fills, washes } = angledScene();
  spawn(s, 'walker', { x: s.player.x + 1, y: s.player.y });
  const mob = s.enemies[0];
  const poses = new Set<string>();
  // The horde shadow and player shadow precede the single enemy blit.
  for (let i = 0; i < 8; i++) {
    mob.angle = (i * Math.PI) / 4;
    const pose = draw()[2];
    poses.add(pose);
    fills.mockClear();
    mob.angle -= Math.PI * 2;
    expect(draw()[2]).toBe(pose);
    expect(fills).not.toHaveBeenCalled();
  }
  for (const elite of ['caller', 'guard', 'mortar'] as const) {
    mob.elite = elite;
    poses.add(draw()[2]);
  }
  mob.burn = 1;
  poses.add(draw()[2]);
  mob.frozen = 1;
  poses.add(draw()[2]);
  mob.hit = 0.1;
  poses.add(draw()[2]);
  // One tint for each edge, plus the three washes, which start from the sprite's own corner.
  expect(washes.mock.calls.filter(([x]) => x === -24)).toHaveLength(3);
  expect(poses.size).toBe(14);
});

it('keeps every angled weapon and upgrade distinct through recoil and reload', () => {
  const { s, draw, fills } = angledScene();
  const poses = new Set<string>();
  for (const gun of guns) {
    s.player.primary = loadGun(gun);
    s.player.sidearm = false;
    s.player.lastShotAt = s.time;
    s.player.lastShotGun = gun.id;
    s.player.reload = gun.reload * 0.5;
    for (const upgraded of [false, true]) {
      s.player.primary.upgraded = upgraded;
      poses.add(draw().join('|'));
      fills.mockClear();
      draw();
      expect(fills).not.toHaveBeenCalled();
    }
  }
  expect(poses.size).toBe(guns.length * 2);
});
