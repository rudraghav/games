import { mapPartyDeck } from '@games/api-client/house-party';
import { existsSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { PartyMusic, RECORD_CYCLE, crate, drift, musicMix, records } from './party-music';
import { partyPlaces } from '@/shared/lounge-path';
import { layoutFor } from './destinations';
import { isBackendRoute } from '@/lib/backend-routes';

const deck = (
  elapsedMs: number,
  pickId = 'a',
  record: (typeof crate)[number] | null = crate[0],
) => ({
  record,
  pickId,
  by: null,
  elapsedMs,
});

it('has every record on disk, and each one fits the shared cycle a whole number of times', () => {
  for (const id of crate) {
    expect(existsSync(`apps/web/public/venue-audio/${id}.mp3`), id).toBe(true);
    expect(RECORD_CYCLE % (records[id].seconds * 1000), id).toBe(0);
    // A bar is two seconds. A loop that ends mid-bar would trip the dancers.
    expect(records[id].seconds % 2).toBe(0);
  }
});

it('puts two guests with very different clocks and connections at the same moment', () => {
  const near = new PartyMusic();
  const far = new PartyMusic();
  // The same instant is 1,000 ms on one phone and 900,000 ms on the other.
  near.accept(deck(5000), 980, 1020);
  far.accept(deck(5000), 899_800, 900_200);
  expect(near.position(3000)).toBeCloseTo(7, 3);
  expect(far.position(902_000)).toBeCloseTo(7, 3);
});

it('reports a new pick once, and starts its clock again', () => {
  const music = new PartyMusic();
  const heard = vi.fn();
  music.subscribe(heard);
  expect(music.accept(deck(100_000), 0, 10)).toBe(false);
  expect(music.accept(deck(101_000), 1000, 1010)).toBe(false);
  expect(heard).toHaveBeenCalledTimes(1);
  expect(music.accept(deck(200, 'b'), 2000, 2010)).toBe(true);
  expect(music.position(2005)).toBeCloseTo(0.2, 3);
  expect(music.accept(deck(700, 'c', null), 2500, 2510)).toBe(true);
  expect(music.snapshot()?.record).toBeNull();
  music.accept(null, 3000, 3010);
  expect(music.snapshot()).toBeNull();
});

it('is heard everywhere, louder by the decks, and leans back when someone talks', () => {
  for (const { id } of partyPlaces) {
    const { bounds } = layoutFor(id);
    const levels = [];
    for (let x = bounds.minX; x <= bounds.maxX; x += 2)
      for (let z = bounds.minZ; z <= bounds.maxZ; z += 2)
        levels.push(musicMix(id, { x, z }, 0, false).level);
    expect(Math.min(...levels), id).toBeGreaterThan(0.15);
    expect(Math.max(...levels), id).toBeGreaterThan(0.38);
    const here = { x: 1, z: 2 };
    expect(musicMix(id, here, 0, true).level).toBeCloseTo(
      musicMix(id, here, 0, false).level * 0.35,
    );
  }
  expect(musicMix('garden', { x: NaN, z: 0 }, 0, false)).toEqual({ level: 0, pan: 0 });
});

it('measures a slip the short way round the loop', () => {
  expect(drift(0.1, 63.9, 64)).toBeCloseTo(0.2);
  expect(drift(63.9, 0.1, 64)).toBeCloseTo(-0.2);
  expect(drift(10, 74, 64)).toBeCloseTo(0);
});

it('stays silent for a record this version has never heard of', () => {
  const wire = { record: 'from-the-future', pick_id: 'x', by: null, elapsed_ms: 4 };
  expect(mapPartyDeck(wire as never).record).toBeNull();
  expect(() => mapPartyDeck({ ...wire, elapsed_ms: 192_000 } as never)).toThrow();
});

it('can reach the server through the web app, and only to put a record on', () => {
  const path = 'v1/rooms/0a1b2c3d-0000-4000-8000-000000000000/party/record';
  expect(isBackendRoute(path, 'PUT')).toBe(true);
  for (const method of ['GET', 'POST', 'DELETE']) expect(isBackendRoute(path, method)).toBe(false);
});
