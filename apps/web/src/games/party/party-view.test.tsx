import { describe, expect, it } from 'vitest';
import type { Player } from '@games/api-client';
import { partyHeadline, type PartyDetails } from './party-view';

const players = ['maya', 'ravi', 'zoe'].map((id) => ({ id })) as Player[];
const name = (id: string) => id[0].toUpperCase() + id.slice(1);
const headline = (
  mode: PartyDetails['mode'],
  result: Partial<NonNullable<PartyDetails['result']>> | null,
  options?: { showPoints?: boolean },
) =>
  partyHeadline(
    {
      mode,
      spotlight: 'maya',
      options: ['Tea', 'Coffee'],
      result: result && { choices: {}, tallies: {}, answer: null, points: {}, ...result },
    } as PartyDetails,
    players,
    name,
    options,
  );

describe('a party reveal in one line', () => {
  it('has nothing to say before the reveal', () => {
    expect(headline('hot-seat', null)).toBeNull();
  });

  it('names who Most Likely picked, with the points only where asked', () => {
    const one = { tallies: { maya: 0, ravi: 1, zoe: 0 } };
    expect(headline('most-likely', one)).toBe('Most likely: Ravi · 1 vote');
    expect(headline('most-likely', one, { showPoints: true })).toBe(
      'Most likely: Ravi · 1 vote (+1)',
    );
    const tied = { tallies: { maya: 2, ravi: 0, zoe: 2 } };
    expect(headline('most-likely', tied)).toBe('Most likely: Maya and Zoe · 2 votes each');
    expect(headline('most-likely', tied, { showPoints: true })).toBe(
      'Most likely: Maya and Zoe · 2 votes each (+1)',
    );
    expect(headline('most-likely', { tallies: { maya: 0 } }, { showPoints: true })).toBe(
      'Everyone passed. No points this round.',
    );
  });

  it('says what the Hot Seat chose and how many guessed it', () => {
    expect(headline('hot-seat', { answer: 'a', points: { ravi: 1, zoe: 0 } })).toBe(
      'Maya chose A · Tea. 1 correct prediction.',
    );
    expect(headline('hot-seat', { answer: 'b', points: {} })).toBe(
      'Maya chose B · Coffee. 0 correct predictions.',
    );
    expect(headline('hot-seat', { answer: 'pass' })).toBe('Maya passed. No points this round.');
  });

  it('says how Spill or Chill ended', () => {
    const spill = (choice: string) => headline('spill-or-chill', { choices: { maya: choice } });
    expect(spill('share')).toBe('Maya spilled (+1).');
    expect(spill('chill')).toBe('Maya chilled (+1).');
    expect(spill('pass')).toBe('Maya passed (no point).');
  });
});
