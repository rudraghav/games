import { Color } from 'three';
import type { Car } from './model';

export function headlampTint(c: Car) {
  const tint = new Color(c.light);
  if (c.lensTint === 'Amber') tint.lerp(new Color('#ffab29'), 0.954);
  if (c.lensTint === 'Ice blue') tint.lerp(new Color('#4ebaff'), 0.873);
  if (c.lensTint === 'Smoke') tint.multiplyScalar(0.24);
  const dyes: Partial<Record<Car['lensTint'], string>> = {
    Lemon: '#ffdf27',
    Copper: '#fc692f',
    Emerald: '#19ffc0',
    Amethyst: '#bc69ff',
    Ruby: '#ff2045',
  };
  const dye = dyes[c.lensTint];
  if (dye) tint.lerp(new Color(dye), 0.953);
  return tint;
}
