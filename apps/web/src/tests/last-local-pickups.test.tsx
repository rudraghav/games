import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { drawLoot } from '@/games/last-local/loot';
import { maps } from '@/games/last-local/maps';
import { spit } from '@/games/last-local/sim-ballistics';
import { spawn } from '@/games/last-local/sim-horde';
import { loadGun } from '@/games/last-local/sim-model';
import { createState } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { gunArt } from '@/games/last-local/weapon-art';
import { View } from '@/games/last-local/world';

beforeEach(() => vi.stubGlobal('Path2D', class {}));
afterEach(() => vi.unstubAllGlobals());

// Record visible captions and sprites without a platform-specific canvas library.
function capture() {
  const labels: { title: string; x: number; y: number }[] = [];
  const sprites: { width: number; height: number }[] = [];
  const stack: number[] = [];
  const ctx = {
    globalAlpha: 1,
    save() {
      stack.push(this.globalAlpha);
    },
    restore() {
      this.globalAlpha = stack.pop()!;
    },
    measureText(title: string) {
      return { width: title.length * 7 };
    },
    fillText(title: string, x: number, y: number) {
      labels.push({ title, x, y });
    },
    drawImage(sprite: HTMLCanvasElement) {
      sprites.push(sprite);
    },
  };
  const pen = new Proxy(ctx, {
    get: (obj, prop) => Reflect.get(obj, prop) ?? (() => {}),
  }) as unknown as CanvasRenderingContext2D;
  return { pen, labels, sprites };
}

function field(w = 390, h = 844) {
  const s = createState(maps[0], guns[0], 113530);
  s.enemies.length = 0;
  s.pickups = [{ ...s.player, x: s.player.x + 3, id: 101, kind: 'gun', gun: guns[0], ttl: 22 }];
  s.supplyCache = undefined;
  const view = new View();
  view.follow(s.player, w, h);
  const render = () => {
    const { pen, labels } = capture();
    drawLoot(pen, view, s, true);
    return labels;
  };
  return { s, view, render };
}

it('shows one reachable weapon, then yields to the Take prompt or forge', () => {
  const { s, render } = field();
  const [drop] = s.pickups;
  s.pickups.push({ ...drop, id: 102, x: s.player.x - 4, gun: guns[1] });
  expect(render().map((x) => x.title)).toEqual([guns[0].name]);
  s.gunBag[drop.id] = { gun: guns[0], upgraded: true, ammo: 0, reserve: 0 };
  expect(render().map((x) => x.title)).toEqual([guns[0].evo + ' · Empty']);
  s.nav.walls.push({ x: s.player.x + 1.7, y: s.player.y, w: 0.3, h: 1 });
  expect(render().map((x) => x.title)).toEqual([guns[1].name]);
  drop.x = s.player.x + 1;
  expect(render()).toEqual([]);
  s.forging = loadGun(guns[0]);
  s.forgeTime = 3;
  drop.x = s.player.x + 3;
  expect(render()).toEqual([]);
});

it('never paints an approach caption over a crossing enemy or shot', () => {
  const { s, render, view } = field();
  const drop = s.pickups[0];
  const [label] = render();
  const torso = view.project(drop, 1.04);
  const dy = view.project({ ...drop, y: drop.y + 1 }, 1.04).y - torso.y;
  spawn(s, 'spitter', { x: drop.x, y: drop.y + (label.y - torso.y) / dy });
  expect(render()).toEqual([]);
  spit(s, s.enemies[0]);
  s.enemies.length = 0;
  expect(render()).toEqual([]);
  s.shots.length = 0;
  expect(render()).toEqual([label]);
  spawn(s, 'walker', drop);
  expect(render()).toEqual([]);
});

it('keeps every mobile caption on screen and clear of occupied sticks', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
  ]) {
    let seen = 0;
    for (const map of maps) {
      const s = createState(map, guns[0], 42);
      const view = new View();
      view.follow(s.player, w, h);
      const { pen, labels } = capture();
      const state = structuredClone(s);
      drawLoot(pen, view, s, true, true);
      expect(s).toEqual(state);
      expect(labels.length).toBeLessThanOrEqual(1);
      for (const { x, y, title } of labels) {
        seen++;
        const half = title.length * 3.5 + 7;
        expect(Math.min(x, w - x)).toBeGreaterThan(half);
        expect(Math.min(y, h - y)).toBeGreaterThan(90);
        const occupied = capture();
        drawLoot(occupied.pen, view, s, true, true, { id: 1, x, y, dx: 0, dy: 0 });
        for (const next of occupied.labels)
          expect(Math.abs(next.x - x) > half + 62 || Math.abs(next.y - y) > 74).toBe(true);
      }
    }
    expect(seen).toBeGreaterThan(0);
  }
});

it('falls back immediately, then shares one high-density armory stamp per upgrade across editions', () => {
  const { s, view } = field();
  const images: { src: string; onload: () => void }[] = [];
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => capture().pen }) });
  vi.stubGlobal(
    'Image',
    class {
      src = '';
      onload = () => {};
      constructor() {
        images.push(this);
      }
    },
  );
  const { pen, sprites } = capture();
  const item = s.pickups[0];
  for (const upgraded of [false, true]) {
    s.gunBag[item.id] = { ...loadGun(item.gun!), upgraded };
    const count = sprites.length;
    for (const arcade of [false, true]) drawLoot(pen, view, s, true, arcade);
    expect(sprites).toHaveLength(count);
    const image = images.at(-1)!;
    expect(
      decodeURIComponent(image.src.split(',')[1]).replace(' width="320" height="112"', ''),
    ).toBe(gunArt(item.gun!, upgraded));
    image.onload();
    for (const arcade of [false, true]) drawLoot(pen, view, s, true, arcade);
    expect(sprites).toHaveLength(count + 2);
    expect(sprites[count]).toBe(sprites[count + 1]);
    expect(sprites[count]).toMatchObject({ width: 216, height: 96 });
  }
  expect(sprites[0]).not.toBe(sprites[2]);
  expect(images).toHaveLength(2);
});
