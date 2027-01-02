import type { Readout } from '../arcade-kit/heads-up';
import type { Motion } from './motion';
import type { Reactions } from './reactions';
import { offer, type Game } from './rules';

const LOW_ROUNDS = 7;

function callFor({ p }: Game, touch: boolean) {
  if (p.reload) return 'Reloading';
  if (!p.mag && !p.reserve) return 'No ammo: buy more at the counter';
  if (p.mag < LOW_ROUNDS && p.reserve) return touch ? 'Reload' : 'Press R to reload';
  return '';
}

function offerFor(game: Game, touch: boolean): Readout['offer'] {
  const choice = offer(game);
  if (!choice) return undefined;
  const hold = touch ? 'Hold' : 'Hold E';
  if (choice.kind === 'repair')
    return { text: `${hold} to board up the ${choice.entry.name}`, can: true };
  if (choice.full) return { text: 'Ammo is full', can: false };
  return choice.can
    ? { text: `${hold} to refill ammo for ₹${choice.cost}`, can: true }
    : { text: `Ammo refill costs ₹${choice.cost}`, can: false };
}

/** Puts the state of the game into the words on screen. */
export function toReadout(
  game: Game,
  yaw: number,
  motion: Pick<Motion, 'aim' | 'spread'>,
  reactions: Pick<Reactions, 'blow' | 'hit' | 'news'>,
  touch: boolean,
): Readout {
  const { p } = game;
  const { blow, hit } = reactions;
  const standing = game.zombies.filter((zombie) => zombie.state !== 'dead').length;
  return {
    wave: game.wave ? `Wave ${game.wave}` : 'Get ready',
    left:
      game.phase === 'rest'
        ? `Next wave in ${Math.ceil(game.timer)}\u00a0s`
        : `${game.toSpawn + standing} left`,
    health: Math.max(0, p.hp),
    maxHealth: 100,
    breath: p.stam,
    purse: `₹${p.cash}`,
    gun: 'Rivet carbine',
    rounds: p.mag,
    reserve: p.reserve,
    aim: motion.aim > 0.5,
    spread: motion.spread(p),
    hit: hit && (hit.head ? 'head' : 'body'),
    // The picture itself reddens, so the edges of the screen stay clear.
    hurt: 0,
    blow: blow.strength,
    blowFrom: blow.bearing + yaw,
    offer: game.over ? undefined : offerFor(game, touch),
    news: reactions.news,
    call: game.over ? '' : callFor(game, touch),
  };
}
