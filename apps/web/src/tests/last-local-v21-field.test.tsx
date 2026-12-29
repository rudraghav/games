import { afterEach, expect, it, vi } from 'vitest';
import { battlefield } from '@/games/last-local/battlefield';
import { firstContact, sightLine } from '@/games/last-local/combat-vfx';
import { createDuo, stepDuo } from '@/games/last-local/duo-sim';
import { projectDuo, receiveDuo } from '@/games/last-local/duo-wire';
import { fieldTerrain } from '@/games/last-local/field-terrain';
import { configureGear } from '@/games/last-local/inventory';
import { grass, yard } from '@/games/last-local/maps';
import { motionView } from '@/games/last-local/presentation';
import { radar } from '@/games/last-local/radar';
import { distance, fieldViewRadius, roaming } from '@/games/last-local/sim-geometry';
import { horde, spawn, startWave } from '@/games/last-local/sim-horde';
import { createArena, createState, step } from '@/games/last-local/simulation';
import { projectRun } from '@/games/last-local/spectator';
import { splatter } from '@/games/last-local/splatter';
import { autoTarget } from '@/games/last-local/touch-controls';
import type { Input } from '@/games/last-local/types';
import { guns } from '@/games/last-local/weapons';
import { View } from '@/games/last-local/world';
import { yardRadar } from '@/games/last-local/yard-radar';

const idle: Input = {
  mx: 0,
  my: 0,
  ax: 0,
  ay: 0,
  fire: false,
  swap: false,
  interact: false,
  reload: false,
};
const dt = 1 / 60;
const displays = [
  [390, 844],
  [844, 390],
  [320, 568],
  [1280, 720],
  [1920, 1080],
  [3440, 960],
  [420, 1500],
];

afterEach(() => vi.unstubAllGlobals());

it.each([
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, -1],
  [-1, -1],
  [-1, 1],
  [1, 1],
])(
  'crosses the old perimeter in direction %i, %i with a continuous pursuit and supplies',
  (mx, my) => {
    const s = createState(grass, guns[0], 224, true, true);
    const p = s.player;
    configureGear(p, {});
    p.primary!.reserve = 0;
    p.invulnerable = 30;
    const firstIds = s.enemies.map((e) => e.id);
    let high = 0,
      pressure = 0;
    for (let i = 0; i < 1200; i++) {
      step(s, { ...idle, mx, my }, dt);
      high = Math.max(high, s.pickups.length);
      if (i > 600 && s.enemies.some((e) => distance(e, p) < 6)) pressure++;
    }
    const length = (20 * 5.8) / Math.hypot(mx, my);
    expect(p.x).toBeCloseTo(grass.spawn.x + mx * length, 6);
    expect(p.y).toBeCloseTo(grass.spawn.y + my * length, 6);
    expect(s.enemies.slice(0, firstIds.length).map((e) => e.id)).toEqual(firstIds);
    expect(s.enemies.every((e) => distance(e, p) < 31)).toBe(true);
    expect(s.kills).toBe(0);
    expect(s.remaining).toBe(s.enemies.length + s.toSpawn);
    expect(pressure).toBeGreaterThan(240);
    expect(high).toBeLessThanOrEqual(14);
    expect(p.stowed!.length).toBeGreaterThanOrEqual(3);
    expect(p.stowed!.length).toBeLessThanOrEqual(4);
    expect(new Set(p.stowed!.map((slot) => slot.gun.family)).size).toBe(p.stowed!.length);
    expect(p.primary!.reserve).toBeGreaterThan(0);
    expect(s.pickups.every((item) => item.kind === 'ammo' || item.kind === 'gun')).toBe(true);
    expect(s.run.mods).toEqual([]);
    expect(p.scrap).toBe(0);
  },
);

it('keeps both ranks and replacements outside every screen, then brings the first wave into view', () => {
  for (const [swarm, siege] of [
    [false, false],
    [true, false],
    [true, true],
  ]) {
    const s = createState(grass, guns[0], 224, swarm, siege);
    const cameras = displays.map(([w, h]) => {
      const v = new View();
      v.follow(s.player, w, h, true, roaming(s));
      expect(v.project(s.player)).toEqual({ x: w / 2, y: h / 2 });
      expect(Math.hypot(w, h) / (2 * v.scale)).toBeLessThanOrEqual(fieldViewRadius + 1e-6);
      return v;
    });
    const opening = s.enemies.length;
    if (swarm) {
      const sectors = new Set(
        s.enemies.map((e) =>
          Math.floor((4 * (Math.atan2(e.y - s.player.y, e.x - s.player.x) + Math.PI)) / Math.PI),
        ),
      );
      expect(sectors.size).toBe(8);
    }
    s.untilSpawn = 0;
    step(s, idle, dt);
    expect(s.enemies.length).toBeGreaterThan(opening);
    for (const v of cameras) {
      expect(
        s.enemies.every((e) => {
          const { x, y } = v.project(e);
          const r = v.scale * e.radius;
          return x < -r || x > v.width + r || y < -r || y > v.height + r;
        }),
      ).toBe(true);
    }
    for (let frame = 0; frame < 135; frame++) step(s, idle, dt);
    expect(s.enemies.some((e) => distance(e, s.player) < 10)).toBe(true);
  }
});

it('survives several old arena widths and clears the full opening Siege wave while firing on the move', () => {
  const s = createState(grass, guns[0], 224, true, true);
  const p = s.player,
    view = new View(),
    target = autoTarget();
  configureGear(p, {});
  const firstWave = s.remaining;
  for (let frame = 0; frame < 60 * 45; frame++) {
    const controls = { ...idle, mx: 1 };
    view.follow(p, 390, 844, true, true);
    target(s, controls, view, true);
    step(s, controls, dt);
  }
  expect(p.hp).toBeGreaterThan(0);
  expect(s.wave).toBeGreaterThan(1);
  expect(s.kills).toBeGreaterThan(firstWave);
  expect(p.x).toBeGreaterThan(240);
  expect(s.shots.every((b) => Number.isFinite(b.x + b.y + b.range))).toBe(true);
  expect(s.remaining).toBe(s.enemies.length + s.toSpawn);
  expect(s.enemies.length).toBeLessThanOrEqual(160);
});

it('aims, interpolates, shoots, stains and lands fallen enemies at large signed coordinates', () => {
  const s = createArena(grass, guns[0], 97, true, false);
  const p = s.player;
  p.x = -12561;
  p.y = 67448;
  s.remaining = 1;
  spawn(s, 'walker', { x: p.x + 4, y: p.y });
  const target = s.enemies[0];
  const end = sightLine(s, p, 0, 12);
  expect(end).toEqual({ x: p.x + 12, y: p.y });
  expect(firstContact(s, end)).toBe(target);
  step(s, { ...idle, mx: -1, ax: 1, fire: true }, dt);
  const visible = motionView()(s, dt / 2, false);
  expect(visible.player.x).toBeLessThan(p.x);
  expect(visible.enemies[0].x).toBeLessThan(target.x);
  expect(visible.shots[0].x).toBeGreaterThan(s.shots[0].x);
  expect(visible.shots[0].x).toBeLessThan(p.x + 1.3);
  for (let i = 0; i < 16 && !s.kills; i++) step(s, idle, dt);
  expect(s.kills).toBe(1);
  const cue = s.cues.find((c) => c.type === 'kill')!;
  const stains = splatter();
  stains.add(cue, s);
  const landing = stains.marks()[0].landing!;
  expect(distance(landing, target)).toBeLessThan(1);
  const marks = battlefield();
  marks.add({ type: 'reload', x: p.x, y: p.y }, s);
  expect(marks.count()).toBe(1);
  const x = p.x;
  step(s, { ...idle, mx: -1, dash: true }, 0.18);
  expect(p.x).toBeLessThan(x - 2);
  expect(p.y).toBeCloseTo(67448);
});

it('moves the pause plan and public radar with the player without changing the public wire', () => {
  const s = createState(grass, guns[0], 224, true);
  const before = projectRun(s);
  s.pickups = [{ kind: 'ammo', id: 200, x: s.player.x - 4, y: s.player.y + 2, ttl: 10 }];
  const withAmmo = projectRun(s);
  for (const p of [s.player, ...s.pickups, ...s.enemies]) {
    p.x -= 1234;
    p.y += 9234;
  }
  const after = projectRun(s);
  expect(before.pack).toBe(after.pack);
  expect(after).toEqual(withAmmo);
  expect(radar(grass, s)).toContain('cx="18" cy="16"');
  expect(radar(grass, s)).toContain('cx="20" cy="15"');
  s.pickups.push({ kind: 'gun', gun: guns[4], id: 201, x: s.player.x + 2, y: s.player.y, ttl: 5 });
  const dots: [string, number, number][] = [];
  const pen = {
    fillStyle: '',
    fillRect(x: number, y: number, w: number, h: number) {
      dots.push([pen.fillStyle, Math.round((x + w / 2) / 1.7), Math.round((y + h / 2) / 1.7)]);
    },
  };
  yardRadar(
    new Proxy(pen, {
      get: (o, k) => Reflect.get(o, k) ?? (() => {}),
    }) as unknown as CanvasRenderingContext2D,
    new View(),
    s,
  );
  for (const [color, x, y] of [
    ['#6be2cc', 18, 16],
    ['#efab52', 21, 15],
  ]) {
    expect(dots).toContainEqual([color, x, y]);
    expect(radar(grass, s)).toContain(`cx="${x}" cy="${y}" r="0.65" fill="${color}"`);
  }
});

it('resolves overlapping bodies far from the original fixed grid, including negative coordinates', () => {
  const s = createArena(grass, guns[0], 144, true, true);
  Object.assign(s.player, { x: -2000, y: -1724 });
  const point = { x: -1996, y: -1724 };
  for (let i = 0; i < 2; i++) spawn(s, 'walker', point);
  s.remaining = 2;
  horde(s, dt);
  expect(distance(s.enemies[0], s.enemies[1])).toBeGreaterThan(0.1);
  const heads = s.crowd!.heads;
  horde(s, dt);
  expect(s.crowd!.heads).toBe(heads);
});

it('leaves two-seat field simulation, both presentation copies and other maps inside their perimeter', () => {
  const duo = createDuo([guns[0], guns[10]], 224, 'swarm');
  for (let i = 0; i < 480; i++)
    stepDuo(
      duo,
      [
        { ...idle, mx: 1 },
        { ...idle, mx: -1 },
      ],
      dt,
    );
  const packet = projectDuo(duo.s);
  for (const s of [
    duo.s,
    receiveDuo(packet, 0),
    receiveDuo(packet, 1),
    createState(yard, guns[0], 224),
  ]) {
    expect(roaming(s)).toBe(false);
    for (const p of [s.player, ...s.enemies]) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(40);
      expect(p.y).toBeLessThanOrEqual(30);
    }
  }
  expect(duo.s.player.x).toBeCloseTo(39.58);
  expect(duo.s.team![0].x).toBeCloseTo(0.42);
});

it('covers every camera corner across pasture seams with a bounded, deterministic sheet', () => {
  const context = () =>
    new Proxy(
      {
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
      } as Record<string, unknown>,
      { get: (o, k) => o[String(k)] ?? (() => {}) },
    ) as unknown as CanvasRenderingContext2D;
  const layers: { width: number; height: number }[] = [];
  vi.stubGlobal('document', {
    createElement: () => {
      const canvas = { width: 0, height: 0, getContext: context };
      layers.push(canvas);
      return canvas;
    },
  });
  const scene = createArena(grass, guns[0], 44, true, true),
    view = new View(),
    pen = context();
  const terrain = fieldTerrain(grass, 'jade');
  const blits: number[][] = [];
  pen.drawImage = ((canvas: unknown, ...args: number[]) => {
    if (canvas === layers[0]) blits.push(args);
  }) as CanvasRenderingContext2D['drawImage'];
  const seed = scene.seed;
  for (const [w, h] of displays) {
    for (const [x, y] of [
      [0, 0],
      [48, 38],
      [-48.01, -38.01],
      [845.15, -245.7],
    ]) {
      blits.length = 0;
      Object.assign(scene.player, { x, y });
      view.follow(scene.player, w, h, true, true);
      terrain.draw(pen, view, scene, true);
      expect(blits.length).toBeLessThanOrEqual(4);
      for (const dx of [-1, 1])
        for (const dy of [-1, 1]) {
          const u = (x + (dx * w) / (2 * view.scale)) * 20,
            v = (y + (dy * h) / (2 * view.scale)) * 20;
          expect(
            blits.some((b) => u >= b[4] && u <= b[4] + b[6] && v >= b[5] && v <= b[5] + b[7]),
          ).toBe(true);
        }
    }
  }
  // The grass, its details, eight painted landmarks, the road and two pools of light.
  expect(layers.length).toBe(15);
  expect(layers.filter((a) => a.width)).toHaveLength(13);
  expect(scene.seed).toBe(seed);
  terrain.dispose();
  expect(layers.every((a) => !a.width && !a.height)).toBe(true);
});

it('fills the round 15 Siege opening against the same seeds and offsets', () => {
  const snapshots = [];
  for (const factor of [0, 1]) {
    const s = createArena(grass, guns[0], 224, true, true);
    s.player.x += 600 * factor;
    s.player.y -= 700 * factor;
    s.wave = 14;
    startWave(s);
    expect(s.enemies).toHaveLength(108);
    snapshots.push(
      s.enemies.map((e) => [
        e.id,
        e.kind,
        (e.x - s.player.x).toFixed(7),
        (e.y - s.player.y).toFixed(7),
      ]),
    );
  }
  expect(snapshots[0]).toEqual(snapshots[1]);
});
