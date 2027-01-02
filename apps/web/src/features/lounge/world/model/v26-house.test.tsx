import { expect, it } from 'vitest';
import { layoutFor } from './destinations';
import {
  floorHeight,
  houseHeight,
  loftEdge,
  loftRise,
  raisedFloorRay,
  stairsFoot,
  stairsX,
  houseFloorRay,
} from './house';
import { buildGrid, clearLine, findPath } from './navigation';
import { stops, atStop } from './venues';

it('keeps both stair flights open, with the rest of the balcony guarded', () => {
  const venue = layoutFor('frat'),
    grid = buildGrid(venue);
  for (const side of [-1, 1]) {
    const x = stairsX * side;
    expect(clearLine(grid, { x, z: stairsFoot }, { x, z: loftEdge })).toBe(true);
    expect(houseHeight(x, stairsFoot)).toBe(0);
    expect(houseHeight(x, (loftEdge + stairsFoot) / 2)).toBeCloseTo(loftRise / 2);
    expect(houseHeight(x, loftEdge)).toBe(loftRise);
    expect(clearLine(grid, { x: 4.75 * side, z: -4.96 }, { x: 4.75 * side, z: -6.5 })).toBe(false);
  }
  for (const s of stops.frat) {
    expect(findPath(grid, venue.spawn, s.approach).length, s.name).toBeGreaterThan(0);
  }
});

it('resolves pointer targets against the loft, stairs and garden', () => {
  for (const [x, z] of [
    [stairsX, -3.5],
    [-stairsX, -3.2],
    [-4, -8],
    [6, 8],
  ]) {
    const target = houseFloorRay(
      { x, y: houseHeight(x, z) + 5, z: z + 4 },
      { x: 0, y: -1, z: -0.8 },
    );
    expect(target?.x).toBeCloseTo(x);
    expect(target?.z).toBeCloseTo(z);
  }
  expect(houseFloorRay({ x: 0, y: 4, z: 0 }, { x: 0, y: 1, z: 0 })).toBeNull();
});

it('makes the illuminated tiles part of the dance floor, apart from the booth', () => {
  const get = (id: string) => stops.frat.find((s) => s.id === id)!;
  const dj = get('dj'),
    dance = get('dancefloor');
  expect(atStop('frat', { x: 12, z: -2 })).toBe(dance);
  expect(atStop('frat', dj)).toBe(dj);
});

it('raises the floor in the Frat House alone', () => {
  const loft = { x: 0, z: loftEdge - 1 };
  expect(floorHeight('frat', loft.x, loft.z)).toBe(houseHeight(loft.x, loft.z));
  expect(floorHeight('dunes', loft.x, loft.z)).toBe(0);
  expect(raisedFloorRay('frat')).toBe(houseFloorRay);
  expect(raisedFloorRay('dunes')).toBeUndefined();
});
