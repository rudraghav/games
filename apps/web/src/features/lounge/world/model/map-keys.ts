import type { Direction } from '../lounge-world';

const directions = new Map<string, Direction>([
  ['arrowup', 'up'],
  ['w', 'up'],
  ['arrowdown', 'down'],
  ['s', 'down'],
  ['arrowleft', 'left'],
  ['a', 'left'],
  ['arrowright', 'right'],
  ['d', 'right'],
]);

/**
 * The way an arrow or W, A, S, D walks, with or without Shift. A browser that fills in a field
 * for you can send a key event with no key.
 */
export const walkDirection = (key: string | undefined) => directions.get(key?.toLowerCase() ?? '');
