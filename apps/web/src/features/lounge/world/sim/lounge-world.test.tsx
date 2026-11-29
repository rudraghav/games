import { describe, expect, it } from 'vitest';
import { games } from '@games/api-client/catalog';
import { declutter } from './declutter';
import { salon, tableAt } from './layout';
import { BODY_RADIUS, buildGrid, findPath, isFree, resolveMove } from './navigation';
import {
  CHAT_LIMIT,
  EARSHOT,
  PresenceThrottle,
  RemoteTrack,
  cleanChat,
  parseWire,
  withinEarshot,
} from './presence';
import { chooseDpr, dprLevels } from './quality';
import { createSimulation, stepSimulation } from './walkers';
import { LoungeWorld } from './world';

const grid = buildGrid(salon);

describe('salon layout', () => {
  it('seats every table with a real game and no more seats than the game allows', () => {
    for (const table of salon.tables) {
      const game = games.find((entry) => entry.id === table.gameId);
      expect(game, table.gameId).toBeDefined();
      expect(table.seats.length).toBeLessThanOrEqual(game!.maxPlayers);
      expect(table.seats.length).toBeGreaterThanOrEqual(game!.minPlayers);
      for (const seat of table.seats) expect(isFree(salon, seat)).toBe(true);
    }
  });

  it('finds the table under a point on its rug', () => {
    expect(tableAt(salon, { x: -12, z: -5 })?.gameId).toBe('uno');
    expect(tableAt(salon, { x: -12 + 3, z: -5 - 3 })?.gameId).toBe('uno');
    expect(tableAt(salon, { x: -6, z: 0.5 })).toBeNull();
  });
});

describe('collision', () => {
  it('keeps a body outside a table and slides it round the edge', () => {
    const table = salon.tables[0];
    const moved = resolveMove(salon, { x: table.x + 0.2, z: table.z });
    expect(Math.hypot(moved.x - table.x, moved.z - table.z)).toBeGreaterThanOrEqual(1.15 + BODY_RADIUS - 1e-9);
  });

  it('keeps a body inside the walls and out of a diwan', () => {
    const outside = resolveMove(salon, { x: -40, z: 40 });
    expect(outside.x).toBeGreaterThanOrEqual(salon.bounds.minX + BODY_RADIUS);
    expect(outside.z).toBeLessThanOrEqual(salon.bounds.maxZ - BODY_RADIUS);
    const diwan = salon.diwans[0];
    expect(isFree(salon, resolveMove(salon, { x: diwan.x, z: diwan.z }))).toBe(true);
  });
});

describe('paths', () => {
  it('walks between rows around the furniture without crossing a table', () => {
    const from = { x: -16.5, z: -9 };
    const to = { x: 16, z: 9.5 };
    const path = findPath(grid, from, to);
    expect(path.length).toBeGreaterThan(0);
    expect(path[path.length - 1]).toEqual(to);
    let previous = from;
    for (const point of path) {
      const steps = Math.ceil(Math.hypot(point.x - previous.x, point.z - previous.z) / 0.1);
      for (let step = 0; step <= steps; step += 1) {
        const t = step / Math.max(1, steps);
        const sample = { x: previous.x + (point.x - previous.x) * t, z: previous.z + (point.z - previous.z) * t };
        for (const table of salon.tables) {
          expect(Math.hypot(sample.x - table.x, sample.z - table.z)).toBeGreaterThan(1.15);
        }
      }
      previous = point;
    }
  });

  it('ends at the nearest free spot when the target is inside furniture', () => {
    const table = salon.tables[1];
    const path = findPath(grid, salon.spawn, { x: table.x, z: table.z });
    expect(isFree(salon, path[path.length - 1])).toBe(true);
  });
});

describe('simulated people', () => {
  it('moves the same way for the same seed and differently for another', () => {
    const a = createSimulation(salon, 7, 49, grid);
    const b = createSimulation(salon, 7, 49, grid);
    const c = createSimulation(salon, 8, 49, grid);
    for (let step = 0; step < 600; step += 1) {
      stepSimulation(a);
      stepSimulation(b);
      stepSimulation(c);
    }
    expect(a.walkers.map((w) => [w.name, w.x, w.z, w.state])).toEqual(b.walkers.map((w) => [w.name, w.x, w.z, w.state]));
    expect(a.walkers.map((w) => w.x)).not.toEqual(c.walkers.map((w) => w.x));
  });

  it('never stands inside furniture, sits only on free seats and gives everyone a distinct name', () => {
    const sim = createSimulation(salon, 3, 49, grid);
    expect(new Set(sim.walkers.map((walker) => walker.name)).size).toBe(49);
    let sat = 0;
    for (let step = 0; step < 1800; step += 1) {
      stepSimulation(sim);
      if (step % 30) continue;
      for (const walker of sim.walkers) {
        for (const table of salon.tables) {
          expect(Math.hypot(walker.x - table.x, walker.z - table.z)).toBeGreaterThan(1.15);
        }
        if (walker.state === 'sitting') sat += 1;
      }
      const holders = [...sim.seats.values()];
      expect(new Set(holders).size).toBe(holders.length);
    }
    expect(sat).toBeGreaterThan(0);
  });
});

describe('presence', () => {
  it('sends at most ten positions a second, only on movement, with a heartbeat when still', () => {
    const throttle = new PresenceThrottle();
    let sent = 0;
    for (let ms = 0; ms <= 1000; ms += 16) {
      if (throttle.offer({ x: ms / 100, z: 0 }, ms)) sent += 1;
    }
    expect(sent).toBeLessThanOrEqual(11);
    expect(sent).toBeGreaterThanOrEqual(9);
    const still = new PresenceThrottle();
    expect(still.offer({ x: 1, z: 1 }, 0)).not.toBeNull();
    expect(still.offer({ x: 1, z: 1 }, 500)).toBeNull();
    expect(still.offer({ x: 1, z: 1 }, 2100)).not.toBeNull();
    // The last step of a walk always goes out once the interval allows.
    expect(still.offer({ x: 2, z: 1 }, 2150)).toBeNull();
    expect(still.offer({ x: 2, z: 1 }, 2210)).toEqual({ x: 2, z: 1 });
  });

  it('draws a remote person between their last two positions, a little in the past', () => {
    const track = new RemoteTrack(100);
    track.push({ x: 0, z: 0 }, 1000);
    track.push({ x: 10, z: 0 }, 1100);
    expect(track.sample(1150)).toEqual({ x: 5, z: 0 });
    expect(track.sample(900)).toEqual({ x: 0, z: 0 });
    expect(track.sample(5000)).toEqual({ x: 10, z: 0 });
    track.push({ x: 99, z: 0 }, 1050);
    expect(track.latest).toEqual({ t: 1100, x: 10, z: 0 });
  });

  it('shows a bubble only within earshot and never from someone muted or blocked', () => {
    expect(withinEarshot({ x: 0, z: 0 }, { x: EARSHOT, z: 0 })).toBe(true);
    expect(withinEarshot({ x: 0, z: 0 }, { x: EARSHOT, z: 0.1 })).toBe(false);
    const world = new LoungeWorld({ seed: 1, crowd: 0, identity: { id: 'me', name: 'Me', avatar: 0, frame: null } });
    const near = { x: world.self.x - 2, z: world.self.z };
    const far = { x: world.self.x - EARSHOT - 1, z: world.self.z };
    expect(world.hear('a', 'hi', near, 0)).toBe(true);
    expect(world.hear('b', 'hi', far, 0)).toBe(false);
    world.mute('c', true);
    expect(world.hear('c', 'hi', near, 0)).toBe(false);
    world.block('d', true);
    expect(world.hear('d', 'hi', near, 0)).toBe(false);
    expect([...world.bubbles.keys()]).toEqual(['a']);
  });

  it('accepts only well-formed plain-text messages', () => {
    expect(cleanChat(' <b>hi</b>\n\tthere ')).toBe('<b>hi</b> there');
    expect(cleanChat('x'.repeat(200))).toHaveLength(CHAT_LIMIT);
    expect(parseWire({ type: 'chat', id: 'a', text: '   ', at: { x: 0, z: 0 } })).toBeNull();
    expect(parseWire({ type: 'state', who: { id: 'a', name: 'A', avatar: 3 }, at: { x: 'no', z: 0 } })).toBeNull();
    expect(parseWire({ type: 'state', who: { id: 'a', name: 'A', avatar: 11, frame: 1 }, at: { x: 1, z: 2 } })).toEqual({
      type: 'state',
      who: { id: 'a', name: 'A', avatar: 3, frame: null },
      at: { x: 1, z: 2 },
      live: { camera: false, mic: false },
    });
    // Camera and mic come only as real booleans.
    expect(parseWire({ type: 'hello', who: { id: 'a', name: 'A', avatar: 0 }, at: { x: 0, z: 0 }, live: { camera: 'yes', mic: true } })).toMatchObject({
      live: { camera: false, mic: true },
    });
  });
});

describe('name tags', () => {
  it('shows the most important tags first, skips overlaps and respects the cap', () => {
    const shown = declutter(
      [
        { id: 'far', x: 100, y: 100, width: 60, height: 20, priority: 5 },
        { id: 'you', x: 100, y: 100, width: 60, height: 20, priority: 0 },
        { id: 'beside', x: 200, y: 100, width: 60, height: 20, priority: 2 },
        { id: 'other', x: 300, y: 100, width: 60, height: 20, priority: 3 },
      ],
      2,
    );
    expect([...shown]).toEqual(['you', 'beside']);
  });
});

describe('resolution on slow devices', () => {
  it('steps the pixel ratio down once two seconds average under 45 fps, never below 1', () => {
    expect(dprLevels(3)).toEqual([3, 1.5, 1]);
    expect(dprLevels(1)).toEqual([1]);
    expect(chooseDpr([60, 58], 2, 2)).toBe(2);
    expect(chooseDpr([40], 2, 2)).toBe(2);
    expect(chooseDpr([40, 44], 2, 2)).toBe(1.5);
    expect(chooseDpr([20, 20], 1.5, 2)).toBe(1);
    expect(chooseDpr([5, 5], 1, 2)).toBe(1);
  });
});
