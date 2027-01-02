import { battlefield } from '@/games/last-local/battlefield';
import { spit } from '@/games/last-local/sim-ballistics';
import { afterEach, expect, it, vi } from 'vitest';
import { inviteCode, practicePair } from '@/games/last-local/duo-lobby';
import { idle } from '@/games/last-local/duo-wire';
import { fieldRecords } from '@/games/last-local/field-record';
import { frameBudget } from '@/games/arcade-kit/frame-budget';
import { motionView, surfaceRatio } from '@/games/last-local/presentation';
import { guns } from '@/games/last-local/weapons';

afterEach(() => vi.unstubAllGlobals());

it('accepts a copied link or grouped friend code, and rejects malformed or ambiguous codes', () => {
  const key = 'ABCD2345JKMN';
  for (const valid of [key, ' abcd-2345 jkmn ', '#duo=' + key, 'https://example.org/#duo=' + key])
    expect(inviteCode(valid)).toBe(key);
  for (const bad of [
    '',
    key.slice(1),
    key + '2',
    'ABCD2345IOMN',
    'ABCD0123JKMN',
    key + '&extra',
    '#duo=<script>',
  ])
    expect(inviteCode(bad)).toBe('');
});

it('starts the selected Open Field loadout offline, pauses both seats, then resumes them together', () => {
  const { s, session } = practicePair(guns[0], 'siege', 224);
  expect(s.map.id).toBe('field');
  expect(s.siege).toBe(true);
  expect(s.player.primary?.gun.id).toBe(guns[0].id);
  expect(s.team?.[0].primary?.gun.id).not.toBe(guns[0].id);
  const move = { ...idle, my: 1, ax: 1, fire: true };
  const tick = () => session.sample(s, move, 1 / 60);
  tick();
  session.pause(true);
  const paused = structuredClone(s);
  for (let i = 0; i < 8; i++) tick();
  expect(s).toEqual(paused);
  session.pause(false);
  for (let i = 0; i < 12; i++) tick();
  expect(s.time - paused.time).toBeCloseTo(0.2);
  expect(s.player.y).toBeGreaterThan(paused.player.y);
  expect(s.team).not.toEqual(paused.team);
  session.close();
  const ended = structuredClone(s);
  tick();
  expect(s).toEqual(ended);
});

it('never replaces solo bests with shared kills even on a completed practice run', () => {
  const setItem = vi.fn();
  vi.stubGlobal('localStorage', { getItem: () => '10', setItem });
  const records = fieldRecords();
  const { s } = practicePair(guns[2], 'swarm', 2);
  s.kills = 900;
  s.over = true;
  expect(records.finish(s)).toBe(false);
  expect(records.best(s)).toBe(10);
  expect(setItem).not.toHaveBeenCalled();
});

it('requires sustained frame loss to lower quality, and three stable windows to recover', () => {
  const b = frameBudget();
  const window = (slow: number) =>
    Array.from({ length: 120 }, (_, i) => b.sample(i < slow ? 32 : 16)).filter(Boolean);
  expect(window(1)).toEqual([]);
  expect(window(19)).toEqual([]);
  expect(window(20)).toEqual([-1]);
  expect(window(0)).toEqual([]);
  expect(window(2)).toEqual([]);
  expect(window(0)).toEqual([1]);
  for (let i = 0; i < 119; i++) expect(b.sample(42)).toBe(0);
  b.reset();
  expect(window(0)).toEqual([]);
});

it('preserves retina sampling on a phone and caps large surfaces and quality reductions', () => {
  expect(surfaceRatio(390, 844, 3)).toBe(2);
  expect(surfaceRatio(844, 390, 0)).toBe(1);
  const budget = surfaceRatio(3840, 2160, 2);
  expect(budget * budget * 3840 * 2160).toBeLessThanOrEqual(3600000.01);
  expect(surfaceRatio(844, 390, 2, 1)).toBeLessThan(surfaceRatio(844, 390, 2));
  expect(surfaceRatio(844, 390, 1, 3)).toBeCloseTo(0.85);
});
it('projects only the fractional frame on pooled actors without advancing simulation or crossing walls', () => {
  const { s } = practicePair(guns[1], 'swarm', 224);
  const view = motionView();
  Object.assign(s.player, { x: 10, y: 10, vx: 6, vy: 0 });
  Object.assign(s.team![0], { x: 17, y: 16, vx: 0, vy: -3 });
  Object.assign(s.enemies[0], { x: 12, y: 15, vx: 3, vy: 0 });
  const original = structuredClone(s);
  const projected = view(s, 1 / 120, false);
  expect(projected.player.x).toBeCloseTo(10.05);
  expect(projected.team?.[0].y).toBeCloseTo(15.975);
  expect(projected.enemies[0].x).toBeCloseTo(12.025);
  expect(projected.time).toBeCloseTo(s.time + 1 / 120);
  expect(view(s, 1, false).player.x).toBeCloseTo(10.1);
  expect(s).toEqual(original);
  s.nav.walls = [{ x: 10.95, y: 10, w: 1, h: 2 }];
  expect(view(s, 1 / 60, false).player.x).toBeCloseTo(10.03);
  expect(s.player.x).toBe(10);
  expect(view(s, 1 / 60, true)).toBe(s);
  expect(view(s, 0, false)).toBe(s);
  s.intermission = 1.5;
  expect(view(s, 1 / 60, false)).toBe(s);
  s.intermission = 0;
  s.over = true;
  expect(view(s, 1 / 60, false)).toBe(s);
});

it('projects tracers only as far as cover, map edges or remaining range', () => {
  const { s } = practicePair(guns[0], 'classic', 36);
  const view = motionView();
  spit(s, s.enemies[0], [0], 36);
  const b = s.shots[0];
  Object.assign(b, { x: 10, y: 10, delay: 0, range: 10 });
  expect(view(s, 1 / 120, false).shots[0].x).toBeCloseTo(10.3);
  s.nav.walls = [{ x: 10.62, y: 10, w: 1, h: 1 }];
  expect(view(s, 1 / 120, false).shots[0].x).toBeCloseTo(10.12);
  b.range = 0.05;
  expect(view(s, 1 / 120, false).shots[0].x).toBeCloseTo(10.05);
  b.delay = 0.1;
  expect(view(s, 1 / 120, false).shots[0].x).toBe(10);
  expect(b.x).toBe(10);
  Object.assign(b, { x: 39.99, delay: 0 });
  expect(view(s, 1 / 120, false).shots[0].x).toBe(40);
});

it('keeps cosmetic marks bounded and distinct from gameplay', () => {
  const { s } = practicePair(guns[0], 'siege', 224);
  const initial = structuredClone(s);
  const field = battlefield();
  for (let i = 0; i < 260; i++) field.add({ type: 'hit', x: 1 + (i % 38), y: 6 }, s);
  expect(field.count()).toBe(96);
  field.clear();
  expect(field.count()).toBe(0);
  expect(s).toEqual(initial);
});
