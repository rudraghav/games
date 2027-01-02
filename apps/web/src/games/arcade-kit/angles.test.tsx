import { expect, it } from 'vitest';
import { compassArrow, nearestToSight, wrapAngle } from './angles';

it('brings any angle into the half turn either side of zero', () => {
  expect(wrapAngle(0)).toBe(0);
  expect(wrapAngle(1)).toBeCloseTo(1);
  expect(wrapAngle(Math.PI + 0.1)).toBeCloseTo(0.1 - Math.PI);
  expect(wrapAngle(-Math.PI - 0.1)).toBeCloseTo(Math.PI - 0.1);
  expect(wrapAngle(20 * Math.PI - 0.5)).toBeCloseTo(-0.5);
});

it('points an arrow ahead at zero and turns it to the right as the angle grows', () => {
  const eighth = Math.PI / 4;
  const all = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  expect(all.map((_, i) => compassArrow(i * eighth))).toEqual(all);
  expect(compassArrow(-eighth)).toBe('↖');
  expect(compassArrow(2 * Math.PI + 0.1)).toBe('↑');
  expect(compassArrow(eighth * 0.49)).toBe('↑');
  expect(compassArrow(eighth * 0.51)).toBe('↗');
});

it('picks the target nearest the crosshair, and only inside the cone', () => {
  const near = { across: -0.03, up: 0.04 };
  const far = { across: 0.08, up: 0 };
  expect(nearestToSight([far, near], 0.1)).toBe(near);
  expect(nearestToSight([far], 0.08)).toBeUndefined();
  expect(nearestToSight([], 0.1)).toBeUndefined();
});
