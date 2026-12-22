import type { Gun } from './types';

// Use the simulation timestamp even when several fixed steps are drawn together.
// The impulse never changes the aim vector or the location of a projectile.
const impulse: Record<string, [number, number]> = {
  Pistol: [0.72, 0.112],
  Revolver: [1.19, 0.185],
  Shotgun: [1.42, 0.225],
  Scatter: [1.29, 0.185],
  Rifle: [0.89, 0.125],
  Marksman: [1.15, 0.175],
  SMG: [0.6, 0.085],
  LMG: [1, 0.105],
  Launcher: [1.5, 0.235],
  Rail: [1.23, 0.17],
  Arc: [0.5, 0.12],
  Flame: [0.32, 0.09],
  Ray: [0.67, 0.127],
  Laser: [0.29, 0.085],
  Frost: [0.61, 0.11],
  Oddity: [0.96, 0.148],
};
export function recoil(gun: Gun, age: number, still: boolean) {
  if (still || age < 0 || age > 0.24) return 0;
  const [force, period] = impulse[gun.family] ?? impulse.Rifle;
  const t = Math.min(1, age / period);
  return force * (1 - t) ** 2 * (1 + t);
}
