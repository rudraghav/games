import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdemDetails, type Match } from '@games/api-client';
import { createLoungeApi } from '@games/api-client/lounge';

describe('calls that answer with no body', () => {
  const answer = (response: () => Response) => vi.stubGlobal('fetch', async () => response());
  beforeEach(() => {
    vi.stubGlobal(
      'Request',
      class extends Request {
        constructor(input: RequestInfo | URL, init?: RequestInit) {
          super(typeof input === 'string' ? new URL(input, 'https://games.test') : input, init);
        }
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('resolves when the server accepts', async () => {
    answer(() => new Response(null, { status: 204 }));
    await expect(createLoungeApi().removePhotoOf('someone')).resolves.toBeUndefined();
  });

  it('rejects a refused photo removal with the server’s own words', async () => {
    answer(() => Response.json({ detail: 'Moderators only.' }, { status: 403 }));
    await expect(createLoungeApi().removePhotoOf('someone')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      message: 'Moderators only.',
    });
  });
});

describe('Hold’em detail', () => {
  const cards = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: id }));
  const detail = (hand: object, pot: object) =>
    ({
      current_bet: 0,
      pots: [],
      live_pots: [{ amount: 4, contributors: ['a'], eligible: ['a'], refund_to: null, ...pot }],
      hand_evaluations: {
        a: { category: 'pair', comparison: [1], description: 'A pair', cards, ...hand },
      },
    }) as Match['detail'];

  it('reads the short hand name and who is all in', () => {
    const data = holdemDetails(detail({ short: 'Pair' }, { all_in: ['a'] }));
    expect(data.evaluations.a!.short).toBe('Pair');
    expect(data.livePots[0]!.all_in).toEqual(['a']);
  });

  it.each([
    ['missing', {}, {}],
    ['malformed', { short: 7 }, { all_in: 'a' }],
  ])('still opens a saved hand where they are %s', (_, hand, pot) => {
    const data = holdemDetails(detail(hand, pot));
    expect(data.evaluations.a!.category).toBe('pair');
    expect(data.evaluations.a!.short).toBeUndefined();
    expect(data.livePots[0]).toMatchObject({ amount: 4, all_in: [] });
  });
});
