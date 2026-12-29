import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { mapPartyQuestion } from '@games/api-client/house-party';
import { destinations } from '@/shared/lounge-path';
import { PartyQuestion } from '../PartyQuestion';
import { layoutFor } from './destinations';
import { buildGrid, findPath, isFree } from './navigation';
import {
  QuestionSession,
  answerHalves,
  answerSpot,
  secondsLeft,
  sideAt,
  tally,
  wordSpots,
} from './party-question';

vi.mock('../party-question.css', () => ({}));

const a = 'b84b8427-86af-47c8-99ee-a9eaa3d79405';
const b = '2b9c36df-5a5d-4d8a-8ddc-6ab0ff4b9181';
const round = '53632f8d-c55c-4153-90f2-fe7a04763815';
type Wire = Parameters<typeof mapPartyQuestion>[0];
const view = (over: Partial<Wire> = {}) =>
  mapPartyQuestion({
    guests_may_start: false,
    round_id: round,
    phase: 'ask',
    index: 0,
    total: 6,
    text: 'Mountains or beach?',
    options: ['Mountains', 'Beach'],
    ends_in_ms: 9000,
    can_run: false,
    side: null,
    sides: [],
    match: null,
    ...over,
  } as Wire);
const west = { x: -6, z: 0 };
const east = { x: 6, z: 0 };

describe('your feet are the answer', () => {
  it('reads the side from where you stand, never from the line itself', () => {
    expect([sideAt(west), sideAt(east), sideAt({ x: 0.3, z: 4 })]).toEqual([0, 1, null]);
  });

  it('answers for someone here, and stays silent for someone away or too late', () => {
    const session = new QuestionSession();
    expect(session.answer(0, west, false)).toBeUndefined();
    session.accept(view(), 1000, 1000);
    // Nothing touched yet: this guest may not be looking.
    expect(session.answer(1100, west, false)).toBeUndefined();
    session.touch(1100);
    expect(session.answer(1200, west, false)).toEqual({ roundId: round, index: 0, side: 0 });
    expect(session.answer(9_999, east, false)?.side).toBe(1);
    expect(session.answer(10_000, west, false)).toBeUndefined();
    session.accept(view({ ends_in_ms: 60_000 }), 70_000, 70_000);
    expect(session.answer(70_100, west, false)).toBeUndefined();
  });

  it('counts a button at once, and lets your feet change your mind', () => {
    const session = new QuestionSession();
    session.accept(view(), 0, 0);
    session.touch(0);
    session.press(1);
    expect(session.answer(10, west, true)?.side).toBe(1);
    expect(session.answer(20, east, false)?.side).toBe(1);
    expect(session.answer(30, west, false)?.side).toBe(0);
    // The next question starts with a clean slate.
    session.accept(view({ index: 1 }), 100, 100);
    expect(session.side({ x: 0, z: 0 }, true)).toBeNull();
  });

  it('keeps the countdown steady and ignores a pulse from before a skip', () => {
    const session = new QuestionSession();
    session.accept(view(), 0, 200);
    const { endsAt } = session.snapshot().round!;
    expect(endsAt).toBe(9100);
    session.accept(view({ ends_in_ms: 8000 }), 1000, 1600);
    expect(session.snapshot().round!.endsAt).toBe(endsAt);
    expect(secondsLeft(session.snapshot().round!, 1000)).toBe(9);
    session.settle(view({ index: 1, ends_in_ms: 12_000 }), 2000, 2100);
    session.accept(view(), 1900, 2300);
    expect(session.snapshot().round!.index).toBe(1);
  });

  it('hands over the closing line once', () => {
    const session = new QuestionSession();
    const match = { user_id: b, agreed: 5, of: 6 };
    session.accept(view({ phase: 'end', index: 5, match }), 0, 0);
    expect(session.takeEnd()).toEqual({ match: { userId: b, agreed: 5, of: 6 } });
    session.accept(view({ phase: 'end', index: 5, match }), 10, 10);
    expect(session.takeEnd()).toBeUndefined();
  });
});

describe('the floor in two halves', () => {
  it.each(destinations)('gives thirty guests a place of their own on either side in %s', (id) => {
    const zone = layoutFor(id);
    const grid = buildGrid(zone);
    for (const side of [0, 1] as const) {
      const standing: { x: number; z: number }[] = [];
      for (let i = 0; i < 30; i++) {
        const spot = answerSpot(zone, side, zone.spawn, standing);
        expect(sideAt(spot)).toBe(side);
        if (i < 12) {
          expect(isFree(zone, spot)).toBe(true);
          expect(findPath(grid, zone.spawn, spot).length).toBeGreaterThan(0);
          for (const other of standing)
            expect(Math.hypot(other.x - spot.x, other.z - spot.z)).toBeGreaterThan(1);
        }
        standing.push(spot);
      }
    }
    for (const turned of [false, true]) {
      const [left, right] = wordSpots(zone, turned);
      expect(sideAt(left)).toBe(0);
      expect(sideAt(right)).toBe(1);
      // Level with each other, as the reader sees them.
      expect(left.z).toBe(right.z);
    }
  });

  it('lights both groups only once the time is up', () => {
    const zone = layoutFor('garden');
    const people = new Map([
      [a, west],
      [b, east],
    ]);
    const session = new QuestionSession();
    session.accept(view(), 0, 0);
    const asking = answerHalves(session.snapshot().round!, zone, 0, 0, people)!;
    expect(asking).toMatchObject({ words: ['Mountains', 'Beach'], counts: null, lit: [], mine: 0 });
    session.accept(view({ phase: 'result', sides: [[a], [b]], side: 0 }), 100, 100);
    const told = answerHalves(session.snapshot().round!, zone, 0, 0, people)!;
    expect(told.counts).toEqual([1, 1]);
    expect(told.lit).toEqual([
      { ...west, side: 0 },
      { ...east, side: 1 },
    ]);
    expect(tally(session.snapshot().round!)).toBe('Mountains 1, Beach 1');
    session.accept(view({ phase: 'end' }), 200, 200);
    expect(answerHalves(session.snapshot().round!, zone, 0, 0, people)).toBeNull();
  });

  it('has two buttons that walk you there, and host controls only for whoever runs it', () => {
    const session = new QuestionSession();
    session.accept(view(), 0, 0);
    const live = session.snapshot().round!;
    const guest = renderToStaticMarkup(<PartyQuestion round={live} side={1} walk={vi.fn()} />);
    expect(guest.match(/<button/g)).toHaveLength(2);
    expect(guest).toContain('aria-keyshortcuts="2"');
    expect(guest).toContain('aria-pressed="true"');
    const host = renderToStaticMarkup(
      <PartyQuestion round={live} side={null} walk={vi.fn()} skip={vi.fn()} stop={vi.fn()} />,
    );
    expect(host).toContain('aria-label="Next question"');
    expect(host).toContain('aria-label="Stop the questions"');
  });
});
