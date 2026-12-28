import { expect, it } from 'vitest';
import { FrameGovernor, venueRatio } from './frame-governor';

function trace(dpr = 2, adaptive = true) {
  const governor = new FrameGovernor(dpr, adaptive);
  let now = 0;
  governor.frame(now, 16);
  function run(n: number, ms: number) {
    const changes = [];
    for (let i = 0; i < n; i++) {
      now += ms;
      const action = governor.frame(now, ms);
      if (action !== null) changes.push(action);
    }
    return changes;
  }
  return { governor, run };
}

it('trims actual backing pixels at both venue caps instead of reallocating the same canvas', () => {
  for (const budget of [2_400_000, 3_600_000]) {
    for (const [width, height] of [
      [390, 844],
      [1440, 900],
      [3840, 2160],
      [8192, 320],
    ]) {
      const [high, middle, low] = [2, 1.5, 1].map((ratio) => {
        const scale = venueRatio(width, height, ratio, 2, budget);
        expect(scale * Math.max(width, height)).toBeLessThanOrEqual(4096);
        return Math.floor(scale * width) * Math.floor(scale * height);
      });
      expect(high).toBeLessThanOrEqual(budget);
      expect(middle).toBeLessThan(high * 0.81);
      expect(low).toBeLessThan(middle * 0.81);
    }
  }
  expect(venueRatio(390, 844, 2, 2)).toBe(2);
  expect(venueRatio(390, 844, 1.5, 2)).toBe(1.5);
});

it('waits 12 quiet seconds to probe and backs off if the higher detail immediately stalls', () => {
  const { run } = trace();
  expect(run(50, 40)).toEqual([1.5]);
  expect(run(749, 16)).toEqual([]);
  expect(run(1, 16)).toEqual([2]);
  expect(run(50, 40)).toEqual([1.5]);
  expect(run(1499, 16)).toEqual([]);
  expect(run(1, 16)).toEqual([2]);
});

it('lets a room regain sharpness without exceeding the original device limit', () => {
  const { run } = trace(1.25);
  expect(run(50, 40)).toEqual([1]);
  expect(run(1000, 20)).toEqual([]);
  expect(run(1500, 16)).toEqual([1.25]);
  expect(trace(2, false).run(200, 40)).toEqual([]);
});

it('discards stale overload after a hidden tab or a visit to the arcade', () => {
  const { governor, run } = trace();
  expect(run(49, 40)).toEqual([]);
  governor.interrupt();
  expect(run(126, 16)).toEqual([]);
  expect(run(49, 40)).toEqual([]);
  expect(run(1, 12000)).toEqual([]);
  expect(run(160, 16)).toEqual([]);
  expect(governor.ratio).toBe(2);
});

it('keeps the map visible through periodic stutter and falls back on sustained low throughput', () => {
  const { run } = trace(1);
  for (let i = 0; i < 6; i++) {
    expect(run(10, 60)).toEqual([]);
    expect(run(100, 14)).toEqual([]);
  }
  expect(run(150, 80)).toEqual(['slow']);
});
