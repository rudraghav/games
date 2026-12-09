import { describe, expect, it } from 'vitest';
import { anchorAt, salon } from './layout';
import { buildGrid, isFree } from './navigation';
import { CAT_CYCLE_MS, CAT_SPEED, catAt, catSpot, catSpots, type CatPaths } from './cat';
import { DRINKS, holdingLine, isDrink } from './drinks';
import { parseState } from './presence';
import { seatPose } from './sitting';
import { placeLine } from './whos-here';

const grid = buildGrid(salon);
const EPOCH = Date.UTC(2026, 11, 1);
const quiet = () => ({ reducedMotion: false, occupied: new Set<string>(), paths: new Map() as CatPaths });

describe('the fireplace nook and the jukebox', () => {
  it('stands between the north diwans, with two hearth seats and the cat’s bed in reach', () => {
    const { nook } = salon;
    const diwans = salon.diwans.filter((diwan) => diwan.kind === 'straight' && diwan.z < 0);
    for (const diwan of diwans) expect(Math.abs(diwan.x - nook.x) - diwan.width / 2).toBeGreaterThanOrEqual(nook.width / 2 - 0.1);
    const hearth = salon.anchors.filter((anchor) => anchor.kind === 'hearth');
    expect(hearth.map((anchor) => anchor.id)).toEqual(['hearth:0', 'hearth:1']);
    for (const spot of [...hearth, nook.bed, salon.anchors.find((anchor) => anchor.id === 'stand:1')!]) expect(isFree(salon, spot)).toBe(true);
    // The fire lights its end of the room: no lamp in front of it any more.
    expect(salon.lamps.some((lamp) => Math.abs(lamp.x - nook.x) < 3 && lamp.z < -10)).toBe(false);
  });

  it('keeps the doorway and the arrival spot clear of the jukebox', () => {
    expect(Math.abs(salon.jukebox.z - salon.portal.z)).toBeGreaterThan(salon.portal.width / 2 + salon.jukebox.width / 2);
    expect(isFree(salon, salon.spawn)).toBe(true);
    expect(isFree(salon, { x: 16.5, z: salon.jukebox.z })).toBe(true);
  });

  it('seats you low and soft on the hearth, “By the fire”', () => {
    const seat = salon.anchors.find((anchor) => anchor.id === 'hearth:1')!;
    expect(anchorAt(salon, seat, 0.3)?.kind).toBe('hearth');
    expect(seatPose(salon, { x: seat.x, z: seat.z, seated: true }, 0)).toMatchObject({ sitting: 'diwan', stand: false, cushion: null });
    expect(placeLine('hearth', null)).toBe('By the fire');
  });
});

describe('the house cat', () => {
  it('is in the same place in every browser at the same moment', () => {
    const now = EPOCH + CAT_CYCLE_MS * 1234 + 3456;
    expect(catAt(now, salon, grid, quiet())).toEqual(catAt(now, salon, grid, quiet()));
  });

  it('crosses the runner on every walk and curls up in its bed every few naps', () => {
    const spots = catSpots(salon);
    const middle = (salon.runner.minZ + salon.runner.maxZ) / 2;
    for (let cycle = 100; cycle < 140; cycle += 1) {
      const from = catSpot(spots, cycle - 1);
      const to = catSpot(spots, cycle);
      expect(Math.sign(from.z - middle)).toBe(-Math.sign(to.z - middle));
    }
    expect(catSpot(spots, 600).id).toBe('bed');
  });

  it('walks first, then naps at the spot it reached, breathing slowly', () => {
    const cycle = 4321;
    const start = EPOCH + cycle * CAT_CYCLE_MS;
    const walking = catAt(start + 500, salon, grid, quiet());
    expect(walking.mode).toBe('walk');
    expect(walking.frame).toBeGreaterThanOrEqual(2);
    const asleep = catAt(start + CAT_CYCLE_MS - 1, salon, grid, quiet());
    expect(asleep.mode).toBe('sleep');
    expect(asleep.frame).toBeLessThan(2);
    const spot = catSpot(catSpots(salon), cycle);
    expect({ x: asleep.x, z: asleep.z }).toEqual({ x: spot.x, z: spot.z });
    // It never walks faster than its amble.
    const later = catAt(start + 1500, salon, grid, quiet());
    expect(Math.hypot(later.x - walking.x, later.z - walking.z)).toBeLessThanOrEqual(CAT_SPEED * 1.01);
  });

  it('naps in its bed when someone sits on its cushion, and only sleeps there under reduced motion', () => {
    let cycle = 5000;
    while (catSpot(catSpots(salon), cycle).id === 'bed') cycle += 1;
    const end = EPOCH + (cycle + 1) * CAT_CYCLE_MS - 1;
    const spot = catSpot(catSpots(salon), cycle);
    const taken = catAt(end, salon, grid, { ...quiet(), occupied: new Set([spot.id]) });
    expect(taken).toMatchObject({ mode: 'sleep', spot: 'bed', x: salon.nook.bed.x, z: salon.nook.bed.z });
    expect(catAt(end, salon, grid, { ...quiet(), reducedMotion: true })).toMatchObject({ mode: 'sleep', frame: 0, spot: 'bed' });
  });
});

describe('drinks you hold', () => {
  it('offers chai, coffee, a soda or a sweet, and reads as words for screen readers', () => {
    expect(DRINKS.map((drink) => drink.id)).toEqual(['chai', 'coffee', 'soda', 'sweet']);
    expect(holdingLine('soda')).toBe('Holding a soda');
  });

  it('accepts only the tray’s drinks and the hearth’s seats from the wire', () => {
    expect(isDrink('coffee')).toBe(true);
    expect(isDrink('beer')).toBe(false);
    expect(parseState({ x: 1, z: 2, seat: null, held: 'chai' })?.held).toBe('chai');
    expect(parseState({ x: 1, z: 2, seat: null, held: '<img>' })?.held).toBeNull();
    expect(parseState({ x: 1, z: 2, seat: null })?.held).toBeNull();
    expect(parseState({ x: 1, z: 2, seat: { anchor: 'hearth:0', since: 3 }, held: null })?.seat?.anchor).toBe('hearth:0');
    expect(parseState({ x: 1, z: 2, seat: { anchor: 'hearth:12', since: 3 }, held: null })?.seat).toBeNull();
  });
});
