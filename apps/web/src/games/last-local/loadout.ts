import type { Player, Slot } from './types';

/** The pistol covers an empty primary slot, for example while a gun is at the forge. */
export const inHand = (p: Pick<Player, 'sidearm' | 'primary' | 'backup'>): Slot =>
  p.sidearm || !p.primary ? p.backup : p.primary;
