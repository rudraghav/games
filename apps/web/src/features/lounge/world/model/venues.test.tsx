import { stageMix } from '../venue-audio';
import { it, expect } from 'vitest';
import { stops, nearStop, atStop, signZ } from './venues';
import { layoutFor } from './destinations';
import { isFree, buildGrid, findPath } from './navigation';
import { salon } from './layout';
it.each(['dunes', 'frat'] as const)(
  'maps all %s actions to solid scenery, reachable seats and clear paths',
  (id) => {
    const venue = layoutFor(id),
      grid = buildGrid(venue);
    expect(venue.spots.map((s) => [s.id, s.seats.length])).toEqual(
      salon.spots.map((s) => [s.id, s.seats.length]),
    );
    for (const p of [
      ...venue.anchors,
      ...stops[id].map((s) => s.approach),
      { x: 16, z: 0.5 },
      { x: 15.6, z: 6.1 },
    ]) {
      expect(isFree(venue, p), JSON.stringify(p)).toBe(true);
      expect(findPath(grid, venue.spawn, p).length).toBeGreaterThan(0);
    }
    for (const s of stops[id]) {
      expect(isFree(venue, s)).toBe(false);
      expect(nearStop(s.approach, s)).toBe(true);
      expect(atStop(id, s)?.name).toBe(s.name);
      expect(atStop(id, { x: s.x, z: signZ(s) })?.id).toBe(s.id);
      expect(Math.abs(signZ(s))).toBeLessThan(11.6);
      expect(Math.abs(signZ(s) - s.z)).toBeGreaterThan(s.depth / 2 + 0.4);
    }
  },
);

it('separates the two stages at their dance floors, softens the mix at camp and follows camera rotation', () => {
  const [palace, tent, camp] = stops.dunes.map((s) => s.approach);
  for (const [here, other] of [
    [palace, tent],
    [tent, palace],
  ]) {
    expect(stageMix(here, here, 0)).toEqual({ level: 0.36, pan: 0 });
    expect(stageMix(other, here, 0).level).toBeLessThan(0.01);
    expect(stageMix(here, camp, 0).level).toBeLessThan(0.02);
  }
  const off = { x: 3, z: -7 };
  expect(stageMix(palace, off, 0).pan).toBeCloseTo(-stageMix(palace, off, Math.PI).pan);
});
