import { describe, expect, it } from 'vitest';
import { LoungeWorld } from '../lounge-world';
import { layoutFor } from './destinations';
import { buildGrid, findPath, isFree, resolveMove } from './navigation';
import { still, step } from './motion';
import { answerSpot, sideAt } from './party-question';
import { bump, carried, gripAt, rideAt, surfaceAt } from './surfaces';
import { spotNear, topDownRooms, within } from './top-down';
import { topDown } from './top-down-rooms';
import { rollBall, scuttle, type Ball } from './top-down-play';
import { scenes } from '../top-down/scenes';

describe.each(topDownRooms)('%s, seen from above', (id) => {
  const { spots } = topDown[id];
  const zone = layoutFor(id);
  const door = { x: 0, z: 20.4 };

  it('keeps the tables and seats every room has', () => {
    const salon = layoutFor('salon');
    expect(zone.spots.map((spot) => spot.id)).toEqual(salon.spots.map((spot) => spot.id));
    expect(zone.spots.map((spot) => spot.seats.length)).toEqual([6, 4, 6, 5, 6, 4]);
    expect(zone.anchors.map((anchor) => anchor.id).sort()).toEqual(
      layoutFor('garden').anchors.map((anchor) => anchor.id).sort(),
    );
    // The server refuses anyone further out.
    expect([zone.bounds.minX, zone.bounds.maxX]).toEqual([-32, 32]);
    expect(zone.bounds.minZ).toBeGreaterThanOrEqual(-23);
    expect(zone.bounds.maxZ).toBeLessThanOrEqual(23);
  });

  it('has a clear way from the door to every place, seat and find', async () => {
    const plan = await scenes[id]();
    const grid = buildGrid(zone);
    expect(isFree(zone, door)).toBe(true);
    const goals = [
      ...spots.map((spot) => ({ name: spot.name, x: spot.x, z: spot.z, near: spot.reach })),
      ...zone.anchors.map((anchor) => ({ name: anchor.id, x: anchor.x, z: anchor.z, near: 0.8 })),
      ...plan.finds.map((find) => ({ name: `${find.art} ${find.x},${find.z}`, x: find.x, z: find.z, near: 1.3 })),
      { name: 'arcade', ...zone.arcade!, near: 0.8 },
      { name: 'guestbook', x: zone.guestbook.x!, z: zone.guestbook.z, near: 2.2 },
    ];
    for (const goal of goals) {
      const path = findPath(grid, door, goal);
      const end = path[path.length - 1];
      expect(end && Math.hypot(end.x - goal.x, end.z - goal.z), goal.name).toBeLessThan(goal.near);
    }
  });

  it('gives each place its own ground, so its button is never another place’s', () => {
    for (const spot of spots) expect(spotNear(spots, spot)?.id).toBe(spot.id);
    expect(new Set(spots.map((spot) => spot.name)).size).toBe(spots.length);
    // A button says what it does.
    for (const spot of spots) if (spot.action) expect(spot.action).toMatch(/^(Play|Mix|Toast|Dance|Pick|See)/);
  });

  it('keeps every find apart and on open ground', async () => {
    const plan = await scenes[id]();
    expect(plan.finds).toHaveLength(7);
    for (const find of plan.finds) {
      expect(isFree(zone, find, 0.1), `${find.art} ${find.x},${find.z}`).toBe(true);
      expect(plan.finds.filter((other) => Math.hypot(other.x - find.x, other.z - find.z) < 6)).toHaveLength(1);
    }
  });
});

describe('floors that change how you move', () => {
  const fair = layoutFor('fair');
  const lodge = layoutFor('lodge');
  const glide = (grip: number) => {
    let motion = still();
    for (let i = 0; i < 90; i += 1) motion = step(motion, { x: 1, z: 0 }, 1 / 60, undefined, grip);
    let far = 0;
    for (let i = 0; i < 90; i += 1) {
      motion = step(motion, { x: 0, z: 0 }, 1 / 60, undefined, grip);
      far += motion.velocity.x / 60;
    }
    return far;
  };

  it('lets you slide on ice, less in a bumper car, and not on snow', () => {
    const ice = gripAt(lodge, { x: 22.6, z: 1 }, false);
    const rink = gripAt(fair, { x: 23, z: 1 }, false);
    expect(glide(1)).toBeLessThan(0.25);
    expect(glide(rink)).toBeGreaterThan(0.35);
    expect(glide(ice)).toBeGreaterThan(1);
    expect(glide(ice)).toBeGreaterThan(glide(rink));
    expect(gripAt(lodge, { x: 0, z: 8 }, false)).toBe(1);
    // A walk you tapped stops near the tap.
    expect(glide(gripAt(lodge, { x: 22.6, z: 1 }, true))).toBeLessThan(0.4);
  });

  it('carries whoever stands on the carousel, at the same distance from its middle', () => {
    const at = { x: 2.6, z: 0.5 };
    const ride = rideAt(fair, at)!;
    const later = carried(ride, at, 5);
    expect(Math.hypot(later.x - ride.x, later.z - ride.z)).toBeCloseTo(2.6, 5);
    expect(Math.hypot(later.x - at.x, later.z - at.z)).toBeGreaterThan(1);
    expect(isFree(fair, later)).toBe(true);
    // Slower than walking pace at the rim, so other devices believe it.
    for (const s of fair.surfaces!) if (s.kind === 'ride') expect(s.r * s.speed).toBeLessThan(3.2);
    expect(surfaceAt(fair, { x: 6, z: 0.5 })).toBeNull();
  });

  it('bounces two bumper cars apart, and no faster than people can run', () => {
    expect(bump({ x: 20, z: 0 }, [{ x: 24, z: 0 }])).toBeNull();
    const push = bump({ x: 20, z: 0 }, [{ x: 21, z: 0 }])!;
    expect(push.x).toBeLessThan(-3);
    expect(Math.hypot(push.x, push.z)).toBeLessThanOrEqual(3.4);
  });
});

describe('the things that move', () => {
  const beach = layoutFor('beach');
  const start: Ball = { x: 9.4, z: 13.4, vx: 0, vz: 0, roll: 0 };
  const run = (ball: Ball, people: { x: number; z: number }[], steps: number) => {
    let next = ball;
    for (let i = 0; i < steps; i += 1) next = rollBall(next, i < 3 ? people : [], beach, 1 / 60);
    return next;
  };

  it('sends the ball away from whoever walks into it, and lets it come to rest', () => {
    const kicked = run(start, [{ x: 8.9, z: 13.4 }], 20);
    expect(kicked.x).toBeGreaterThan(start.x + 0.8);
    const rested = run(kicked, [], 600);
    expect([rested.vx, rested.vz]).toEqual([0, 0]);
    expect(isFree(beach, rested, 0.4)).toBe(true);
  });

  it('keeps the ball out of everything solid however it is kicked', () => {
    for (let turn = 0; turn < 24; turn += 1) {
      const angle = (turn / 24) * Math.PI * 2;
      let ball: Ball = { ...start, vx: Math.cos(angle) * 14, vz: Math.sin(angle) * 14 };
      for (let i = 0; i < 240; i += 1) {
        ball = rollBall(ball, [], beach, 1 / 30);
        expect(isFree(beach, ball, 0.4)).toBe(true);
      }
    }
  });

  it('keeps a puck on the ice and a parked car in its rink', () => {
    const lodge = layoutFor('lodge');
    const ice = lodge.surfaces!.find((s) => s.kind === 'ice')!;
    if (ice.kind !== 'ice') throw new Error('no ice');
    for (let turn = 0; turn < 16; turn += 1) {
      const angle = (turn / 16) * Math.PI * 2;
      let puck: Ball = { x: 22.6, z: 1, vx: Math.cos(angle) * 14, vz: Math.sin(angle) * 14, roll: 0 };
      for (let i = 0; i < 300; i += 1) puck = rollBall(puck, [], lodge, 1 / 60, { radius: 0.4, drag: 0.35, kick: 6, inside: ice.points });
      expect(within(ice.points, puck.x, puck.z), `${turn}`).toBe(true);
    }
  });

  it('has a crab run from your feet and go home afterwards', () => {
    const home = { x: -11.8, z: 15.8 };
    const you = { x: -12.4, z: 15.8 };
    let crab = { ...home };
    for (let i = 0; i < 40; i += 1) crab = scuttle(crab, home, [you], 0, 1 / 30);
    expect(crab.x).toBeGreaterThan(home.x + 1.2);
    for (let i = 0; i < 300; i += 1) crab = scuttle(crab, home, [], 0, 1 / 30);
    expect(Math.hypot(crab.x - home.x, crab.z - home.z)).toBeLessThan(1.6);
  });

  it('never lets anything push a person off the map', () => {
    for (const id of topDownRooms) {
      const zone = layoutFor(id);
      for (const at of [{ x: -31.9, z: -21.9 }, { x: 31.9, z: 22.9 }]) {
        const free = resolveMove(zone, at);
        expect(free.x).toBeGreaterThanOrEqual(zone.bounds.minX);
        expect(free.z).toBeLessThanOrEqual(zone.bounds.maxZ);
      }
    }
  });
});

describe('riding with others', () => {
  const people = ['mira', 'ravi'].map((id) => ({ id, name: id, avatar: 0, frame: null }));
  const at = (id: string) => {
    const world = new LoungeWorld(layoutFor('fair'));
    world.setProfile(people.find((person) => person.id === id)!);
    world.setPeople(people, false);
    return world;
  };
  /** Both watch each other for a while, as over a network. */
  const pass = (mira: LoungeWorld, ravi: LoungeWorld, from: number, seconds: number, calm = false) => {
    for (let frame = 1; frame <= seconds * 60; frame++) {
      const now = from + (frame * 1000) / 60;
      mira.tick(now, 1 / 60, calm);
      ravi.tick(now, 1 / 60, false);
      if (frame % 6) continue;
      mira.receive('ravi', ravi.presenceState(), now);
      ravi.receive('mira', mira.presenceState(), now);
    }
    return from + seconds * 1000;
  };
  const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  const rim = { x: 3.6, z: 0.5 };

  it('tells the others now and then where the carousel has taken you, and draws you there', () => {
    const [mira, ravi] = [at('mira'), at('ravi')];
    mira.walkTo(rim, true);
    ravi.walkTo({ x: 0, z: 12 }, true);
    const said = new Set<string>();
    let now = 1000;
    for (let second = 0; second < 24; second++) {
      now = pass(mira, ravi, now, 1);
      const { x, z } = mira.presenceState();
      said.add([x, z].join());
      // Whoever decides who hears you knows about where you are.
      if (second > 1) expect(apart(mira.standing, mira.position)).toBeLessThan(2.2);
      const seen = ravi.people(now).find((person) => person.id === 'mira');
      if (second > 1 && seen) expect(apart(seen, mira.position)).toBeLessThan(0.5);
    }
    expect(said.size).toBeGreaterThan(3);
    expect(said.size).toBeLessThan(9);
  });

  it('hears a rider where the ride has brought them', () => {
    const [mira, ravi] = [at('mira'), at('ravi')];
    ravi.receive('mira', { x: 3.6, z: 0.5, seat: null, held: null }, 1000);
    // On the ground by the far side, out of earshot of where Mira stepped on.
    ravi.walkTo({ x: -5.6, z: 0.5 }, true);
    ravi.tick(1016, 1 / 60, false);
    const ride = rideAt(layoutFor('fair'), rim)!;
    const say = (now: number) => ravi.hear({ id: String(now), userId: 'mira', body: 'hello', at: now } as never, now);
    expect(say(1100)).toBe(false);
    expect(say(1000 + (Math.PI / ride.speed) * 1000)).toBe(true);
    expect(mira.selfId).toBe('mira');
  });

  it('stands riders still for a viewer who asked for less motion, whenever they arrived', () => {
    const ravi = at('ravi');
    ravi.receive('mira', { ...rim, seat: null, held: null }, 1000);
    const seen = (now: number) => ravi.people(now).find((person) => person.id === 'mira')!;
    ravi.tick(5000, 1 / 60, true);
    expect(apart(seen(5000), rim)).toBeLessThan(0.01);
    ravi.tick(5016, 1 / 60, false);
    expect(apart(seen(5016), rim)).toBeGreaterThan(0.5);
  });

  it('walks you all the way off a ride to a place just beside it', () => {
    const mira = at('mira');
    mira.walkTo({ x: 0, z: 3.6 }, true);
    const beside = { x: 0, z: 5.2 };
    expect(rideAt(mira.zone, beside)).toBeNull();
    mira.walkTo(beside, false);
    for (let frame = 1; frame < 60 * 8; frame++) mira.tick(1000 + (frame * 1000) / 60, 1 / 60, false);
    expect(rideAt(mira.zone, mira.position)).toBeNull();
    expect(apart(mira.position, beside)).toBeLessThan(0.6);
  });

  it('never sends an answer onto a ride, which would carry it to the other side', () => {
    const zone = layoutFor('fair');
    const others: { x: number; z: number }[] = [];
    for (let guest = 0; guest < 24; guest++) {
      const side = guest % 2 ? 1 : 0;
      const spot = answerSpot(zone, side, { x: 0, z: 19 }, others, 'guest-' + guest);
      if (!spot) continue;
      expect(rideAt(zone, spot)).toBeNull();
      expect(sideAt(spot)).toBe(side);
      others.push(spot);
    }
    expect(others.length).toBeGreaterThan(20);
  });
});
