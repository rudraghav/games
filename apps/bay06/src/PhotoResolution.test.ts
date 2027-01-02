import { expect, it } from 'vitest';
import { photoRatio } from './PhotoResolution';

it('budgets the capture separately from the interactive canvas', () => {
  expect(photoRatio(1280, 720, 1.65, false, 4096)).toBe(2);
  expect(photoRatio(1000, 1000, 1, false, 4096)).toBe(2);
  expect(photoRatio(390, 844, 1.65, true, 4096) * 844).toBeCloseTo(1920);
  expect(photoRatio(720, 1280, 1, false, 1536)).toBe(1.2);
  expect(photoRatio(3840, 2160, 1, false, 4096)).toBe(1);
  expect(photoRatio(0, 0, 1.5, false, 4096)).toBe(1.5);
});
