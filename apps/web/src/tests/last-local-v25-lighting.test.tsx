import { it, expect } from 'vitest';
import { Color } from 'three';
import { districtLight, spillStrength, tintLamp } from '@/games/last-local/district-light';
import { overlapsHud, pointerLane } from '@/games/last-local/label-space';
import { arcadeMaps, maps } from '@/games/last-local/maps';
import { createState } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { grade } from '@/games/last-local/direction';

it('keeps map colours and light direction stable when swapping grades', () => {
  const rigs = arcadeMaps.map((m) => districtLight(m, grade(m.id, 'auto')));
  expect(new Set(rigs.map((l) => l.rim.getHex())).size).toBeGreaterThan(18);
  for (const light of rigs) {
    expect(light.direction.length()).toBeCloseTo(1);
    expect(light.direction.y).toBeGreaterThan(0.68);
    expect(light.direction.x).toBeLessThan(0);
    expect(light.fill + light.daylight).toBeLessThan(4);
  }
});
it('fades hazard light with distance and time and respects reduced motion', () => {
  const s = createState(maps[0], guns[0], 23);
  const h = { ...s.map.hazards[0], offset: 4, period: 10, duration: 3 };
  s.map = { ...s.map, hazards: [h] };
  s.player.x = h.x;
  s.player.y = h.y;
  s.time = 2;
  expect(spillStrength(h, s)).toBe(0);
  s.time = 3;
  expect(spillStrength(h, s)).toBe(0.16);
  s.time = 5;
  expect(spillStrength(h, s)).toBe(0.54);
  const lamp = new Color(),
    temp = new Color();
  tintLamp(lamp, s, false, temp);
  expect(lamp.getHex()).not.toBe(0xffebcf);
  tintLamp(lamp, s, true, temp);
  expect(lamp.getHex()).toBe(0xffebcf);
  s.player.x += h.w / 2 + 1.5;
  expect(spillStrength(h, s)).toBeCloseTo(0.30375);
  s.player.x += 1.5;
  expect(spillStrength(h, s)).toBe(0);
});
it.each([
  [390, 844],
  [844, 390],
  [568, 320],
  [1440, 900],
])('routes labels clear of wrapped messages at %i by %i', (w, h) => {
  const x = w / 2;
  const hud = [
    { left: 0, right: w, top: 0, bottom: 70 },
    { left: x - 100, right: x + 100, top: 76, bottom: 115 },
    { left: x - 85, right: x + 85, top: h - 78, bottom: h },
  ];
  expect(overlapsHud(hud, x, 85, 26)).toBe(true);
  expect(overlapsHud(hud, x + 135, 93, 26)).toBe(false);
  expect(pointerLane(hud, x, 48, h)).toBe(131);
  expect(pointerLane(hud, x, h - 34, h)).toBe(h - 94);
  expect(pointerLane([{ left: 0, right: w, top: 0, bottom: h }], x, 48, h)).toBeUndefined();
});
