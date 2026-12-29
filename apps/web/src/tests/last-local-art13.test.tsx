import { afterEach, expect, it, vi } from 'vitest';
import { arcadeMaps, grass } from '@/games/last-local/maps';
import { createArena } from '@/games/last-local/simulation';
import { spawn } from '@/games/last-local/sim-horde';
import { guns } from '@/games/last-local/weapons';
import { loadGun } from '@/games/last-local/sim-model';
import { arcadeActors } from '@/games/last-local/arcade-actors';
import { overheadActors } from '@/games/last-local/overhead-actors';
import { brushes } from '@/games/last-local/actor-paint';
import { carried, fittings } from '@/games/last-local/carried-art';
import { View } from '@/games/last-local/world';

afterEach(() => vi.unstubAllGlobals());

function capture() {
  const layers: { width: number; height: number }[] = [];
  const sprites: number[][] = [];
  const rects: number[][] = [];
  const marks: string[] = [];
  class Path {
    constructor(public data = '') {}
    roundRect(...points: number[]) {
      this.data = JSON.stringify(points);
    }
    ellipse(...points: number[]) {
      this.data = JSON.stringify(points);
    }
  }
  vi.stubGlobal('Path2D', Path);
  const gradient = () => ({ addColorStop: (_: number, c: string) => marks.push(c) });
  const ctx = {
    imageSmoothingEnabled: false,
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    fill(p: Path) {
      marks.push(p.data);
    },
    fillRect(...coords: number[]) {
      rects.push(coords);
    },
    lineTo(...coords: number[]) {
      marks.push(JSON.stringify(coords));
    },
    drawImage(_: unknown, ...coords: number[]) {
      sprites.push(coords);
    },
  };
  const pen = new Proxy(ctx, {
    get: (o, k) => Reflect.get(o, k) ?? (() => {}),
  }) as unknown as CanvasRenderingContext2D;
  vi.stubGlobal('document', {
    createElement: () => {
      const page = { width: 0, height: 0, getContext: () => pen };
      layers.push(page);
      return page;
    },
  });
  const s = createArena(grass, guns[0], 224, true, true);
  const v = new View();
  v.follow(s.player, 844, 390, true);
  return { layers, sprites, rects, marks, pen, s, v };
}
it('draws distinctive receiver, barrel and paint on all 80 guns and their forged versions', () => {
  const { pen, marks } = capture();
  const profiles = new Set<string>();
  const widths = new Map<string, number>();
  for (const gun of guns) {
    widths.set(gun.family, fittings(gun).length);
    for (const forged of [false, true]) {
      marks.length = 0;
      carried(brushes(pen), gun, forged);
      profiles.add(marks.join('|'));
    }
  }
  expect(widths.size).toBe(16);
  expect(widths.get('Marksman')).toBeGreaterThan(widths.get('Pistol')!);
  expect(profiles.size).toBe(160);
});
it('uses one cached blit per visible mob and one contact shadow, with bounded atlas pages', () => {
  const { s, v, pen, marks, sprites, layers } = capture();
  const a = overheadActors();
  for (let i = 0; i < 160; i++) spawn(s, 'walker', { x: 15 + (i % 10), y: 12 + (i % 6) });
  const saved = structuredClone(s);
  a.draw(pen, v, s, false);
  expect(s).toEqual(saved);
  expect(pen.imageSmoothingEnabled).toBe(true);
  expect(layers[0].width).toBeGreaterThan(768);
  const baked = marks.length;
  sprites.length = 0;
  a.draw(pen, v, s, false);
  const n = sprites.length;
  expect(marks.length).toBe(baked);
  s.enemies.length = 0;
  sprites.length = 0;
  a.draw(pen, v, s, false);
  expect(n - sprites.length).toBe(320);
  for (const g of guns) {
    s.player.primary = loadGun(g);
    s.player.lastShotAt = s.time;
    s.player.lastShotGun = g.id;
    a.draw(pen, v, s, false);
    s.player.primary.upgraded = true;
    a.draw(pen, v, s, false);
  }
  expect(layers.length).toBeLessThanOrEqual(6);
  a.dispose();
  expect(layers.every((q) => q.width === 0 && q.height === 0)).toBe(true);
});
it('renders a teammate, downed cross and matching rescue meter from either seat', () => {
  const { s, v, pen, rects, sprites } = capture();
  const a = overheadActors();
  a.draw(pen, v, s, false);
  const solo = sprites.length;
  const mate = { ...structuredClone(s.player), id: 1, x: s.player.x - 1.25 };
  s.team = [mate];
  sprites.length = 0;
  a.draw(pen, v, s, false);
  expect(sprites.length).toBe(2 * solo);
  mate.hp = 0;
  mate.revive = 0.5;
  for (let i = 0; i < 2; i++) {
    rects.length = 0;
    const saved = structuredClone(s);
    a.draw(pen, v, s, false);
    expect(s).toEqual(saved);
    expect(rects.at(-1)).toEqual([-12, 7, 12, 3]);
    [s.player, s.team] = [mate, [s.player]];
  }
  a.dispose();
});
it('gives elite roles separate silhouettes, with frozen gait and suppressed flashes in reduced motion', () => {
  const { s, v, pen, sprites } = capture();
  const a = overheadActors();
  for (const elite of ['guard', 'caller', 'mortar'] as const) {
    spawn(s, 'walker', { x: 16, y: 14 });
    Object.assign(s.enemies.at(-1)!, { id: 10, elite, vx: 1 });
  }
  s.player.lastShotAt = s.time;
  s.player.lastShotGun = guns[0].id;
  // The first frame also paints each pose and its edge into the sheet.
  a.draw(pen, v, s, true);
  sprites.length = 0;
  a.draw(pen, v, s, true);
  const resting = sprites.slice();
  expect(new Set(sprites.slice(4, 7).map((r) => r.slice(0, 2).join(','))).size).toBe(3);
  s.time = 2;
  sprites.length = 0;
  a.draw(pen, v, s, true);
  expect(sprites).toEqual(resting);
  s.player.lastShotAt = s.time;
  sprites.length = 0;
  a.draw(pen, v, s, false);
  expect(sprites.length).toBeGreaterThan(resting.length);
  a.dispose();
});
it('paints distinct overhead boss silhouettes and a separate second phase', () => {
  const { pen, marks, v } = capture();
  const looks = new Set<string>();
  for (const map of arcadeMaps.filter((m) => m.overhead && m.id !== 'field')) {
    const s = createArena(map, guns[0], 4, true, true);
    spawn(s, 'boss', { x: 18, y: 16 });
    const a = overheadActors();
    marks.length = 0;
    a.draw(pen, v, s, false);
    looks.add(marks.join('|'));
    marks.length = 0;
    s.enemies[0].hp = 1;
    a.draw(pen, v, s, false);
    expect(marks.length).toBeGreaterThan(0);
    a.dispose();
  }
  expect(looks.size).toBe(4);
});
it('keeps local costumes on the doubled angled atlas and reuses its illustrated poses', () => {
  const { layers, pen, marks, sprites, v } = capture();
  const maps = arcadeMaps.filter((m) => !m.overhead);
  expect(maps).toHaveLength(28);
  const profiles = new Set<string>();
  for (const map of maps) {
    const s = createArena(map, guns[0], 224, true, true);
    v.follow(s.player, 844, 390, false);
    for (const [index, angle] of [0, Math.PI / 2, -Math.PI / 2].entries()) {
      spawn(s, 'walker', { x: s.player.x + 0.55, y: s.player.y + index * 0.5 });
      Object.assign(s.enemies.at(-1)!, { id: 5 * (index + 1), angle });
    }
    const a = arcadeActors();
    const saved = structuredClone(s);
    marks.length = sprites.length = 0;
    a.draw(pen, v, s, false);
    expect(s).toEqual(saved);
    expect(pen.imageSmoothingEnabled).toBe(true);
    profiles.add(marks.join('|'));
    const baked = marks.length;
    // Copies made while painting the sheet are not enemies on screen.
    sprites.length = 0;
    a.draw(pen, v, s, false);
    expect(marks.length).toBe(baked);
    const atlas = layers.find((l) => l.width > 1000)!;
    expect(atlas.width).toBeLessThanOrEqual(2048);
    expect(sprites.length).toBeGreaterThan(6);
    for (const [x, y, w, h] of sprites) {
      expect(w).toBe(96);
      expect(h).toBe(96);
      expect(x + w).toBeLessThanOrEqual(atlas.width);
      expect(y + h).toBeLessThanOrEqual(atlas.height);
    }
    a.dispose();
    expect(atlas.width).toBe(0);
  }
  expect(profiles.size).toBeGreaterThan(15);
});
