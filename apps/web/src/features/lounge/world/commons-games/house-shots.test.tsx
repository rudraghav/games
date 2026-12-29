import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { start, takeShot, type Attempt, type Game, type Match, type Seat } from './rules';

/** Written by the server's own rules: see backend/tests/test_house_tables.py. */
const sheet = JSON.parse(readFileSync('backend/tests/house_shots.json', 'utf8')) as {
  game: Game;
  first: Seat;
  throws: (Attempt & { after: Match })[];
}[];

it.each(sheet)('plays $game like the server, throw by throw (player $first starts)', (entry) => {
  let match = start(entry.game, entry.first);
  for (const { after, ...attempt } of entry.throws) {
    const { next } = takeShot(match, attempt);
    // Pool must match to the last bit, or the next break would drift apart.
    expect(next.balls).toEqual(after.balls);
    expect({ ...next, darts: [] }).toEqual({ ...after, darts: [] });
    expect(next.darts).toHaveLength(after.darts.length);
    next.darts.forEach((dart, i) => {
      expect(dart.seat).toBe(after.darts[i].seat);
      expect(dart.at.x).toBeCloseTo(after.darts[i].at.x, 9);
      expect(dart.at.y).toBeCloseTo(after.darts[i].at.y, 9);
    });
    match = after;
  }
});
