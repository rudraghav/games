import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Room } from '@games/api-client';
import { Button, ErrorNote, Scoreboard } from '@games/ui';
import { memberSeat } from '@/games/shared/members';
import { rankByTotal } from '@/games/shared/ranking';
import { seatNameOf, viewerNames } from '@/games/shared/seat-names';
import { viewerFirst } from '@/games/shared/seat-order';
import { ButtonLink } from '@/shared/ButtonLink';
import { errorWords, serverWords } from '@/shared/error-words';
import { useCopyShare } from '@/shared/use-copy-share';
import { nameList, ordinal, plural, signed } from '@/shared/words';

describe('Words', () => {
  it('counts, orders, lists and signs', () => {
    expect([0, 1, 2].map((n) => plural(n, 'card'))).toEqual(['0 cards', '1 card', '2 cards']);
    expect([1, 2].map((n) => plural(n, 'penalty', 'penalties'))).toEqual([
      '1 penalty',
      '2 penalties',
    ]);
    expect([1, 2, 3, 4, 10, 11, 12, 13, 21, 111, 122].map(ordinal)).toEqual(
      '1st 2nd 3rd 4th 10th 11th 12th 13th 21st 111th 122nd'.split(' '),
    );
    expect([[], ['A'], ['A', 'B'], ['A', 'B', 'C']].map((names) => nameList(names))).toEqual([
      '',
      'A',
      'A and B',
      'A, B and C',
    ]);
    expect(nameList(['A', 'B', 'C', 'D'])).toBe('A, B and 2 more');
    expect(nameList(['A', 'B', 'C', 'D'], Infinity)).toBe('A, B, C and D');
    expect([5, -5, 0].map((n) => signed(n))).toEqual(['+5', '−5', '0']);
    expect(signed(0, '±0')).toBe('±0');
  });

  it('shows a raw network message only where that is wanted', () => {
    const server = Object.assign(new Error('That seat is taken.'), { name: 'ApiError' });
    const network = new Error('Failed to fetch');
    expect([server, network, 'odd', undefined].map((e) => errorWords(e, 'Try again.'))).toEqual([
      'That seat is taken.',
      'Failed to fetch',
      'Try again.',
      'Try again.',
    ]);
    expect([server, network, undefined].map((e) => serverWords(e, 'Try again.'))).toEqual([
      'That seat is taken.',
      'Try again.',
      'Try again.',
    ]);
  });
});

describe('Seats', () => {
  const room = {
    members: [
      { id: 'me', name: 'Ada', isBot: false },
      { id: 'b1', name: 'Bot Maya', isBot: true },
      { id: 'b2', name: 'Maya', isBot: true },
    ],
  } as unknown as Room;

  it('names everyone from the viewer’s seat', () => {
    const said = viewerNames(room, 'me');
    expect([said.name('me'), said.inline('me'), said.own('me'), said.ownInline('me')]).toEqual([
      'You',
      'you',
      'Your',
      'your',
    ]);
    expect(['b1', 'b2', 'gone'].map(said.name)).toEqual(['Bot Maya', 'Maya (Bot)', 'Player']);
    expect(said.ownInline('b2')).toBe('Maya (Bot)’s');
    const onSeats = viewerNames(room, 'me', seatNameOf);
    expect(['me', 'b1', 'b2', 'gone'].map(onSeats.name)).toEqual(['You', 'Maya', 'Maya', 'Player']);
  });

  it('fills a seat for someone who has left', () => {
    expect(memberSeat(undefined)).toMatchObject({ name: 'Player', connected: false });
  });

  it('puts the viewer first and keeps turn order', () => {
    const seats = ['a', 'b', 'c'].map((id) => ({ id }));
    const order = (self: string) =>
      viewerFirst(seats, self)
        .map((seat) => seat.id)
        .join('');
    expect(['a', 'b', 'c', 'watching'].map(order)).toEqual(['abc', 'bca', 'cab', 'abc']);
  });

  it('ranks by total, sharing a rank on a tie and leaving the input alone', () => {
    const rows = [
      { id: 'a', total: 1 },
      { id: 'b', total: 3 },
      { id: 'c', total: 3 },
      { id: 'd', total: 0 },
    ];
    expect(rankByTotal(rows).map((row) => `${row.id}${row.rank}`)).toEqual([
      'b1',
      'c1',
      'a3',
      'd4',
    ]);
    expect(rows.map((row) => row.id).join('')).toBe('abcd');
  });
});

describe('Shared parts', () => {
  it('gives a link and a button the same look', () => {
    const look = (html: string) => html.match(/class="([^"]+)"/)?.[1];
    for (const variant of ['primary', 'secondary', 'ghost', 'danger'] as const)
      expect(
        look(
          renderToStaticMarkup(
            <ButtonLink href="/" variant={variant} size="sm" className="x">
              Go
            </ButtonLink>,
          ),
        ),
      ).toBe(
        look(
          renderToStaticMarkup(
            <Button variant={variant} size="sm" className="x">
              Go
            </Button>,
          ),
        ),
      );
  });

  it('draws no error note without a message', () => {
    expect(renderToStaticMarkup(<ErrorNote>{''}</ErrorNote>)).toBe('');
    expect(renderToStaticMarkup(<ErrorNote id="why">Full</ErrorNote>)).toBe(
      '<p id="why" class="error-note" role="alert">Full</p>',
    );
  });

  it('adds the round column to a scoreboard only after a reveal', () => {
    const rows = [
      { id: 'a', rank: 1, name: 'Ada', total: 4, winner: true, self: true, round: '+2' },
    ];
    const plain = renderToStaticMarkup(<Scoreboard block="quiz-board" rows={rows} />);
    expect(plain).not.toContain('+2');
    expect(plain).toContain('Winner');
    expect(plain).toContain('data-self="true"');
    expect(plain.match(/quiz-board__total/g)).toHaveLength(2);
    const round = renderToStaticMarkup(
      <Scoreboard block="quiz-board" rows={rows} roundLabel="This question" />,
    );
    expect(round).toContain('<th scope="col">This question</th>');
    expect(round).toContain('+2');
  });
});

describe('Copying and sharing', () => {
  function actions() {
    let result!: ReturnType<typeof useCopyShare>;
    function Probe() {
      result = useCopyShare();
      return null;
    }
    renderToStaticMarkup(<Probe />);
    return result;
  }

  it('reports a refused copy and lets a closed share sheet pass', async () => {
    vi.stubGlobal('window', { setTimeout: vi.fn() });
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error());
    const share = vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError'));
    vi.stubGlobal('navigator', { clipboard: { writeText }, share });
    const { copy, share: shareLink } = actions();
    expect(await copy('link', 'url', 'Copied.', 'No.')).toBe(true);
    expect(await copy('link', 'url', 'Copied.', 'No.')).toBe(false);
    await expect(shareLink({ url: 'url' }, 'Shared.')).resolves.toBeUndefined();
    vi.unstubAllGlobals();
  });
});
