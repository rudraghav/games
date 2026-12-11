import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { mapGuestbook } from '@games/api-client/lounge';
import { isBackendRoute } from '@/lib/backend-routes';
import { dayName, localDay, markOffered, offeredToday, visitLine, visitLines } from './guestbook';
import { GuestbookSection } from '../panels';

/** House-party B8: the salon's guestbook. "Today" is Thursday 10 December 2026 here. */
const TODAY = '2026-12-10';
const ADA = '0b1f5a8e-3c2d-4e6f-8a9b-0c1d2e3f4a5b';
const BEN = '1c2e6b9f-4d3e-4f70-9bac-1d2e3f4a5b6c';

function line(id: string, userId: string, name: string, body: string, mine: boolean, day = TODAY) {
  return { id, user_id: userId, name, avatar: 2, frame: null, body, day, mine };
}

const ownLine = line('5d0c4c1e-7b2a-4d55-9a61-0f3e2b1c4d5e', ADA, 'Ada', 'What a night', true);
const wire = {
  zone: 'salon',
  days: [2, 0, 3, 0, 0, 0, 14].map((visitors, back) => ({
    day: `2026-12-${String(10 - back).padStart(2, '0')}`,
    visitors,
  })),
  entries: [line('8e1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a4b', BEN, 'Ben', 'Good game, all', false, '2026-12-08'), ownLine],
  own: ownLine,
  moderator: false,
};

function draw(book: ReturnType<typeof mapGuestbook>) {
  return renderToStaticMarkup(
    <GuestbookSection book={book} today={TODAY} loading={false} error={null} pending={false} onSign={async () => true} onRemove={() => undefined} />,
  );
}

describe('the guestbook', () => {
  it('writes the device’s own day as YYYY-MM-DD', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDay(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
  });

  it('names a day today, yesterday or its weekday', () => {
    expect(dayName(TODAY, TODAY)).toBe('today');
    expect(dayName('2026-12-09', TODAY)).toBe('yesterday');
    expect(dayName('2026-12-04', TODAY)).toBe('Friday');
    expect(dayName('2026-11-30', '2026-12-01')).toBe('yesterday');
  });

  it('says how many came on each day, and nothing for a quiet day', () => {
    expect(visitLine(1, TODAY, TODAY)).toBe('1 person came today');
    expect(visitLine(14, '2026-12-04', TODAY)).toBe('14 people came Friday');
    expect(visitLines(mapGuestbook(wire).days, TODAY)).toEqual([
      '2 people came today',
      '3 people came Tuesday',
      '14 people came Friday',
    ]);
  });

  it('offers itself on leaving once a day, and not at all without storage', () => {
    const kept = new Map<string, string>();
    const storage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
    expect(offeredToday(storage, TODAY)).toBe(false);
    markOffered(storage, TODAY);
    expect(offeredToday(storage, TODAY)).toBe(true);
    expect(offeredToday(storage, '2026-12-11')).toBe(false);
    expect(offeredToday(null, TODAY)).toBe(true);
    const refusing = {
      getItem: () => {
        throw new Error('denied');
      },
    };
    expect(offeredToday(refusing, TODAY)).toBe(true);
  });

  it('shows the counts, your line, and Remove only for your own line or a moderator', () => {
    const book = mapGuestbook(wire);
    const html = draw(book);
    expect(html).toContain('2 people came today');
    expect(html).toContain('You signed today: <q>What a night</q>');
    expect(html).toContain('Good game, all');
    expect(html).toContain('Tuesday');
    // Your line for today is shown once, above the list, with its own Remove.
    expect(html.match(/What a night/g)).toHaveLength(1);
    expect(html).not.toContain('Ada (you)');
    expect(html).toContain('Remove your line');
    expect(html).not.toContain('Remove Ben’s line');
    expect(draw({ ...book, moderator: true })).toContain('aria-label="Remove Ben’s line"');
    // Not signed yet: the field to sign, and the counts still.
    const fresh = draw({ ...book, own: null, entries: book.entries.filter((entry) => !entry.mine) });
    expect(fresh).toContain('Sign the guestbook');
    expect(fresh).not.toContain('You signed today');
    expect(draw({ ...book, own: null, entries: [] })).toContain('Nobody has signed this week yet.');
    expect(draw({ ...book, entries: book.entries.filter((entry) => entry.mine) })).toContain('Nobody else has signed this week yet.');
    // The stand's own panel is titled "Guestbook" already: no second heading, still a named region.
    const inPanel = renderToStaticMarkup(
      <GuestbookSection book={book} today={TODAY} loading={false} error={null} pending={false} heading={false} onSign={async () => true} onRemove={() => undefined} />,
    );
    expect(inPanel).not.toMatch(/<h[23]/);
    expect(inPanel).toContain('aria-label="Guestbook"');
  });

  it('refuses a guestbook that is not what the server promises', () => {
    expect(() => mapGuestbook({ ...wire, days: wire.days.slice(0, 6) })).toThrow();
    expect(() => mapGuestbook({ ...wire, entries: [{ ...ownLine, body: 'x'.repeat(81) }] })).toThrow();
    expect(() => mapGuestbook({ ...wire, entries: [{ ...ownLine, day: '10/12/2026' }] })).toThrow();
  });

  it('reaches the API through the proxy: read and sign the guestbook, remove a line by its id', () => {
    expect(isBackendRoute('v1/lounge/zones/salon/guestbook', 'GET')).toBe(true);
    expect(isBackendRoute('v1/lounge/zones/salon/guestbook', 'PUT')).toBe(true);
    expect(isBackendRoute('v1/lounge/zones/salon/guestbook', 'DELETE')).toBe(false);
    expect(isBackendRoute(`v1/lounge/zones/salon/guestbook/${ownLine.id}`, 'DELETE')).toBe(true);
    expect(isBackendRoute('v1/lounge/zones/salon/guestbook/not-a-line', 'DELETE')).toBe(false);
  });
});
