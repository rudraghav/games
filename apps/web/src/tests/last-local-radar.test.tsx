import { expect, it } from 'vitest';
import { cacheName } from '@/games/last-local/cache';
import { maps } from '@/games/last-local/maps';
import { eventClock, radar } from '@/games/last-local/radar';
import { runMenu } from '@/games/last-local/run-menu';
import { createState } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';

it('shows only this round’s sealed local supply at its actual position', () => {
  for (const map of maps) {
    const s = createState(map, guns[0], 19);
    const cache = s.supplyCache!;
    const html = runMenu(s, '');
    expect(html).toContain(`translate(${cache.x} ${cache.y})`);
    expect(html).toContain(`<title>${cacheName(map.id)}</title>`);
    expect(html).toContain('Shoot the ');
    expect(radar(map)).not.toContain('ll-supply-hint');
    cache.opened = true;
    expect(runMenu(s, '')).not.toContain('ll-supply-hint');
    cache.opened = false;
    s.wave++;
    expect(radar(map, s)).not.toContain('<title>');
  }
});

it('distinguishes warning and active footprints and times the next pulse after expiry', () => {
  const s = createState(maps[0], guns[0], 10);
  expect(runMenu(s, '')).toContain('Dhol beats in 4s');
  s.time = 2.5;
  expect(runMenu(s, '')).toContain('Dhol beats in 1.5s');
  expect(radar(s.map, s)).toContain('stroke-dasharray');
  s.time = 4;
  expect(runMenu(s, '')).toContain('Dhol beats · 4s left');
  expect(radar(s.map, s)).not.toContain('stroke-dasharray');
  expect(radar(s.map, s)).toContain('stroke="#7ae6b2"');
  s.time = 8;
  expect(eventClock(s)).toBe(' in 8s');
  s.time = 16.25;
  expect(eventClock(s)).toBe(' · 3.8s left');
});

it('tracks the next aisle on local time, and handles overlapping events', () => {
  const s = createState(maps[1], guns[0], 10);
  s.tour = { stage: 2, origin: 'wedding', elapsed: 121 };
  s.time = 10.8;
  expect(runMenu(s, '')).toContain('Aquarium leak in 1.2s');
  s.time = 12;
  expect(radar(s.map, s)).toContain('stroke="#ff654c"');
  expect(eventClock(s)).toBe(' · 3s left');
  const show = createState(
    maps.find((m) => m.id === 'seoul')!,
    guns[0],
    10,
  );
  show.time = 6;
  expect(eventClock(show)).toBe(' · changes in 1s');
  show.time = 8;
  expect(eventClock(show)).toBe(' · changes in 1s');
});
