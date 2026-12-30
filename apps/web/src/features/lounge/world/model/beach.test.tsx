import { describe, expect, it } from 'vitest';
import { layoutFor } from './destinations';
import { beach, beachPlan } from './beach';
import { buildGrid, findPath, isFree } from './navigation';
import { spotNear, within } from './top-down';
import { rollBall, scuttle, type Ball } from './top-down-play';

const door = { x: 0, z: 20.4 };

describe('the beach house', () => {
  it('keeps the tables and seats every room has', () => {
    const salon = layoutFor('salon');
    expect(beach.spots.map((spot) => spot.id)).toEqual(salon.spots.map((spot) => spot.id));
    expect(beach.spots.map((spot) => spot.seats.length)).toEqual([6, 4, 6, 5, 6, 4]);
  });

  it('has a clear way from the pier to every place, table and find', () => {
    const grid = buildGrid(beach);
    const goals = [
      ...beachPlan.spots.map((spot) => ({ name: spot.name, x: spot.x, z: spot.z, near: spot.reach })),
      ...beach.spots.map((spot) => ({ name: spot.id, x: spot.x, z: spot.z, near: 4 })),
      ...beachPlan.finds.map((find) => ({ name: find.art, x: find.x, z: find.z, near: 1.3 })),
    ];
    expect(isFree(beach, door)).toBe(true);
    for (const goal of goals) {
      const path = findPath(grid, door, goal);
      const end = path[path.length - 1];
      expect(end && Math.hypot(end.x - goal.x, end.z - goal.z), goal.name).toBeLessThan(goal.near);
    }
  });

  it('gives each place its own ground, so its button is never another place’s', () => {
    for (const spot of beachPlan.spots) expect(spotNear(beachPlan.spots, spot)?.id).toBe(spot.id);
    expect(spotNear(beachPlan.spots, { x: -29, z: 12 })).toBeNull();
  });

  it('hides every find on dry land', () => {
    const land = beachPlan.coast;
    const pier = beachPlan.areas.filter((area) => area.ground === 'deck');
    for (const find of beachPlan.finds)
      expect(within(land, find.x, find.z) || pier.some((area) => within(area.points, find.x, find.z)), `${find.art} ${find.x},${find.z}`).toBe(true);
  });
});

describe('the things that move', () => {
  const still: Ball = { x: 9.4, z: 13.4, vx: 0, vz: 0, roll: 0 };
  const run = (ball: Ball, people: { x: number; z: number }[], steps: number) => {
    let next = ball;
    for (let i = 0; i < steps; i += 1) next = rollBall(next, i < 3 ? people : [], beach, 1 / 60);
    return next;
  };

  it('sends the ball away from whoever walks into it, and lets it come to rest', () => {
    const kicked = run(still, [{ x: 8.9, z: 13.4 }], 20);
    expect(kicked.x).toBeGreaterThan(still.x + 0.8);
    const rested = run(kicked, [], 600);
    expect([rested.vx, rested.vz]).toEqual([0, 0]);
    expect(isFree(beach, rested, 0.4)).toBe(true);
  });

  it('keeps the ball out of everything solid however it is kicked', () => {
    for (let turn = 0; turn < 24; turn += 1) {
      const angle = (turn / 24) * Math.PI * 2;
      let ball: Ball = { ...still, vx: Math.cos(angle) * 14, vz: Math.sin(angle) * 14 };
      for (let i = 0; i < 240; i += 1) {
        ball = rollBall(ball, [], beach, 1 / 30);
        expect(isFree(beach, ball, 0.4)).toBe(true);
      }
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
});
