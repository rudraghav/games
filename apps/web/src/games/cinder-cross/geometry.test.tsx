import { describe, expect, it } from 'vitest';
import { chase, clearPath, distance, move } from './geometry';
import type { Body } from './model';

function body(x: number, z: number, y = 0): Body {
  return { id: 0, x, y, z, yaw: 0, walk: 0, hp: 100, hit: 0 };
}

describe('Cinder Cross cover and elevation', () => {
  it('blocks ground travel through solids while leaving both bar entrances and the exit clear', () => {
    const bus = body(-1, -2);
    move(bus, 7, 0, true);
    expect(bus.x).toBeLessThan(0);

    const bar = body(-7, -3);
    move(bar, 6, 0, true);
    expect(bar.x).toBeLessThan(-5);
    move(bar, 0, 4, true);
    move(bar, 2, 0, true);
    expect(bar.x).toBeGreaterThan(-5);
    move(bar, 0, -7.5, true);
    move(bar, -6, 0, true);
    expect(bar.x).toBeLessThan(-9);
    move(bar, 0, -6, true);
    expect(bar.z).toBeLessThan(-10);
  });

  it('does not allow shots through the bus or roof, but sees above the counter', () => {
    expect(clearPath(-1, -2, 5, -2, 1.58, 1.48, true)).toBe(false);
    expect(clearPath(-1, -2, 5, -2, 4, 4, true)).toBe(true);
    expect(clearPath(-10, -2, -12, -2, 1.58, 5.18, true)).toBe(false);
    expect(clearPath(-10, -2, -14, -2, 1.58, 1.48, true)).toBe(true);
    expect(clearPath(-10, -2, -14, -2, 0.95, 0.95, true)).toBe(false);
  });

  it('requires the gate, then allows the rooftop escape and a clean street landing', () => {
    const p = body(-17, 6.5);
    move(p, 12, 0, false);
    expect(p.x).toBeLessThan(-15);
    expect(p.y).toBe(0);
    expect(clearPath(-16, 6.5, -14, 6.5, 1.5, 1.5, false)).toBe(false);
    expect(clearPath(-16, 6.5, -14, 6.5, 1.5, 1.5, true)).toBe(true);
    move(p, -6 - p.x, 0, true);
    expect(p.y).toBeCloseTo(3.6);
    move(p, 0, -10, true);
    expect(p.y).toBeCloseTo(3.6);
    move(p, 4, 0, true);
    expect(p.x).toBeCloseTo(-2);
    expect(p.y).toBe(0);
    move(p, -4, 0, true);
    expect(p.x).toBeGreaterThan(-5);
    expect(p.y).toBe(0);
  });

  it('allows a stair drop without climbing from the long edge or landing inside the steps', () => {
    const p = body(-11, 6.5, 1.8);
    move(p, 0, 4, true);
    expect(p.z).toBeCloseTo(10.5);
    expect(p.y).toBe(0);
    for (const open of [false, true]) {
      move(p, 0, -5, open);
      expect(p.z).toBeGreaterThan(8);
      expect(p.y).toBe(0);
    }
  });

  it('routes walkers and runners to attack range across streets, stairs, roof and bar', () => {
    const starts = [
      body(-17, -15),
      body(17, 14),
      body(17, -12),
      body(-17, 12),
      body(-8, 1),
      body(-11, 6.5, 1.8),
      body(-10, -4, 3.6),
      body(-6, 6.5, 3.6),
    ];
    const targets = [
      body(-14.3, -4),
      body(-10, -9),
      body(-11, 3),
      body(-0.4, -2),
      body(16.35, 7.5),
      body(2, 12),
      body(-12, 6.5, 1.35),
      body(-6, 6.5, 3.6),
      body(-13, -2, 3.6),
      body(-10, -9, 3.6),
    ];
    for (const start of starts)
      for (const b of targets)
        for (const speed of [1.2, 4, 4.6]) {
          const a = { ...start };
          let direction = chase(true, a, b);
          let reached = false;
          for (let tick = 0; tick < (70 * 60) / speed; tick++) {
            if (
              distance(a, b) < 1.32 &&
              Math.abs(a.y - b.y) < 1 &&
              clearPath(a.x, a.z, b.x, b.z, a.y + 0.95, b.y + 0.95, true)
            ) {
              reached = true;
              break;
            }
            // Match the engine's cached pursuit heading at 60 Hz.
            if (tick % 7 === 0) direction = chase(true, a, b);
            move(a, (direction.x * speed) / 60, (direction.z * speed) / 60, true);
          }
          expect(reached, JSON.stringify({ start, b, speed, a })).toBe(true);
        }
  });
});
