import type { Group } from 'three';
import { carById, type Car } from './model';
import { wingFoot } from './Wing';
import { uprightSupport } from './WingFit';
import { closestSupport, type WingChoice } from './WingSearch';

// Check the same prepared shell used by the wing renderer, including any
// cuts in the live kit. Several spans can hit the same width limit.
export function inspectWing(body: Group, car: Car, signal: AbortSignal) {
  const info = carById(car.model);
  const cache = new Map<number, WingChoice['support'] | undefined>();
  return closestSupport(
    car,
    (mount, cm) => {
      const feet = wingFoot(
        { ...car, wingOptions: { ...car.wingOptions, mount } },
        info.width,
        cm / 100,
      );
      if (!cache.has(feet)) {
        const fit = uprightSupport(body, info, feet);
        // A measured centreline alone is still an estimated plate.
        const estimated = fit?.direct && 'footprint' in fit.direct && !fit.direct.footprint;
        cache.set(feet, fit?.rail ? 'rail' : fit && !estimated ? 'deck' : undefined);
      }
      return cache.get(feet);
    },
    signal,
  );
}
