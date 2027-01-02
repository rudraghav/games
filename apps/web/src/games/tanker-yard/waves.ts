// Waves: how many zombies come, how tough and fast they are, and where they appear.
import type { EntryWall, FloorPoint, Lane } from './room';
import { RULES, emit, random, randomBetween, type Game, type Zombie } from './state';

export const waveSize = (wave: number) => Math.round(5 + 2.4 * wave + 0.28 * wave * wave);
export const waveHealth = (wave: number) => Math.round(85 * Math.pow(1.15, wave - 1));

export const livingCount = (game: Game) =>
  game.zombies.filter((zombie) => zombie.state !== 'dead').length;

/** Shamblers at first, joggers from wave 4, sprinters from wave 7. */
function pickSpeed(game: Game) {
  const { wave } = game;
  const roll = random(game);
  if (wave >= 7 && roll < Math.min(0.3, 0.06 * (wave - 6))) return 4.8;
  if (wave >= 4 && roll < Math.min(0.75, 0.2 * (wave - 3))) return randomBetween(game, 2.9, 3.4);
  return randomBetween(game, 0.95, 1.35) + Math.min(0.35, wave * 0.05);
}

/** The least crowded entry, with some luck. The kitchen hatch stays quiet in wave 1. */
function pickEntry(game: Game) {
  const choices = game.entries.map((entry) => {
    const outside = game.zombies.filter(
      (zombie) =>
        zombie.entry === entry.id &&
        (zombie.state === 'approach' || zombie.state === 'break' || zombie.state === 'climb'),
    ).length;
    const luck = random(game) * 1.4;
    const quiet = entry.id === 'hatch' && game.wave < 2 ? 9 : 0;
    return { entry, crowding: outside / entry.lanes.length + luck + quiet };
  });
  return choices.sort((a, b) => a.crowding - b.crowding)[0].entry;
}

function spawnPoint(wall: EntryWall, lane: Lane, far: number, aside: number): FloorPoint {
  if (wall === 'front') return [lane.ox + aside, lane.oz - far];
  if (wall === 'side') return [lane.ox + far, lane.oz + aside];
  return [lane.ox + aside, lane.oz + far];
}

// The order of the random calls here is part of what a seed means.
function spawn(game: Game) {
  const entry = pickEntry(game);
  const lane = Math.floor(random(game) * entry.lanes.length);
  const far = randomBetween(game, 5, 8);
  const aside = randomBetween(game, -1.8, 1.8);
  const [x, z] = spawnPoint(entry.wall, entry.lanes[lane], far, aside);
  const hp = waveHealth(game.wave);
  const zombie: Zombie = {
    id: game.nextId++,
    kind: Math.floor(random(game) * 4),
    size: randomBetween(game, 0.95, 1.06),
    x,
    z,
    y: 0,
    yaw: 0,
    hp,
    max: hp,
    state: 'approach',
    t: 0,
    speed: pickSpeed(game),
    entry: entry.id,
    lane,
    walk: random(game) * 6,
    moving: 0,
    pain: 0,
    legs: 0,
    flinch: 0,
    crawl: false,
    headless: false,
    groanT: randomBetween(game, 1, 6),
  };
  game.zombies.push(zombie);
  game.toSpawn--;
  emit(game, { type: 'spawn', id: zombie.id });
}

function startWave(game: Game) {
  game.phase = 'fight';
  game.wave++;
  game.toSpawn = waveSize(game.wave);
  game.spawnT = 0;
  game.mercyUsed = false;
  emit(game, { type: 'wave', wave: game.wave });
}

/** Waves, with a breather after each one and one short let-up when nearly dead. */
export function stepWave(game: Game, dt: number) {
  if (game.phase === 'rest') {
    game.timer -= dt;
    if (game.timer <= 0) startWave(game);
    return;
  }
  if (game.p.hp < 35 && !game.mercyUsed) {
    game.mercyUsed = true;
    game.mercy = 4;
  }
  game.mercy = Math.max(0, game.mercy - dt);
  game.spawnT -= dt;
  if (game.toSpawn > 0 && livingCount(game) < game.cap && game.spawnT <= 0 && !game.mercy) {
    spawn(game);
    game.spawnT = Math.max(0.45, 2.3 - game.wave * 0.14) * randomBetween(game, 0.7, 1.3);
  }
  if (!game.toSpawn && !livingCount(game)) {
    game.phase = 'rest';
    game.timer = RULES.rest;
    emit(game, { type: 'cleared', wave: game.wave });
  }
}
