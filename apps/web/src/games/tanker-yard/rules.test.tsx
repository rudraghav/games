import { describe, expect, it } from 'vitest';
import {
  GUN,
  ROOM,
  RULES,
  blocked,
  createGame,
  flow,
  offer,
  shapes,
  step,
  waveHealth,
  waveSize,
  type Game,
  type GameEvent,
  type Input,
  type Part,
  type Zombie,
} from './rules';

const TICK = 1 / 60;
const still: Input = { yaw: 0, pitch: 0 };

function run(
  game: Game,
  seconds: number,
  input: Input | ((game: Game) => Input) = still,
  each?: (events: GameEvent[], game: Game) => void,
) {
  for (let i = 0; i < seconds * 60; i++) {
    const events = step(game, typeof input === 'function' ? input(game) : input, TICK);
    each?.(events, game);
    if (game.over) break;
  }
}

function aim(game: Game, zombie: Zombie, part: Part = 'head'): Input {
  const shape = shapes(zombie).find((candidate) => candidate.part === part);
  if (!shape) throw new Error(`No ${part} to aim at`);
  const x = shape.c[0] - game.p.x;
  const y = shape.c[1] - 1.6;
  const z = shape.c[2] - game.p.z;
  return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}

/** Put one zombie in a wave that has nothing left to spawn. */
function put(game: Game, changes: Partial<Zombie>) {
  game.phase = 'fight';
  game.wave = 1;
  game.toSpawn = 0;
  const zombie: Zombie = {
    id: 99,
    kind: 0,
    size: 1,
    x: 0,
    z: -2.5,
    y: 0,
    yaw: 0,
    hp: 85,
    max: 85,
    state: 'hunt',
    t: 0,
    speed: 1.1,
    entry: 'window',
    lane: 1,
    walk: 0,
    moving: 0,
    pain: 0,
    legs: 0,
    flinch: 0,
    crawl: false,
    headless: false,
    groanT: 99,
    ...changes,
  };
  game.zombies.push(zombie);
  return zombie;
}

const living = (game: Game) => game.zombies.filter((zombie) => zombie.state !== 'dead');
const count = (events: GameEvent[], type: GameEvent['type']) =>
  events.filter((event) => event.type === type).length;

describe('Tanker Yard rules', () => {
  it('gives a lone zombie about six seconds of work to break the front window', () => {
    const game = createGame();
    const zombie = put(game, { x: -0.85, z: -4.98, state: 'break' });
    Object.assign(game.p, { x: 3, z: 4.8, hp: 1e9 });
    let seconds = 0;
    while (game.entries[0].boards && seconds < 20) {
      step(game, still, TICK);
      seconds += TICK;
    }
    expect(seconds).toBeGreaterThan(4.5);
    expect(seconds).toBeLessThan(7);
    run(game, 3);
    expect(zombie.z, 'it climbed in').toBeGreaterThan(-4.28);
  });

  it('downs a healthy player in three hits, and heals in quiet time', () => {
    const game = createGame();
    put(game, { x: 0.2, z: -1.2, hp: 1e9 });
    let hits = 0;
    run(game, 20, still, (events) => {
      hits += count(events, 'hurt');
    });
    expect(hits).toBe(3);
    expect(game.over).toBe(true);

    const quiet = createGame();
    Object.assign(quiet.p, { hp: 20, hurtAt: 0 });
    run(quiet, 4);
    expect(quiet.p.hp).toBe(20);
    run(quiet, 5);
    expect(quiet.p.hp).toBe(100);
  });

  it('kills with a head shot in wave one but not with a body shot', () => {
    for (const part of ['head', 'body'] as const) {
      const game = createGame();
      const zombie = put(game, { x: 0.2, z: -3 });
      step(game, { ...aim(game, zombie, part), ads: true, fire: true }, TICK);
      expect(zombie.state === 'dead', part).toBe(part === 'head');
    }
  });

  it('stops shots at walls and furniture but not at openings', () => {
    const walled = createGame();
    const hidden = put(walled, { x: -3.4, z: -6, state: 'approach', speed: 0 });
    Object.assign(walled.p, { x: -3.4, z: 0 });
    step(walled, { ...aim(walled, hidden, 'body'), ads: true, fire: true }, TICK);
    expect(hidden.hp).toBe(85);

    const open = createGame();
    const seen = put(open, { x: 0, z: -6, state: 'approach', speed: 0 });
    open.p.x = 0;
    step(open, { ...aim(open, seen), ads: true, fire: true }, TICK);
    expect(seen.state).toBe('dead');
  });

  it('moves rounds when reloading and never invents them', () => {
    const game = createGame();
    Object.assign(game.p, { mag: 3, reserve: 10 });
    step(game, { ...still, reload: true }, TICK);
    run(game, GUN.reload + 0.1);
    expect([game.p.mag, game.p.reserve]).toEqual([13, 0]);
  });

  it('repairs boards and sells ammunition', () => {
    const broken = createGame();
    broken.entries[0].boards = 2;
    Object.assign(broken.p, { x: -0.85, z: -3.6 });
    run(broken, 2.4, { ...still, use: true });
    expect(broken.entries[0].boards).toBe(5);

    const shop = createGame();
    Object.assign(shop.p, { x: -2, z: -2.5, reserve: 0 });
    expect(offer(shop)).toMatchObject({ kind: 'ammo', can: false });
    shop.p.cash = 280;
    run(shop, 0.6, { ...still, use: true });
    expect([shop.p.reserve, shop.p.cash]).toEqual([GUN.reserve, 100]);
  });

  it('leads zombies round the island to reach you', () => {
    const game = createGame();
    const zombie = put(game, { x: 0, z: 0.4, hp: 1e9 });
    Object.assign(game.p, { x: 0, z: 3.2, hp: 1e9 });
    let inside = 0;
    run(game, 9, still, () => {
      if (blocked(zombie.x, zombie.z, 0.24)) inside++;
    });
    expect(inside).toBe(0);
    expect(Math.hypot(zombie.x - game.p.x, zombie.z - game.p.z)).toBeLessThan(1.4);
  });

  it('can reach the player from every open floor cell', () => {
    const steps = flow(0, 4.5);
    for (let x = ROOM.x0 + 0.4; x < ROOM.x1 - 0.3; x += 0.25) {
      for (let z = ROOM.z0 + 0.4; z < ROOM.z1 - 0.3; z += 0.25) {
        if (blocked(x, z, 0.5)) continue;
        const cell = Math.floor((x - ROOM.x0) / 0.25) + 32 * Math.floor((z - ROOM.z0) / 0.25);
        expect(steps[cell], `${x},${z}`).toBeLessThan(1e8);
      }
    }
  });

  it('makes a crawler by hurting the legs', () => {
    const game = createGame();
    const zombie = put(game, { x: 0.2, z: -3.2, hp: 500 });
    for (let i = 0; i < 60 && !zombie.crawl; i++) {
      step(game, { ...aim(game, zombie, 'legs'), ads: true, fire: true }, 1 / 20);
    }
    expect(zombie.crawl).toBe(true);
  });

  it('grows the waves, and lets a steady player clear them with a breather between', () => {
    expect(waveSize(2)).toBeGreaterThan(waveSize(1));
    expect(waveSize(8) - waveSize(7)).toBeGreaterThan(waveSize(2) - waveSize(1));
    expect(waveHealth(6)).toBeGreaterThan(waveHealth(1));

    const steady = (game: Game): Input => {
      const { p } = game;
      const distance = (zombie: Zombie) => Math.hypot(zombie.x - p.x, zombie.z - p.z);
      const targets = living(game).filter((zombie) => zombie.state !== 'approach');
      targets.sort((a, b) => distance(a) - distance(b));
      p.reserve = 96;
      if (!targets.length) return { ...still, reload: p.mag < 12 };
      const near = distance(targets[0]) < 2;
      return {
        ...aim(game, targets[0]),
        ads: !near,
        fire: Math.floor(game.time * 5) % 2 === 0,
        mz: near ? -1 : 0,
      };
    };
    const game = createGame({ seed: 5 });
    let cleared = 0;
    let rest = 0;
    let most = 0;
    run(game, 400, steady, (events) => {
      cleared += count(events, 'cleared');
      if (game.phase === 'rest') rest = Math.max(rest, game.timer);
      most = Math.max(most, living(game).length);
    });
    expect(cleared, `wave ${game.wave}`).toBeGreaterThanOrEqual(2);
    expect(rest).toBeGreaterThan(14);
    expect(rest).toBeLessThanOrEqual(RULES.rest);
    expect(most).toBeLessThanOrEqual(24);
  });

  it('never lets a number go bad, even in a long crowded fight', () => {
    const game = createGame({ seed: 77 });
    game.wave = 11;
    game.timer = 0;
    const spin = ({ time, p }: Game): Input => {
      // Healing caps health at 100, so top it up to last the whole fight.
      p.hp = 1e9;
      return { yaw: time, pitch: 0, mz: 1, sprint: true, fire: true, reload: p.mag === 0 };
    };
    run(game, 90, spin, () => {
      const bad = [...game.zombies, game.p].filter(
        (body) => !Number.isFinite(body.x + body.z + body.yaw),
      );
      expect(bad).toEqual([]);
    });
    expect(game.time).toBeGreaterThan(89);
    expect(living(game).length).toBeGreaterThan(10);
  });

  it('holds a wave only once its last zombie is down, even if that one came alone', () => {
    const game = createGame();
    Object.assign(game, { phase: 'fight', wave: 1, toSpawn: 1, spawnT: 0 });
    const events = step(game, still, TICK);
    expect(count(events, 'spawn')).toBe(1);
    expect(count(events, 'cleared')).toBe(0);
    game.zombies[0].state = 'dead';
    expect(count(step(game, still, TICK), 'cleared')).toBe(1);
  });
});
