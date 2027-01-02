import { expect, it } from 'vitest';
import { frameBudget } from '@/games/arcade-kit/frame-budget';

it('keeps the same recovery time across refresh rates', () => {
  for (const hz of [60, 90, 120, 144, 240]) {
    const budget = frameBudget();
    let ms = 0;
    while (budget.sample(1000 / hz) !== 1 && ms < 7000) ms += 1000 / hz;
    expect(ms).toBeGreaterThan(5700);
    expect(ms).toBeLessThan(6100);
  }
});

it('responds to sustained overload with occasional normal frames, ignoring tab suspension', () => {
  const budget = frameBudget();
  const run = (n: number, ms: number) =>
    Array.from({ length: n }, () => budget.sample(ms)).filter(Boolean);
  expect(run(12, 50)).toEqual([]);
  expect(run(1, 16)).toEqual([]);
  expect(run(6, 55)).toEqual([-1]);
  expect(run(15, 55)).toEqual([]);
  expect(run(1, 5000)).toEqual([]);
  expect(run(8, 55)).toEqual([]);
  expect(run(120, 16)).toEqual([]);
  budget.reset();
  expect(run(16, 175)).toEqual([-1]);
});
