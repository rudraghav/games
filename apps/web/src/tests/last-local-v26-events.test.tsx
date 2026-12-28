import { expect, it } from 'vitest';
import { Mesh, Scene } from 'three';
import { maps, grass } from '@/games/last-local/maps';
import { Kit } from '@/games/last-local/scenery-kit';
import { buildEventStages, eventFootprints, stageDesign } from '@/games/last-local/event-stages';
import { lightEvent } from '@/games/last-local/event-light';

it('raises the wedding floor and lamps, shares repeated footprints, and leaves grass clear', () => {
  const scene = new Scene(),
    k = new Kit(),
    wedding = maps.find((a) => a.id === 'wedding')!;
  const h = wedding.hazards[0];
  expect(stageDesign(wedding.id, h)).toBe('dance');
  expect(eventFootprints({ ...wedding, hazards: [h, { ...h }] })).toEqual([h]);
  expect(eventFootprints(grass)).toHaveLength(0);
  buildEventStages(k, wedding);
  k.flush(scene);
  expect(scene.children).toHaveLength(2);
  for (const mesh of scene.children as Mesh[]) {
    mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.max.y).toBeGreaterThan(0.1);
  }
});
it('keeps every pulse finite, bounded and stable in reduced motion', () => {
  const designs = new Set();
  for (const a of maps)
    for (const h of a.hazards) {
      designs.add(stageDesign(a.id, h));
      function capture(time: number, still: boolean, active = true) {
        const lamps: unknown[][] = [];
        lightEvent(a.id, h, active, time, still, (...args) => lamps.push(args));
        return lamps;
      }
      const still = capture(0, true);
      expect(still).toEqual(capture(2, true));
      expect(still.length).toBeLessThanOrEqual(26);
      expect(still.length).toBeGreaterThan(1);
      expect(still).not.toEqual(capture(0, true, false));
      for (const lamp of still) expect(lamp.slice(0, 6).every(Number.isFinite)).toBe(true);
    }
  expect(designs.size).toBeGreaterThanOrEqual(6);
  const wedding = maps.find((a) => a.id === 'wedding')!;
  const calls = (time: number) => {
    const lights: number[] = [];
    lightEvent(
      'wedding',
      wedding.hazards[0],
      true,
      time,
      false,
      (x, z, y, w, h, angle, color, alpha) => lights.push(alpha),
    );
    return lights;
  };
  expect(calls(0)).not.toEqual(calls(0.4));
});
