import { describe, expect, it, vi } from 'vitest';
import { destinations } from '@/shared/lounge-path';
import { LoungeWorld } from '../lounge-world';
import { dancePose } from './dance-pose';
import { layoutFor } from './destinations';
import { partyScene } from './party-stage';
import { PEER_TIMEOUT_MS } from './presence';

const me = { id: 'self', name: 'Asha', avatar: 0, frame: null };
const guest = { id: 'guest', name: 'Jon', avatar: 2, frame: null };
const position = { x: 2.5, z: 0.5, held: 'chai' as const, seat: null };
const steps = ['sway', 'bounce', 'spin'] as const;

describe('party dance rendering', () => {
  it.each(steps)('keeps %s bounded, banked and seamless across the 16-beat loop', (step) => {
    for (let i = 0; i <= 16 * 12; i++) {
      const t = i / 12;
      const a = dancePose(step, t, false, false);
      const b = dancePose(step, t + 16, false, false);
      for (const key of ['side', 'lean', 'turn', 'rise', 'size'] as const)
        expect(a[key]).toBeCloseTo(b[key], 6);
      expect(Math.cos(a.ornament)).toBeCloseTo(Math.cos(b.ornament), 6);
      expect(Math.sin(a.ornament)).toBeCloseTo(Math.sin(b.ornament), 6);
      expect(Math.abs(a.side)).toBeLessThanOrEqual(0.125);
      expect(a.rise).toBeGreaterThanOrEqual(0);
      expect(a.rise).toBeLessThanOrEqual(0.24);
      expect(Math.abs(a.turn)).toBeLessThan(0.3);
      expect(Math.abs(a.lean)).toBeLessThan(0.22);
      const seated = dancePose(step, t, true, false);
      expect(Math.abs(seated.side) + seated.rise).toBe(0);
    }
  });

  it('alternates weight, lands on the beat and turns the ornament instead of flipping the face', () => {
    expect(dancePose('sway', 0.5, false, false).side).toBeGreaterThan(0.1);
    expect(dancePose('sway', 1.5, false, false).side).toBeLessThan(-0.1);
    expect(dancePose('bounce', 0.5, false, false).rise).toBeGreaterThan(0.2);
    expect(dancePose('bounce', 1, false, false).rise).toBe(0);
    const turn = (t: number) => dancePose('spin', t, false, false).ornament;
    expect(turn(0) - turn(2)).toBeCloseTo(2 * Math.PI);
  });

  it('holds the same static glints on reduced motion or a missing clock', () => {
    const still = { side: 0, rise: 0, turn: 0, lean: 0, ornament: 0.45, size: 1 };
    for (const step of steps) {
      for (const t of [0, 0.5, 2, 15.9]) expect(dancePose(step, t, false, true)).toEqual(still);
      expect(dancePose(step, NaN, false, false)).toEqual(still);
    }
  });

  it.each(destinations)(
    'keeps the %s map, hand, positions and labels still during a step',
    (zone) => {
      const world = new LoungeWorld(layoutFor(zone));
      world.setProfile(me);
      world.setPeople([guest], false);
      world.receive(guest.id, position, 0);
      const before = partyScene(world, 100, 60, false);
      const pose = world.presenceState();
      expect(world.danceStep(me.id)).toBeUndefined();
      const clock = vi.fn((now: number) => now / 500);
      world.setDancers(
        new Map([
          [me.id, 'bounce'],
          [guest.id, 'sway'],
        ]),
        clock,
      );
      expect(world.danceBeat(250)).toBe(0.5);
      expect(world.danceStep(me.id)).toBe('bounce');
      expect(world.danceStep(guest.id)).toBe('sway');
      expect(partyScene(world, 100, 60, false)).toEqual(before);
      expect(world.presenceState()).toEqual(pose);
      world.setDancers(new Map(), clock);
      expect(world.danceStep(me.id)).toBeUndefined();
      expect(world.danceBeat(3000)).toBe(0);
      expect(clock).toHaveBeenCalledTimes(1);
    },
  );

  it('removes steps for unknown, blocked, muted, expired and forgotten peers', () => {
    const world = new LoungeWorld();
    world.setProfile(me);
    world.setPeople([guest], false);
    world.receive(guest.id, position, 0);
    world.setDancers(
      new Map([
        [guest.id, 'spin'],
        ['unknown', 'sway'],
      ]),
      () => 1,
    );
    expect(world.danceStep('unknown')).toBeUndefined();
    for (const hidden of [world.blocked, world.muted]) {
      hidden.add(guest.id);
      expect(world.danceStep(guest.id)).toBeUndefined();
      hidden.clear();
    }
    expect(world.danceStep(guest.id)).toBe('spin');
    world.forget(guest.id);
    world.setPeople([guest], false);
    world.receive(guest.id, position, 10);
    expect(world.danceStep(guest.id)).toBeUndefined();
    world.setDancers(new Map([[guest.id, 'sway']]), () => 2);
    world.setPresenceKeys([]);
    world.tick(20 + PEER_TIMEOUT_MS, 0.02, false);
    world.receive(guest.id, position, 30 + PEER_TIMEOUT_MS);
    expect(world.danceStep(guest.id)).toBeUndefined();
  });
});
