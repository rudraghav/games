import { describe, expect, it } from 'vitest';
import { LoungeWorld } from '../lounge-world';
import { BroadcastMotion } from './broadcast-motion';
import { salon } from './layout';
import { parseState, PresenceThrottle, RemoteTrack, type PresenceState } from './presence';

const still: PresenceState = { x: 0, z: 0, seat: null, held: null };
const east = { x: 3.2, z: 0 };

// Sixty seconds, four laps of a 12-unit square, 20 offers/s. Offset
// each walker's starting point and turn times, keeping a common clock.
function simulate(count: number) {
  const bins = new Array<number>(60).fill(0);
  let baseline = 0;
  for (let i = 0; i < count; i++) {
    const next = new BroadcastMotion();
    const old = new PresenceThrottle();
    next.sync(count);
    for (let j = 0; j < 1200; j++) {
      const tick = (j + i * 11) % 300;
      const d = -6 + (tick % 75) * 0.16;
      const [x, z, vx, vz] = [
        [d, -6, 3.2, 0],
        [6, d, 0, 3.2],
        [-d, 6, -3.2, 0],
        [-6, -d, 0, -3.2],
      ][Math.floor(tick / 75)];
      const state = { ...still, x, z, drift: { x: vx, z: vz } };
      if (old.offer(state, j * 50)) baseline += count;
      if (next.offer(state, j * 50)) bins[Math.floor(j / 20)] += count;
    }
  }
  return {
    baseline: baseline / 60,
    mean: bins.reduce((a, b) => a + b) / 60,
    peak: Math.max(...bins),
  };
}

describe('public lounge motion', () => {
  it('sends nothing solo, supplies the latest position to arrivals and flushes a stop once', () => {
    const pacing = new BroadcastMotion();
    pacing.sync(1);
    expect(pacing.offer(still, 0)).toBeNull();
    expect(pacing.offer({ ...still, x: 1, drift: east }, 500)).toBeNull();
    pacing.sync(2);
    const moved = { ...still, x: 2, drift: east };
    expect(pacing.offer(moved, 800)).toEqual(moved);
    expect(pacing.offer(moved, 999)).toBeNull();
    expect(pacing.offer(moved, 1000)).toEqual({ ...still, x: 2 });
    expect(pacing.offer(moved, 2000)).toBeNull();
    const seat = { ...moved, seat: { anchor: 'stand:1', since: 21 }, held: 'chai' as const };
    expect(pacing.offer(seat, 2100)).toEqual({ ...seat, drift: undefined });
    expect(pacing.offer(seat, 2400)).toBeNull();
    pacing.force();
    expect(pacing.offer(seat, 2500)?.seat).toEqual(seat.seat);
  });

  it('paces a moving crowd and counts both the sender and receivers', () => {
    const group = simulate(10);
    expect(group.baseline).toBe(500);
    expect(group.mean).toBeGreaterThan(60);
    expect(group.mean).toBeLessThan(75);
    expect(group.peak).toBeLessThanOrEqual(100);
    expect(simulate(1).mean).toBe(0);
  });

  it('accepts only finite, plausible motion from a standing walker', () => {
    expect(parseState({ ...still, drift: east })?.drift).toEqual(east);
    for (const drift of [null, { x: Infinity, z: 0 }, { x: 3, z: 3 }, { x: NaN, z: 0 }, 'east'])
      expect(parseState({ ...still, drift })).toEqual(still);
    expect(
      parseState({ ...still, drift: east, seat: { anchor: 'stand:1', since: 1 } })?.drift,
    ).toBeUndefined();
  });

  it('coasts only briefly and stops before walls and furniture', () => {
    const track = new RemoteTrack();
    track.push(still, 0, east);
    expect(track.sample(5000)?.x).toBeCloseTo(4.8);
    const nearWall = new RemoteTrack();
    nearWall.push({ x: salon.bounds.maxX - 1, z: 0 }, 0, east, { ...salon, obstacles: [] });
    expect(nearWall.sample(3000)?.x).toBeLessThan(salon.bounds.maxX - 0.3);
    const nearTable = new RemoteTrack();
    nearTable.push(still, 0, east, { ...salon, obstacles: [{ kind: 'circle', x: 2, z: 0, r: 1 }] });
    expect(nearTable.sample(3000)?.x).toBeLessThan(0.7);
  });

  it('retargets from the displayed point on late replies and settles on a stop', () => {
    const track = new RemoteTrack();
    track.push(still, 0);
    track.push({ x: 3, z: 0 }, 1800);
    expect(track.sample(1800)?.x).toBe(0);
    const mid = track.sample(2100)!;
    expect(mid.x).toBeGreaterThan(0);
    expect(mid.x).toBeLessThan(3);
    track.push({ x: 2, z: 0 }, 2100);
    expect(track.sample(2100)).toEqual(mid);
    track.push({ x: 3, z: 0 }, 2050, east);
    expect(track.sample(3000)).toEqual({ x: 2, z: 0 });
    expect(track.velocity(3000)).toEqual({ x: 0, z: 0 });
  });

  it('never lets visual prediction move an out-of-range message into earshot', () => {
    const world = new LoungeWorld({ ...salon, obstacles: [], spawn: { x: 0, z: 0 } });
    const me = { id: 'me', name: 'Asha', avatar: 0, frame: null };
    world.setProfile(me);
    world.setPeople([{ ...me, id: 'peer' }], false);
    const { x, z } = world.position;
    world.receive('peer', { ...still, x: x + 8, z, drift: { x: -3, z: 0 } }, 0);
    expect(world.hear({ userId: 'peer', body: 'Hello', sentAt: 900, id: 'hello' }, 900)).toBe(
      false,
    );
  });
});
