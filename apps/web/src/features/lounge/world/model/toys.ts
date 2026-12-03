/**
 * Drop-in toys (house-party plan B4): roll a die, flip a coin, draw a card.
 *
 * A toy travels as a chat bubble. You send only the command (`/roll`); the server draws the
 * result and sends it as the bubble (`/roll 4`, `/flip heads`, `/draw QH`), so nobody picks
 * their own number and nobody sees a result early. Receivers read the result from the body.
 *
 * The high-card duel: when someone within earshot draws a card, you get a short chance to
 * draw against them. Both cards are public, so each side works out who won the same way.
 */
export type Suit = 'S' | 'H' | 'D' | 'C';
export type Toy =
  | { kind: 'roll'; value: number }
  | { kind: 'flip'; side: 'heads' | 'tails' }
  | { kind: 'draw'; rank: string; suit: Suit };

/** The tray's toy buttons: the command each sends. Must match the server's `TOYS`. */
export const TOYS: readonly { command: '/roll' | '/flip' | '/draw'; label: string }[] = [
  { command: '/roll', label: 'Roll a die' },
  { command: '/flip', label: 'Flip a coin' },
  { command: '/draw', label: 'Draw a card' },
];

/**
 * A beat of suspense before a toy's result shows (the die is in the air), in milliseconds.
 * Your own tap shows the same words at once, while the server draws the result.
 */
export const TOY_REVEAL_MS = 500;

const PENDING: Record<Toy['kind'], string> = {
  roll: 'rolls a die…',
  flip: 'flips a coin…',
  draw: 'draws a card…',
};

/** What a toy's bubble says while its result is still in the air. */
export function toyPendingText(kind: Toy['kind']) {
  return PENDING[kind];
}

/** The toy a bare command starts (`/roll`), or null: what you send, before the server answers. */
export function toyCommand(body: string): Toy['kind'] | null {
  const command = body.trim().split(/\s+/)[0]?.toLowerCase();
  return command === '/roll' ? 'roll' : command === '/flip' ? 'flip' : command === '/draw' ? 'draw' : null;
}

/** Card ranks, lowest first; an ace is high. */
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;
const SUIT_SIGNS: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
const SUIT_NAMES: Record<Suit, string> = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };

/** How long a toy's bubble shows, and how long after a draw you can draw against it. */
export const TOY_MS = 10000;

/** The toy result a bubble carries, or null. Only the server's exact shapes count. */
export function toyOf(body: string): Toy | null {
  const roll = /^\/roll ([1-6])$/.exec(body);
  if (roll) return { kind: 'roll', value: Number(roll[1]) };
  const flip = /^\/flip (heads|tails)$/.exec(body);
  if (flip) return { kind: 'flip', side: flip[1] as 'heads' | 'tails' };
  const draw = /^\/draw (10|[2-9JQKA])([SHDC])$/.exec(body);
  if (draw) return { kind: 'draw', rank: draw[1], suit: draw[2] as Suit };
  return null;
}

/** A card as it reads at a glance: `Q♥`. */
export function cardLabel(card: { rank: string; suit: Suit }) {
  return `${card.rank}${SUIT_SIGNS[card.suit]}`;
}

/** A card as a screen reader says it: `Q of hearts`. */
export function cardSpoken(card: { rank: string; suit: Suit }) {
  return `${card.rank} of ${SUIT_NAMES[card.suit]}`;
}

/** What the bubble says over the person. */
export function toyText(toy: Toy): string {
  if (toy.kind === 'roll') return `rolls a die: ${toy.value}`;
  if (toy.kind === 'flip') return `flips a coin: ${toy.side}`;
  return `draws a card: ${cardLabel(toy)}`;
}

type Heard = Iterable<[string, { at: number; toy?: Toy | null }]>;
type Draw = Extract<Toy, { kind: 'draw' }>;

/**
 * Whom you can draw against now: the latest card someone else drew in the last `TOY_MS`,
 * unless you have drawn since. `bubbles` holds only what you heard (earshot, mute and block
 * already applied), keyed by who said it.
 */
export function duelWith(
  bubbles: Heard,
  selfId: string,
  now: number,
): { id: string; until: number } | null {
  let mine: { at: number; toy?: Toy | null } | null = null;
  let theirs: { id: string; at: number } | null = null;
  for (const [id, bubble] of bubbles) {
    if (id === selfId) mine = bubble;
    else if (
      bubble.toy?.kind === 'draw' &&
      now - bubble.at < TOY_MS &&
      (!theirs || bubble.at > theirs.at)
    )
      theirs = { id, at: bubble.at };
  }
  if (!theirs) return null;
  if (mine?.toy?.kind === 'draw' && mine.at >= theirs.at) return null;
  return { id: theirs.id, until: theirs.at + TOY_MS };
}

export type DuelOutcome = 'win' | 'lose' | 'tie';

/**
 * Your latest draw against the nearest-in-time card someone else drew within `TOY_MS` of it,
 * with who won (an ace is high; suits never break a tie). Null without such a pair.
 */
export function duelResult(
  bubbles: Heard,
  selfId: string,
): { id: string; at: number; mine: Draw; theirs: Draw; outcome: DuelOutcome } | null {
  const all = [...bubbles];
  const self = all.find(([id]) => id === selfId)?.[1];
  if (self?.toy?.kind !== 'draw') return null;
  const mine = self.toy;
  let best: { id: string; at: number; theirs: Draw } | null = null;
  for (const [id, bubble] of all) {
    if (id === selfId || bubble.toy?.kind !== 'draw') continue;
    const gap = Math.abs(bubble.at - self.at);
    if (gap >= TOY_MS) continue;
    if (!best || gap < Math.abs(best.at - self.at))
      best = { id, at: bubble.at, theirs: bubble.toy };
  }
  if (!best) return null;
  const difference =
    RANKS.indexOf(mine.rank as (typeof RANKS)[number]) -
    RANKS.indexOf(best.theirs.rank as (typeof RANKS)[number]);
  const outcome: DuelOutcome = difference > 0 ? 'win' : difference < 0 ? 'lose' : 'tie';
  return { ...best, mine, outcome };
}

/** The one line the duel ends with, for you. */
export function duelLine(name: string, result: { mine: Draw; theirs: Draw; outcome: DuelOutcome }) {
  const mine = cardLabel(result.mine);
  const theirs = cardLabel(result.theirs);
  if (result.outcome === 'win') return `Your ${mine} beats ${name}’s ${theirs}`;
  if (result.outcome === 'lose') return `${name}’s ${theirs} beats your ${mine}`;
  return `A tie: your ${mine} and ${name}’s ${theirs}`;
}
