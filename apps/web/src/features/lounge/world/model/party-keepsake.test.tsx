import { describe, expect, it, vi } from 'vitest';
import type { Party } from '@games/api-client';
import { paintKeepsake } from '../keepsake-picture';
import {
  FRESH_MS,
  PICTURE,
  groupRows,
  keepsakeAlt,
  keepsakeFile,
  lookDue,
  theNight,
  worthKeeping,
} from './party-keepsake';

const guest = (id: string, name: string) => ({ id, name, avatar: 1, frame: null, photo: null });
const me = guest('me', 'Asha');
const seen = {
  at: 1000,
  party: {
    people: [me, guest('dev', 'Dev')],
    elsewhere: [guest('mira', 'Mira')],
  } as unknown as Party,
};
const keepsake = {
  zone: 'garden' as const,
  arrivedAt: 0,
  came: 7,
  won: 2,
  match: { userId: 'dev', agreed: 5, of: 6 },
};
const clock = new Date(2026, 11, 29, 21, 30).getTime();

describe('the keepsake', () => {
  it('names the place, the date, how many came and who agreed with you', () => {
    const night = theNight(keepsake, me, seen, 2000, clock);
    expect(night.title).toBe('Moonlit garden');
    expect(night.date).toBe('Tuesday 29 December 2026');
    expect(night.guests.map((g) => g.id)).toEqual(['me', 'dev', 'mira']);
    expect(night.lines).toEqual([
      '7 people came',
      'You won 2 games',
      'You and Dev agreed 5 of 6 times',
    ]);
    expect(keepsakeFile(night, clock)).toBe('garden-party-2026-12-29.png');
    expect(keepsakeAlt(night)).toContain('In the picture: you, Dev, Mira.');
  });

  it('shows nobody it cannot be sure is still there, and never names someone who left', () => {
    const stale = theNight(keepsake, me, seen, 1001 + FRESH_MS, clock);
    expect(stale.guests).toEqual([me]);
    expect(stale.lines).toEqual(['7 people came', 'You won 2 games']);
    const gone = { ...seen, party: { people: [me], elsewhere: [] } as unknown as Party };
    expect(theNight({ ...keepsake, won: 0 }, me, gone, 2000, clock).lines).toEqual([
      '7 people came',
    ]);
  });

  it('is fetched again as soon as the evening has changed, not on every beat', () => {
    expect(lookDue(null, null, 0)).toBeNull();
    const first = lookDue(null, seen, 5000)!;
    expect(first).toBeTruthy();
    expect(lookDue(first, seen, 15_000)).toBeNull();
    // Somebody came, or a round of questions ended: the party could end any moment now.
    const { people, elsewhere } = seen.party;
    const fuller = { people: [...people, ...elsewhere], elsewhere } as Party;
    expect(lookDue(first, { party: fuller, at: 0 }, 15_000)).toBeTruthy();
    type Round = NonNullable<NonNullable<Party['question']>['round']>;
    const during = (phase: Round['phase']) => {
      const round = { id: 'r1', phase } satisfies Partial<Round> as Round;
      const question: Party['question'] = { guestsMayStart: false, round };
      return { party: { ...seen.party, question }, at: 0 };
    };
    expect(lookDue(first, during('ask'), 15_000)).toBeNull();
    expect(lookDue(first, during('end'), 15_000)).toBeTruthy();
    // Games are won quietly, so it looks every couple of minutes too.
    expect(lookDue(first, seen, 125_001)).toBeTruthy();
  });

  it('is not made for an evening on your own', () => {
    expect(worthKeeping({ ...keepsake, came: 1 })).toBe(false);
    expect(worthKeeping(null)).toBe(false);
    expect(worthKeeping(keepsake)).toBe(true);
  });

  it('fits one to thirty faces above the words without touching', () => {
    for (let n = 1; n <= 30; n++) {
      const spots = groupRows(n);
      expect(spots).toHaveLength(n);
      for (const [i, s] of spots.entries()) {
        const r = s.diameter * 0.55;
        expect(s.x - r).toBeGreaterThan(20);
        expect(s.x + r).toBeLessThan(PICTURE.width - 20);
        expect(s.y - r).toBeGreaterThan(60);
        expect(s.y + r).toBeLessThan(850);
        for (const o of spots.slice(i + 1))
          expect(Math.hypot(s.x - o.x, s.y - o.y)).toBeGreaterThan(s.diameter * 1.1);
      }
    }
  });

  it('paints every face and line inside the picture', () => {
    const words: string[] = [];
    const gradient = { addColorStop: vi.fn() };
    const context = new Proxy({ globalAlpha: 1 } as Record<string, unknown>, {
      get: (target, key: string) =>
        key === 'fillText'
          ? (text: string, x: number, y: number) => {
              words.push(text);
              expect(x).toBeGreaterThan(0);
              expect(y).toBeLessThan(PICTURE.height - 20);
            }
          : key === 'measureText'
            ? (text: string) => ({ width: text.length * 20 })
            : key.startsWith('create')
              ? () => gradient
              : (target[key] ?? vi.fn()),
      set: (target, key: string, value) => {
        target[key] = value;
        return true;
      },
    }) as unknown as CanvasRenderingContext2D;
    const night = theNight(keepsake, me, seen, 2000, clock);
    paintKeepsake(
      context,
      night,
      {
        circles: { frames: new Map(), portraits: null, font: 'sans-serif' },
        heading: 'serif',
        horizon: null,
      },
      () => null,
    );
    expect(words).toEqual(expect.arrayContaining([night.title, night.date, ...night.lines]));
    expect(words.filter((word) => word.length <= 2)).toEqual(['A', 'D', 'M']);
  });
});
