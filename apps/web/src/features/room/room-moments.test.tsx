import { describe, expect, it } from 'vitest';
import type { Room } from '@games/api-client';
import { roomMoment } from './room-moments';

describe('what a finished match sounds like', () => {
  /** A finished two-player match: `players` played it, `winners` won it. */
  const finished = (winners: string[], players = ['me', 'friend']) =>
    ({
      id: 'r1',
      matchId: 'm1',
      status: 'finished',
      members: players.map((id) => ({ id, seated: true, ready: false })),
      game: { players: players.map((id) => ({ id })), winners },
    }) as unknown as Room;

  it('names a win or a loss only when the match named a winner', () => {
    expect(roomMoment(finished(['me']), 'me').won).toBe(true);
    expect(roomMoment(finished(['friend']), 'me').won).toBe(false);
    // A draw, or a game that names nobody, makes no result sound rather than a loss.
    expect(roomMoment(finished([]), 'me').won).toBeNull();
    // Someone who only watched hears no result.
    expect(roomMoment(finished(['friend'], ['friend', 'other']), 'me').won).toBeNull();
  });
});
