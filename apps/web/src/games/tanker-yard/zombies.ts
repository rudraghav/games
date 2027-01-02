// What a zombie does each step: cross the yard, break in, climb through, hunt and strike.
import { downhill } from './paths';
import { clearWalk, settle, type Lane } from './room';
import {
  RULES,
  emit,
  random,
  randomBetween,
  type Game,
  type GameEntry,
  type Zombie,
} from './state';

const RADIUS = 0.27;
/** Zombies closer than this push each other apart. */
const ELBOW_ROOM = 0.62;
/** Space between zombies queueing for the same lane. */
const QUEUE_GAP = 0.75;

/** The way from a zombie to the player. */
type Sight = { dx: number; dz: number; distance: number };

function enter(zombie: Zombie, state: Zombie['state']) {
  zombie.state = state;
  zombie.t = 0;
}

/** Turn towards a direction by this share of the angle that is left. */
function turn(zombie: Zombie, dx: number, dz: number, share: number) {
  const off = Math.atan2(dx, dz) - zombie.yaw;
  const shortest = Math.atan2(Math.sin(off), Math.cos(off));
  zombie.yaw += shortest * Math.min(1, share);
}

/** Walk straight to a spot. True once it is there. */
function walkTo(zombie: Zombie, x: number, z: number, speed: number, dt: number) {
  const dx = x - zombie.x;
  const dz = z - zombie.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.03) {
    zombie.moving = 0;
    return true;
  }
  const stride = Math.min(distance, speed * dt);
  zombie.x += (dx / distance) * stride;
  zombie.z += (dz / distance) * stride;
  zombie.moving = speed;
  turn(zombie, dx, dz, dt * 7);
  return distance < 0.12;
}

function hurtPlayer(game: Game, zombie: Zombie, damage: number, grab: boolean) {
  const { p } = game;
  p.hp -= damage;
  p.hurtAt = game.time;
  if (grab) p.held = 0.85;
  emit(game, { type: 'hurt', from: [zombie.x, zombie.z], grab });
  if (p.hp <= 0) {
    p.hp = 0;
    game.over = true;
    emit(game, { type: 'over' });
  }
}

function approach(game: Game, zombie: Zombie, entry: GameEntry, lane: Lane, dt: number) {
  const ahead = game.zombies.filter(
    (other) =>
      other !== zombie &&
      other.entry === zombie.entry &&
      other.lane === zombie.lane &&
      (other.state === 'break' || other.state === 'climb'),
  ).length;
  const back = ahead * QUEUE_GAP;
  const sideways = entry.wall === 'side';
  const outX = sideways ? Math.sign(lane.ox - lane.ix) : 0;
  const outZ = sideways ? 0 : Math.sign(lane.oz - lane.iz);
  const arrived = walkTo(zombie, lane.ox + outX * back, lane.oz + outZ * back, zombie.speed, dt);
  if (arrived && !ahead) enter(zombie, 'break');
}

function breakIn(
  game: Game,
  zombie: Zombie,
  entry: GameEntry,
  lane: Lane,
  sight: Sight,
  dt: number,
) {
  zombie.moving = 0;
  turn(zombie, lane.ix - lane.ox, lane.iz - lane.oz, dt * 8);
  if (entry.boards > 0) {
    if (entry.hitT <= 0 && zombie.t > 0.5) {
      entry.hitT = RULES.board;
      entry.boards--;
      zombie.swing = game.time;
      emit(game, {
        type: 'board',
        entry: entry.id,
        left: entry.boards,
        at: [lane.ox, lane.oz],
      });
    }
    // It can also claw through the gaps at a player standing too close.
    if (sight.distance < 1.45 && zombie.t > 1.1) {
      zombie.t = 0;
      zombie.swing = game.time;
      hurtPlayer(game, zombie, 18, false);
    }
    return;
  }
  const laneBusy = game.zombies.some(
    (other) =>
      other !== zombie &&
      other.state === 'climb' &&
      other.entry === zombie.entry &&
      other.lane === zombie.lane,
  );
  if (!laneBusy && zombie.t > 0.3) enter(zombie, 'climb');
}

function climbThrough(zombie: Zombie, entry: GameEntry, lane: Lane, dt: number) {
  const fast = zombie.speed > 2;
  const overSill = fast ? 1 : 1.7;
  const throughDoor = fast ? 0.45 : 1;
  const progress = Math.min(1, zombie.t / (entry.sill ? overSill : throughDoor));
  zombie.x = lane.ox + (lane.ix - lane.ox) * progress;
  zombie.z = lane.oz + (lane.iz - lane.oz) * progress;
  zombie.y = entry.sill * 0.8 * Math.sin(Math.PI * Math.min(1, progress * 1.08));
  zombie.climb = entry.sill ? progress : 0;
  zombie.moving = entry.sill ? 0 : 1.2;
  turn(zombie, lane.ix - lane.ox, lane.iz - lane.oz, dt * 8);
  if (progress >= 1) {
    zombie.y = 0;
    zombie.climb = 0;
    enter(zombie, 'hunt');
  }
}

function stagger(zombie: Zombie, dt: number) {
  zombie.moving = 0;
  const force = Math.max(0, 1 - zombie.t / 0.35);
  if (zombie.push) {
    zombie.x += zombie.push[0] * force * 1.5 * dt;
    zombie.z += zombie.push[1] * force * 1.5 * dt;
  }
  settle(zombie, RADIUS);
  if (zombie.t > 0.55) enter(zombie, 'hunt');
}

function attack(game: Game, zombie: Zombie, sight: Sight, dt: number) {
  zombie.moving = 0;
  turn(zombie, sight.dx, sight.dz, dt * 7);
  if (!zombie.landed && zombie.t > 0.42) {
    zombie.landed = true;
    if (sight.distance < RULES.reach + 0.28) {
      const grab = random(game) < 0.35;
      hurtPlayer(game, zombie, 38, grab);
    } else {
      emit(game, { type: 'miss', id: zombie.id });
    }
  }
  if (zombie.t > 1.15) enter(zombie, 'hunt');
}

function huntSpeed(game: Game, zombie: Zombie) {
  // The last two of a wave hurry, so nobody waits for a straggler.
  const fewLeft =
    game.toSpawn === 0 &&
    game.zombies.filter((other) => other.state !== 'dead').length <= 2 &&
    game.wave > 1;
  const speed = fewLeft && !zombie.crawl ? Math.max(zombie.speed, 2.6) : zombie.speed;
  return speed * (1 - zombie.flinch * 0.55);
}

function hunt(game: Game, zombie: Zombie, field: Float32Array, sight: Sight, dt: number) {
  if (sight.distance < RULES.reach) {
    enter(zombie, 'attack');
    zombie.landed = false;
    emit(game, { type: 'lunge', id: zombie.id });
    return;
  }
  const speed = huntSpeed(game, zombie);
  let dirX = sight.dx / (sight.distance || 1);
  let dirZ = sight.dz / (sight.distance || 1);
  if (!clearWalk(zombie.x, zombie.z, game.p.x, game.p.z, RADIUS)) {
    [dirX, dirZ] = downhill(field, zombie.x, zombie.z);
  }
  for (const other of game.zombies) {
    if (other === zombie || other.state === 'dead' || other.y > 0.1) continue;
    const dx = zombie.x - other.x;
    const dz = zombie.z - other.z;
    const gap = Math.hypot(dx, dz);
    if (gap < ELBOW_ROOM && gap > 1e-4) {
      const shove = (ELBOW_ROOM - gap) * 2.3;
      dirX += (dx / gap) * shove;
      dirZ += (dz / gap) * shove;
    }
  }
  const length = Math.max(1, Math.hypot(dirX, dirZ));
  zombie.x += (dirX / length) * speed * dt;
  zombie.z += (dirZ / length) * speed * dt;
  zombie.moving = speed;
  turn(zombie, dirX, dirZ, dt * 6);
  settle(zombie, RADIUS);
}

/** Advance one zombie. The field holds the steps to the player from every floor cell. */
export function stepZombie(game: Game, zombie: Zombie, field: Float32Array, dt: number) {
  zombie.t += dt;
  zombie.flinch = Math.max(0, zombie.flinch - dt * 4.5);
  zombie.pain = Math.max(0, zombie.pain - dt * 22);
  zombie.walk += zombie.moving * dt;
  zombie.groanT -= dt;
  if (zombie.groanT < 0 && zombie.state !== 'dead') {
    zombie.groanT = randomBetween(game, 3, 9);
    emit(game, { type: 'groan', id: zombie.id });
  }
  if (zombie.state === 'dead') return;

  const entry = game.entries.find(({ id }) => id === zombie.entry);
  if (!entry) return;
  const lane = entry.lanes[zombie.lane];
  const dx = game.p.x - zombie.x;
  const dz = game.p.z - zombie.z;
  const sight: Sight = { dx, dz, distance: Math.hypot(dx, dz) };

  switch (zombie.state) {
    case 'approach':
      return approach(game, zombie, entry, lane, dt);
    case 'break':
      return breakIn(game, zombie, entry, lane, sight, dt);
    case 'climb':
      return climbThrough(zombie, entry, lane, dt);
    case 'stagger':
      return stagger(zombie, dt);
    case 'attack':
      return attack(game, zombie, sight, dt);
    case 'hunt':
      return hunt(game, zombie, field, sight, dt);
  }
}
