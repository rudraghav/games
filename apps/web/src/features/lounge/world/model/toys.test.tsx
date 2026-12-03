import { describe, expect, it } from 'vitest';
import {
  TOYS,
  TOY_MS,
  cardLabel,
  cardSpoken,
  duelLine,
  duelResult,
  duelWith,
  toyOf,
  toyText,
} from './toys';

const draw = (rank: string, suit: 'S' | 'H' | 'D' | 'C' = 'S') => ({
  kind: 'draw' as const,
  rank,
  suit,
});

describe('drop-in toys', () => {
  it('reads only the server’s exact result shapes', () => {
    expect(toyOf('/roll 4')).toEqual({ kind: 'roll', value: 4 });
    expect(toyOf('/flip tails')).toEqual({ kind: 'flip', side: 'tails' });
    expect(toyOf('/draw 10H')).toEqual({ kind: 'draw', rank: '10', suit: 'H' });
    expect(toyOf('/draw QS')).toEqual({ kind: 'draw', rank: 'Q', suit: 'S' });
    // The bare commands, impossible results and look-alikes are not toys.
    for (const body of [
      '/roll',
      '/roll 7',
      '/roll 0',
      '/flip edge',
      '/draw 1S',
      '/draw QX',
      '/roll 4 ',
      'roll 4',
      '/rollercoaster',
    ])
      expect(toyOf(body)).toBeNull();
  });

  it('says the result over the person, and a card both ways', () => {
    expect(toyText({ kind: 'roll', value: 6 })).toBe('rolls a die: 6');
    expect(toyText({ kind: 'flip', side: 'heads' })).toBe('flips a coin: heads');
    expect(toyText(draw('Q', 'H'))).toBe('draws a card: Q♥');
    expect(cardLabel(draw('10', 'D'))).toBe('10♦');
    expect(cardSpoken(draw('A', 'C'))).toBe('A of clubs');
    expect(TOYS.map((toy) => toy.command)).toEqual(['/roll', '/flip', '/draw']);
  });

  it('offers a duel against the latest card near you until it is answered or gone', () => {
    const now = 50_000;
    const heard = new Map([
      ['ben', { at: now - 3000, toy: draw('7') }],
      ['cy', { at: now - 1000, toy: { kind: 'roll' as const, value: 3 } }],
    ]);
    expect(duelWith(heard, 'me', now)).toEqual({ id: 'ben', until: now - 3000 + TOY_MS });
    expect(duelWith(heard, 'me', now - 3000 + TOY_MS)).toBeNull();
    // Your own draw after theirs answers it; an older one does not.
    expect(
      duelWith(new Map([...heard, ['me', { at: now - 500, toy: draw('2') }]]), 'me', now),
    ).toBeNull();
    expect(
      duelWith(new Map([...heard, ['me', { at: now - 4000, toy: draw('2') }]]), 'me', now),
    ).not.toBeNull();
  });

  it('ranks aces high, calls ties, and pairs with the nearest card in time', () => {
    const at = 10_000;
    const result = (mine: string, theirs: string) =>
      duelResult(
        new Map([
          ['me', { at, toy: draw(mine) }],
          ['ben', { at: at - 2000, toy: draw(theirs, 'H') }],
        ]),
        'me',
      );
    expect(result('A', 'K')?.outcome).toBe('win');
    expect(result('2', '10')?.outcome).toBe('lose');
    expect(result('7', '7')?.outcome).toBe('tie');
    const nearest = duelResult(
      new Map([
        ['me', { at, toy: draw('5') }],
        ['ben', { at: at - 6000, toy: draw('K') }],
        ['cy', { at: at + 1000, toy: draw('3') }],
      ]),
      'me',
    );
    expect(nearest).toMatchObject({ id: 'cy', outcome: 'win' });
    // Too far apart, or no card of yours, is no duel.
    expect(
      duelResult(
        new Map([
          ['me', { at, toy: draw('5') }],
          ['ben', { at: at - TOY_MS, toy: draw('K') }],
        ]),
        'me',
      ),
    ).toBeNull();
    expect(duelResult(new Map([['ben', { at, toy: draw('K') }]]), 'me')).toBeNull();
  });

  it('ends with one plain line for each side', () => {
    expect(duelLine('Ben', { mine: draw('A', 'S'), theirs: draw('7', 'H'), outcome: 'win' })).toBe(
      'Your A♠ beats Ben’s 7♥',
    );
    expect(duelLine('Ben', { mine: draw('2', 'S'), theirs: draw('7', 'H'), outcome: 'lose' })).toBe(
      'Ben’s 7♥ beats your 2♠',
    );
    expect(duelLine('Ben', { mine: draw('7', 'S'), theirs: draw('7', 'H'), outcome: 'tie' })).toBe(
      'A tie: your 7♠ and Ben’s 7♥',
    );
  });
});
