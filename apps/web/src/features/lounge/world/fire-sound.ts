import { setFireLevel } from '@/shared/sound';
import type { LoungeWorld } from './lounge-world';
import { crackleAt } from './model/fireside';

/**
 * The salon fire's crackle, as loud as you are close to the hearth (`model/fireside.ts`) and
 * silent in a hidden tab. Returns what stops it.
 */
export function followFire(world: LoungeWorld) {
  let sent = -1;
  const listen = () => {
    const level = crackleAt(world.zone, world.position, document.hidden);
    // Small steps are not worth sending, but the last one down to silence always is.
    if (Math.abs(level - sent) < 0.02 && !(level === 0 && sent > 0)) return;
    sent = level;
    setFireLevel(level);
  };
  listen();
  const unsubscribe = world.onSpatialChange(listen);
  document.addEventListener('visibilitychange', listen);
  return () => {
    unsubscribe();
    document.removeEventListener('visibilitychange', listen);
    setFireLevel(0);
  };
}
