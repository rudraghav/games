// The rules of Tanker Yard. Pure logic: no drawing, sound, clock or browser.
import { stepGun } from './gunplay';
import { flow } from './paths';
import { movePlayer, stepUse } from './player';
import { clamp } from './room';
import type { Game, GameEvent, Input } from './state';
import { stepWave } from './waves';
import { stepZombie } from './zombies';

export { aimRay, shapes, type Shape } from './ballistics';
export { flow } from './paths';
export { offer, type Offer } from './player';
export {
  BOXES,
  COUNTER,
  ENTRIES,
  ROOM,
  WALL,
  blocked,
  settle,
  type Box,
  type Entry,
  type EntryId,
  type EntryWall,
  type FloorPoint,
  type Lane,
  type Vec3,
} from './room';
export {
  GUN,
  RULES,
  createGame,
  type Game,
  type GameEntry,
  type GameEvent,
  type GameOptions,
  type Input,
  type Part,
  type Player,
  type Zombie,
  type ZombieState,
} from './state';
export { waveHealth, waveSize } from './waves';

/** Seconds between refreshes of the paths to the player. */
const FIELD_EVERY = 0.18;
/** Seconds a body stays on the floor. */
const BODY_STAYS = 9;

function freshField(game: Game, dt: number) {
  game.fieldT -= dt;
  if (game.field && game.fieldT > 0) return game.field;
  game.fieldT = FIELD_EVERY;
  game.field = flow(game.p.x, game.p.z);
  return game.field;
}

/** Advance the game by dt seconds and return what happened. */
export function step(game: Game, input: Input, dt: number): GameEvent[] {
  game.events = [];
  if (game.over) return game.events;
  const { p } = game;
  game.time += dt;
  p.yaw = input.yaw;
  p.pitch = clamp(input.pitch, -1.45, 1.45);
  p.held = Math.max(0, p.held - dt);

  movePlayer(game, input, dt);
  stepGun(game, input, dt);
  stepUse(game, input, dt);
  for (const entry of game.entries) entry.hitT = Math.max(0, entry.hitT - dt);
  stepWave(game, dt);

  const field = freshField(game, dt);
  for (const zombie of game.zombies) {
    stepZombie(game, zombie, field, dt);
    if (game.over) break;
  }
  game.zombies = game.zombies.filter((zombie) => zombie.state !== 'dead' || zombie.t < BODY_STAYS);
  return game.events;
}
