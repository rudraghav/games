import { expect, it } from 'vitest';
import { playerCount } from './words';

it('says how many can play', () => {
  expect(playerCount(1, 1)).toBe('1 player');
  expect(playerCount(4, 4)).toBe('4 players');
  expect(playerCount(2, 6)).toBe('2–6 players');
});
