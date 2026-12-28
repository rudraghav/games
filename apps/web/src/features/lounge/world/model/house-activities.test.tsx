import { expect, it } from 'vitest';
import { roast, mixes, recordAt } from './house-activities';
import { stops } from './venues';
import { stageMix } from '../venue-audio';
import { crackleLevel } from './fireside';

it('gives both manual and timed roasting the same safe window', () => {
  expect([0, 1.5, 3, 5.99, 6, 7.99, 8, 200].map(roast)).toEqual([
    'raw',
    'raw',
    'golden',
    'golden',
    'dark',
    'dark',
    'burnt',
    'burnt',
  ]);
  expect(new Set(Object.values(mixes).flat()).size).toBe(6);
});
it('separates both record players from each other and from the bonfire', () => {
  const deck = stops.frat.find((s) => s.id === 'dj')!.approach;
  const loft = stops.frat.find((s) => s.id === 'loft')!.approach;
  const yard = stops.frat.find((s) => s.id === 'firepit')!;
  expect(recordAt('loft')).not.toBe(recordAt('dj'));
  expect(stageMix(deck, loft, 0, 7).level).toBe(0);
  expect(stageMix(deck, deck, 0, 7).level).toBeGreaterThan(0);
  expect(stageMix(deck, yard, 0, 7).level).toBe(0);
  expect(crackleLevel(1.22 * Math.hypot(yard.x - deck.x, yard.z - deck.z))).toBe(0);
});
