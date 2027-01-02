import { MathUtils, type Group } from 'three';
import { removeReviewedParts, type Cut } from './FactorySpoiler';
import type { Car } from './model';

type Point = [number, number, number];
const { lerp, smoothstep } = MathUtils;

// Four low reflector lenses share the material of the four fixed stop
// lamps. Separate them on the uncut clone, before fitting alternate lights.
const reflectors: Cut[] = [['taillight_15', 2682, 4800, 763818903, [3192, 4796]]];
export function removeDiabloReflectors(body: Group, car: Pick<Car, 'model' | 'rearBumper'>) {
  if (
    car.model !== 'lamdiablosv' ||
    car.rearBumper === 'Stock' ||
    !body.getObjectByName('body_bumper_rear')
  )
    return 0;
  return removeReviewedParts(body, reflectors);
}

// The SV's two pairs of upward-facing pipes end at y=.370, under a
// central step in the apron. Keep the four mouths open even at full lip
// extension. The outer panels wrap all the way to the rear wheel openings.
export const diabloRear = {
  floor: 0.201,
  edge: 0.997,
  back: 1.761,
  surface(u: number, v: number, bow: number, d: number, base: number, stockPipes: boolean): Point {
    const t = Math.abs(u);
    const overPipes = stockPipes
      ? (1 - smoothstep(t, 0.54, 0.675)) * smoothstep(t, 0.125, 0.24)
      : 1 - smoothstep(t, 0.585, 0.72);
    const lower = lerp(base + 0.018 * (1 - t * t), 0.394, overPipes);
    const y = lerp(lower, 0.488 - 0.004 * t * t, v);
    const recess = 0.117 * (1 - v) ** 2 + 0.041 * t ** 8 + 0.047 * t ** 24;
    return [
      2.234 - recess + bow * (1 - v ** 4) + d,
      y,
      u * (0.997 - 0.034 * (1 - v) ** 3) - 0.0024,
    ];
  },
  roll([x, y, z]: Point, u: number): Point {
    const width = 1.0395 - 0.036 * (1 - smoothstep(y, 0.2, 0.393));
    // The outer quarters are 8 mm off-centre at the arch mouths.
    const target = Math.sign(z) * width + 0.004;
    return [
      lerp(x, 1.761 + 0.013 * (1 - smoothstep(y, 0.215, 0.39)), u),
      y,
      lerp(z, target, u - 0.065 * Math.sin(2 * Math.PI * u)),
    ];
  },
  flange([x, y, z]: Point, top: number, v: number): Point {
    return [lerp(x, 1.761, 0.51 * v), y + v * (top ? -0.025 : 0.014), z * (1 - 0.073 * v)];
  },
};
