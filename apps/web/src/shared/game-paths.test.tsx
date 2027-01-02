import { describe, expect, it } from 'vitest';
import { savedMatchPath } from './game-paths';

describe('where a finished match opens', () => {
  const open = (gameId: string) => savedMatchPath({ id: 'match-1', roomId: 'room-1', gameId });

  it('gives a reading and a game against the house their own saved page', () => {
    expect(open('tarot')).toBe('/games/tarot/readings/match-1');
    expect(open('roulette')).toBe('/games/roulette/results/match-1');
    expect(open('slots')).toBe('/games/slots/results/match-1');
  });

  it('opens the room for every other game, blackjack included', () => {
    expect(open('blackjack')).toBe('/games/blackjack/rooms/room-1');
    expect(open('uno')).toBe('/games/uno/rooms/room-1');
  });
});
