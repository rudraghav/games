import { expect, it } from 'vitest';
import { maps, arcadeMaps, yard } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { createArena, createState, step } from '@/games/last-local/simulation';
import { spawn } from '@/games/last-local/sim-horde';
import { unleash } from '@/games/last-local/special';
import { inside, clear, distance } from '@/games/last-local/sim-geometry';
import { itinerary, resolveChoice } from '@/games/last-local/tour';
import { bossFor } from '@/games/last-local/bosses';
import { View } from '@/games/last-local/world';
import { updateDoors } from '@/games/last-local/yard';
import { startBoard } from '@/games/last-local/board';
import { radar } from '@/games/last-local/radar';

const idle = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  swap: false,
  reload: false,
  interact: false,
};
const dt = 1 / 60;

it('adds one overhead-only layout and three contracts without changing shared maps', () => {
  expect(arcadeMaps[0]).toBe(yard);
  expect(arcadeMaps.slice(2)).toEqual(maps);
  expect(maps).not.toContain(yard);
  expect(new Set(arcadeMaps.map((a) => JSON.stringify(a.blocks))).size).toBe(30);
  const s = createState(yard, guns[0], 42, true);
  expect(startBoard(s).start.goals).toHaveLength(3);
  expect(radar(yard, s)).toContain('Signal Yard floor plan');
  expect(s.supplyCache).toBeDefined();
  expect(s.nav.walls.some((w) => inside(s.supplyCache!, w, 0.45))).toBe(false);
});
it.each([
  [844, 390],
  [568, 320],
  [320, 568],
  [390, 844],
  [1440, 900],
])('aligns movement, bullets and overhead aim at %i x %i', (w, h) => {
  const v = new View();
  v.follow(yard.spawn, w, h, true);
  const p = v.project(yard.spawn);
  expect(v.project(yard.spawn, 1.04)).toEqual(p);
  const q = v.project({ x: 21, y: 16 });
  expect(q.x - p.x).toBeCloseTo(q.y - p.y);
  expect(q.x - p.x).toBeCloseTo(v.scale);
  v.follow(yard.spawn, w, h);
  expect(v.project(yard.spawn, 1.04).y).toBeLessThan(v.project(yard.spawn).y);
});
it.each([
  [false, false, 4, 9],
  [true, false, 42, 72],
  [true, true, 76, 144],
] as const)(
  'queues exterior ranks and leaves a way out (swarm %s, siege %s)',
  (swarm, siege, count, total) => {
    const s = createState(yard, guns[20], 224, swarm, siege);
    expect(s.enemies).toHaveLength(count);
    expect(s.remaining).toBe(total);
    expect(
      s.enemies.every(
        (e) => (e.x < 11 || e.x > 29 || e.y >= 25) && !s.nav.walls.some((w) => inside(e, w, 0.42)),
      ),
    ).toBe(true);
    expect(
      s.enemies.every((e, i) => s.enemies.slice(i + 1).every((a) => distance(e, a) >= 0.85)),
    ).toBe(true);
    // Exit around the west end of the fan housing, then turn through the south door.
    const route = [
      s.player,
      { x: 17.25, y: 19 },
      { x: 17.25, y: 25.5 },
      { x: 20, y: 25.5 },
      { x: 20, y: 29 },
    ];
    for (let i = 1; i < route.length; i++)
      expect(clear(route[i - 1], route[i], s.nav.walls, 0.42)).toBe(true);
  },
);
function lane() {
  const s = createArena(yard, guns[65], 42, true, false);
  s.remaining = s.wave = 1;
  Object.assign(s.player, { x: 12.4, y: 15 });
  spawn(s, 'walker', { x: 10, y: 15 });
  return s;
}
it('stops movement through intact boards while still allowing a shot through them', () => {
  const s = lane();
  for (let i = 0; i < 36; i++) step(s, { ...idle, mx: -1 }, dt);
  expect(s.player.x).toBeCloseTo(11.92);
  expect(s.enemies[0].x).toBeCloseTo(10.08);
  expect(s.doors![0].hp).toBeLessThan(100);
  for (let i = 0; i < 10; i++) step(s, { ...idle, ax: -1, fire: true }, dt);
  expect(s.kills).toBe(1);
  expect(s.doors![0].hp).toBeGreaterThan(0);
});
it('breaches once then requires a clear opening and 1.2 seconds beside it', () => {
  const s = lane(),
    d = s.doors![0];
  d.hp = 1;
  for (let i = 0; i < 20; i++) step(s, idle, dt);
  expect(d.hp).toBe(0);
  expect(s.enemies[0].x).toBeGreaterThan(10.1);
  for (let i = 0; i < 90; i++) updateDoors(s, dt);
  expect(d.repair).toBe(0);
  s.enemies = [];
  s.player.x = 11;
  for (let i = 0; i < 90; i++) updateDoors(s, dt);
  expect(d.hp).toBe(0);
  s.player.x = 12.4;
  for (let i = 0; i < 71; i++) updateDoors(s, dt);
  expect(d.hp).toBe(0);
  expect(d.repair).toBeCloseTo(71 / 72);
  updateDoors(s, dt);
  expect(d.hp).toBe(100);
  expect(d.repair).toBe(0);
});
it('the coil only reinforces standing boards and never walls in an occupant', () => {
  const s = lane();
  s.kills = 22;
  s.doors![0].hp = 20;
  s.doors![1].hp = 0;
  expect(unleash(s)).toBe(true);
  expect(s.doors!.map((d) => d.hp)).toEqual([100, 0]);
  expect(s.enemies[0].frozen).toBeGreaterThan(0);
});
it('leaves barricades behind and restores the regular perspective on tour', () => {
  const route = itinerary(yard.id);
  expect(route[0]).toBe(yard);
  expect(new Set(route.map((m) => bossFor(m).id)).size).toBe(3);
  const s = createArena(yard, guns[0], 2, true, false);
  s.wave = 5;
  s.intermission = 4;
  s.tour = { origin: yard.id, stage: 1, elapsed: 0 };
  expect(resolveChoice(s, 'continue')).toBe(true);
  expect(s.map).toBe(route[1]);
  expect(s.doors).toBeUndefined();
});
