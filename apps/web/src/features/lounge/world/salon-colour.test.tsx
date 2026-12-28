import { expect, it } from 'vitest';
import { Color, ColorManagement, PlaneGeometry } from 'three';
import { Enamel } from './landmarks';

it('bakes painted channels directly into venue models before shading', () => {
  const enamel = new Enamel();
  // A downward-facing plane receives the base shade and no glint.
  const plane = new PlaneGeometry().rotateX(Math.PI / 2);
  enamel.add(plane, '#805a31', [0, 0, 0]);
  const baked = enamel.bake();
  const colours = baked.getAttribute('color');
  expect(colours.getX(0)).toBeCloseTo((128 / 255) * 0.54, 6);
  expect(colours.getY(0)).toBeCloseTo((90 / 255) * 0.54, 6);
  expect(colours.getZ(0)).toBeCloseTo((49 / 255) * (0.54 * 0.86 + 0.14), 6);
  baked.dispose();
  plane.dispose();
});

it('leaves other scenes’ sRGB colours unchanged when the lounge loads', async () => {
  const before = new Color('#805a31').toArray();
  await import('./SalonScene');
  expect(ColorManagement.enabled).toBe(true);
  expect(new Color('#805a31').toArray()).toEqual(before);
});
