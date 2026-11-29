import type { ActionOption, Card, TwentyNineDetails, TwentyNineLastDeal } from '@games/api-client';

/** Pure presentation helpers for the 29 table. Nothing here decides a rule. */

export const SUIT_ORDER = ['♠', '♥', '♦', '♣'] as const;
export const SUIT_NAMES: Record<string, string> = {
  '♠': 'Spades',
  '♥': 'Hearts',
  '♦': 'Diamonds',
  '♣': 'Clubs',
};
/** Within a suit, high to low (the server's own order). */
export const RANK_ORDER = ['J', '9', 'A', '10', 'K', 'Q', '8', '7'] as const;
export const CARD_POINTS: Record<string, number> = { J: 3, '9': 2, A: 1, '10': 1 };

export const suitName = (suit: string | null | undefined) => (suit ? SUIT_NAMES[suit] : '') || '';
/** "Follow hearts": the suit as it reads inside a sentence. */
export const suitWord = (suit: string | null | undefined) => suitName(suit).toLowerCase();
/** The card points a card carries: J 3, 9 2, A 1, 10 1, the rest 0. */
export const cardPoints = (card: Pick<Card, 'value'>) => CARD_POINTS[card.value] ?? 0;

/** Suits ♠ ♥ ♦ ♣ (red and black alternate), then 29 rank within each: J 9 A 10 K Q 8 7. */
export function sortHand<T extends Pick<Card, 'suit' | 'value'>>(cards: readonly T[]): T[] {
  const rank = (card: T) => {
    const at = RANK_ORDER.indexOf(card.value as (typeof RANK_ORDER)[number]);
    return at < 0 ? RANK_ORDER.length : at;
  };
  const suit = (card: T) => {
    const at = SUIT_ORDER.indexOf(card.suit as (typeof SUIT_ORDER)[number]);
    return at < 0 ? SUIT_ORDER.length : at;
  };
  return [...cards].sort((a, b) => suit(a) - suit(b) || rank(a) - rank(b));
}

export const handPoints = (cards: readonly Pick<Card, 'value'>[]) =>
  cards.reduce((sum, card) => sum + cardPoints(card), 0);

/** The offered bid's legal range, or null when no bid is offered. */
export function bidRange(actions: readonly ActionOption[]) {
  const bid = actions.find((option) => option.value.type === 'bid');
  if (!bid) return null;
  const min = bid.minimum ?? 16;
  const max = bid.maximum ?? 28;
  return min <= max ? { option: bid, min, max } : null;
}

/** A chosen amount kept inside the offered range; anything else falls back to the minimum. */
export function clampBid(amount: number | null | undefined, min: number, max: number) {
  if (amount == null || !Number.isInteger(amount)) return min;
  return Math.min(max, Math.max(min, amount));
}

/** The bid action the server offered, with this amount filled in. */
export const bidAction = (option: ActionOption, amount: number) => ({
  ...option.value,
  amount,
});

export function teamOf(data: Pick<TwentyNineDetails, 'teams'>, id: string | null | undefined) {
  if (!id) return null;
  const index = data.teams.findIndex((team) => team.includes(id));
  return index === 0 || index === 1 ? index : null;
}

export type SeatPosition = 'bottom' | 'left' | 'top' | 'right';
/**
 * Where each player sits around the carpet: the viewer at the bottom, the partner
 * opposite, and play going clockwise (bottom, left, top, right). A watcher with no
 * seat sees seat 1 at the bottom.
 */
export function seatPositions(order: readonly string[], selfId: string) {
  const own = Math.max(0, order.indexOf(selfId));
  const positions: SeatPosition[] = ['bottom', 'left', 'top', 'right'];
  return new Map(
    order.map((id, index) => [id, positions[(index - own + order.length) % order.length]]),
  );
}

export type CardState = { id: string; playable: boolean; reason: string };

/**
 * Which cards in the viewer's hand can be played now, and why the others cannot,
 * from the offered `play` actions only. The reason names the rule in words so it is
 * readable without hover ("Follow hearts").
 */
export function cardStates(
  hand: readonly Card[],
  actions: readonly ActionOption[],
  data: Pick<TwentyNineDetails, 'trick' | 'mustTrump' | 'trumpSuit'>,
  selfId: string,
): CardState[] {
  const plays = new Set(
    actions.filter((option) => option.value.type === 'play').map((option) => option.value.card),
  );
  const led = data.trick[0]?.card.suit;
  return hand.map((card) => {
    if (plays.has(card.id)) return { id: card.id, playable: true, reason: '' };
    let reason = '';
    if (!plays.size) reason = '';
    else if (led && hand.some((item) => item.suit === led && plays.has(item.id)))
      reason = `Follow ${suitWord(led)}`;
    else if (data.mustTrump === selfId && data.trumpSuit)
      reason = `You asked for the trump: play ${suitWord(data.trumpSuit)}`;
    else reason = 'Not playable now';
    return { id: card.id, playable: false, reason };
  });
}

/** One sentence for the rule that dims cards, shown once under the hand. */
export function handRule(states: readonly CardState[]) {
  const reasons = [...new Set(states.filter((s) => !s.playable && s.reason).map((s) => s.reason))];
  return reasons.length === 1 ? reasons[0] : '';
}

const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0');
export { signed as signedPoints };

/** "Pair: −4" or "Pair: +4" when a declared pair moved the target. */
export function pairLine(pair: TwentyNineDetails['pair']) {
  if (!pair || pair.change === 0) return pair ? 'Pair: no change' : '';
  return `Pair: ${signed(pair.change)}`;
}

/**
 * The deal summary in words, from the saved `last_deal`. `side` names a team from
 * the viewer's seat ("Your team", "The opponents", or the two names for a watcher).
 */
export function dealSummary(
  last: TwentyNineLastDeal,
  side: (team: 0 | 1) => string,
  name: (id: string) => string,
) {
  if (last.result === 'all_passed')
    return {
      title: 'Everyone passed',
      lines: ['Nobody bid, so the next dealer dealt again. No game points change.'],
    };
  const team = last.team ?? 0;
  const took = last.points[team];
  const target = last.target ?? last.bid ?? 0;
  const bidder = last.bidder ? name(last.bidder) : side(team);
  const targetText =
    last.bid !== null && target !== last.bid ? `${target} (bid ${last.bid})` : `${target}`;
  if (last.result === 'annulled')
    return {
      title: 'The deal does not count',
      lines: [
        'Nobody asked for the trump in seven tricks, so no game points change.',
        `${bidder} bid ${last.bid}.`,
      ],
    };
  const made = last.result === 'made';
  const by = Math.abs(took - target);
  return {
    title: made ? `${side(team)} made the bid` : `${side(team)} missed the bid`,
    lines: [
      `${bidder} bid ${last.bid}. Target ${targetText}; the bidders took ${took} of 28 points${
        made ? (by ? `, ${by} over` : ', exactly') : `, ${by} short`
      }.`,
      `${side(team)}: ${signed(last.change)} game point.`,
    ],
  };
}

/** The bids so far as short lines: "Ada 17", "Ben passed". */
export function bidLines(bids: TwentyNineDetails['bids'], name: (id: string) => string) {
  return bids.map((bid) =>
    bid.amount === null ? `${name(bid.player)} passed` : `${name(bid.player)} bid ${bid.amount}`,
  );
}
