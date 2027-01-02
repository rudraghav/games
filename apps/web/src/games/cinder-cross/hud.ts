import { compassArrow } from '../arcade-kit/angles';
import type { Readout } from '../arcade-kit/heads-up';
import { distance } from './geometry';
import { ammo, guns, maxHealth, offer } from './loadout';
import type { Player, World } from './model';

const metres = (a: Player, b: { x: number; z: number }) => `${Math.ceil(distance(a, b))} m`;
const arrowTo = (p: Player, { x, z }: { x: number; z: number }) =>
  compassArrow(Math.atan2(x - p.x, p.z - z) - p.yaw);

function offerFor(w: World, p: Player, touch: boolean): Readout['offer'] {
  const action = offer(w, p);
  if (!action) return undefined;
  const short = action.cost - p.cash;
  if (short > 0) return { text: `${action.title} · Need ${short} more scrap`, can: false };
  const price = action.cost ? `  /  ${action.cost} scrap` : '';
  return { text: `${touch ? '' : 'E  ·  '}${action.title}${price}`, can: true };
}

/** The one thing worth saying now, most urgent first. */
function callFor(w: World, p: Player) {
  const down = w.players.find((q) => !q.hp && q !== p);
  if (!p.hp) return p.revive ? 'Being revived…' : 'Down · waiting for help';
  if (down)
    return down.revive
      ? 'Reviving…'
      : `${arrowTo(p, down)}  Get close to revive · ${metres(p, down)}`;
  if (p.reload) return 'Reloading…';
  if (p.forge)
    return p.forge > 0 ? `Forging · ${Math.ceil(p.forge)}s` : 'Collect your weapon at the bus';
  if (p.hitmark > 0 && p.head) return 'Headshot';
  const last = w.remaining > 0 && w.remaining <= 2 && w.zombies.find((b) => b.hp);
  return last ? `${arrowTo(p, last)}  ${metres(p, last)}` : '';
}

const partner = (p: Player, q: Player, bot: boolean) =>
  `${bot ? 'Mira' : `P${q.id + 1}`}  ${q.hp ? `${Math.ceil(q.hp)} HP` : 'Down'}  ·  ${metres(p, q)}`;

/** Puts one player's view of the world into the words on screen. */
export function toReadout(
  w: World,
  seat: number,
  { aim, bot, touch }: { aim: boolean; bot: boolean; touch: boolean },
): Readout {
  const p = w.players[seat];
  return {
    wave: `Round ${w.round}`,
    left: w.rest ? `Next wave in ${Math.ceil(w.rest)}` : `${w.remaining} left`,
    health: p.hp,
    maxHealth: maxHealth(p),
    purse: `${p.cash} scrap  ·  ${p.kills} ${p.kills === 1 ? 'kill' : 'kills'}`,
    gun: (p.upgraded && p.gun !== 'pistol' ? 'Forged ' : '') + guns[p.gun].name,
    rounds: ammo(p),
    reserve: p.gun === 'pistol' ? '∞' : p.reserve,
    aim,
    hit: p.hitmark > 0 ? (p.head ? 'head' : 'body') : undefined,
    hurt: p.hit * 1.65 + Math.max(0, 0.35 - p.hp / 100),
    blow: p.hit * 3,
    blowFrom: p.lastHitYaw - p.yaw,
    offer: offerFor(w, p, touch),
    call: callFor(w, p),
    party: w.players
      .filter((q) => q !== p)
      .map((q) => partner(p, q, bot))
      .join('    '),
  };
}
