// The player's gun: firing, what a hit does, and reloading.
import { aimRay, ballDistance, pointAlong, shapes, wallDistance } from './ballistics';
import type { Vec3 } from './room';
import {
  EYE,
  GUN,
  emit,
  randomBetween,
  type Game,
  type Input,
  type Part,
  type Zombie,
} from './state';

/** Damage to the legs that makes a crawler, and recent damage that staggers. */
const CRIPPLE = 62;
const STAGGER = 62;

/**
 * Meant to let the head win when another part is hit this much sooner. It only helps a head that is
 * tested after that part, and shapes() lists the head first, so today the nearest part always wins.
 */
const HEAD_FAVOUR = 0.12;

type Hit = { t: number; part: Part; zombie: Zombie };

function hitOn(zombie: Zombie, origin: Vec3, dir: Vec3, wall: number) {
  let best: Hit | null = null;
  for (const { c, r, part } of shapes(zombie)) {
    const t = ballDistance(origin, dir, c, r);
    if (t >= wall) continue;
    if (!best || t < best.t || (part === 'head' && t < best.t + HEAD_FAVOUR)) {
      best = { t, part, zombie };
    }
  }
  return best;
}

function fire(game: Game) {
  const { p } = game;
  p.mag--;
  p.cool = GUN.gap;
  const loose = p.ads ? 0.004 : 0.016 + p.moving * 0.014;
  const origin: Vec3 = [p.x, EYE, p.z];
  const spreadX = randomBetween(game, -loose, loose);
  const spreadY = randomBetween(game, -loose, loose);
  const dir = aimRay(p, spreadX, spreadY);
  const wall = wallDistance(game.entries, origin, dir);

  const found: Hit[] = [];
  for (const zombie of game.zombies) {
    if (zombie.state === 'dead') continue;
    const hit = hitOn(zombie, origin, dir, wall);
    if (hit) found.push(hit);
  }
  found.sort((a, b) => a.t - b.t);
  const hits = found.slice(0, GUN.pierce);
  const spent = hits.length === GUN.pierce;
  emit(game, {
    type: 'shot',
    end: pointAlong(origin, dir, spent ? hits[GUN.pierce - 1].t : wall),
    wall: !spent && wall < 59,
    dir,
  });
  hits.forEach((hit, i) => {
    const damage = GUN.damage * (i ? 0.5 : 1);
    strike(game, hit.zombie, hit.part, damage, dir, pointAlong(origin, dir, hit.t));
  });
}

function strike(game: Game, zombie: Zombie, part: Part, base: number, dir: Vec3, at: Vec3) {
  const damage = base * (part === 'head' ? GUN.head : part === 'legs' ? GUN.legs : 1);
  zombie.hp -= damage;
  zombie.flinch = 1;
  zombie.flinchPart = part;
  zombie.pain += damage;
  game.p.cash += 4;
  if (part === 'legs') zombie.legs += damage;
  emit(game, { type: 'hit', id: zombie.id, part, at, dir });

  if (zombie.hp <= 0) {
    const from = zombie.state;
    zombie.state = 'dead';
    zombie.t = 0;
    zombie.from = from;
    zombie.fall = [dir[0], dir[2]];
    zombie.headless = part === 'head';
    game.kills++;
    if (part === 'head') game.heads++;
    game.p.cash += part === 'head' ? 45 : 25;
    emit(game, { type: 'kill', id: zombie.id, part, at, dir });
    return;
  }

  const inside =
    zombie.state !== 'climb' && zombie.state !== 'break' && zombie.state !== 'approach';
  if (zombie.legs > CRIPPLE && !zombie.crawl && inside) {
    zombie.crawl = true;
    zombie.speed = 0.85;
    emit(game, { type: 'legs', id: zombie.id, at });
  }
  if (zombie.pain > STAGGER && (zombie.state === 'hunt' || zombie.state === 'attack')) {
    zombie.pain = 0;
    zombie.state = 'stagger';
    zombie.t = 0;
    zombie.push = [dir[0], dir[2]];
  }
}

export function stepGun(game: Game, input: Input, dt: number) {
  const { p } = game;
  p.cool = Math.max(0, p.cool - dt);
  const freshPull = input.fire && !p.fireWas;
  const wantsReload = input.reload || (freshPull && !p.mag);
  if (p.reload) {
    p.reload = Math.max(0, p.reload - dt);
    if (!p.reload) {
      const rounds = Math.min(GUN.mag - p.mag, p.reserve);
      p.mag += rounds;
      p.reserve -= rounds;
      emit(game, { type: 'loaded' });
    }
  } else if (wantsReload && p.mag < GUN.mag && p.reserve > 0) {
    p.reload = GUN.reload;
    emit(game, { type: 'reload' });
  } else if (input.fire && !p.cool) {
    if (p.mag > 0) fire(game);
    else if (freshPull) emit(game, { type: 'dry' });
  }
  p.fireWas = !!input.fire;
}
