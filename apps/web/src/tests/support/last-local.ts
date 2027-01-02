import { idle } from '@/games/last-local/duo-wire';
import type { Input } from '@/games/last-local/types';

export { idle };
/** Standing still and facing right. Which way a player faces changes what the simulation does. */
export const facingRight: Input = { ...idle, ax: 1 };
/** One frame, in seconds. */
export const dt = 1 / 60;
