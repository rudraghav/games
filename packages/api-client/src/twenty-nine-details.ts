import { z } from 'zod';
import type { components } from './generated/schema';
import { cardSchema } from './card-schema';

/** 29's suits, as the server writes them. */
export const twentyNineSuits = ['♠', '♥', '♦', '♣'] as const;
const suit = z.enum(twentyNineSuits);
const player = z.string().min(1);
const team = z.union([z.literal(0), z.literal(1)]);
const bidAmount = z.number().int().min(16).max(28);
const pair = z.tuple([z.number().int(), z.number().int()]);
const played = z.object({ player, card: cardSchema }).strict();
const trick = z
  .object({
    number: z.number().int().min(1).max(8),
    leader: player,
    cards: z.array(played).length(4),
    winner: player,
    points: z.number().int().min(0).max(28),
  })
  .strict();

/**
 * 29's personalized projection (backend/app/games/twenty_nine/README.md). Strict on
 * purpose: exactly the README's keys, so an unexpected field (another hand, the deck)
 * fails here instead of reaching the table. `concealed_trump` is the bidder's own
 * card and is null in every other view.
 */
const twentyNineSchema = z
  .object({
    deal: z.number().int().min(1),
    dealer: player,
    teams: z.tuple([z.tuple([player, player]), z.tuple([player, player])]),
    game_points: pair,
    match_target: z.union([z.literal(6), z.literal(3)]),
    settings: z.object({ short_match: z.boolean() }).strict(),
    bids: z.array(z.object({ player, amount: bidAmount.nullable() }).strict()),
    high_bid: z.object({ player, amount: bidAmount }).strict().nullable(),
    passed: z.array(player),
    bidder: player.nullable(),
    bid: bidAmount.nullable(),
    target: bidAmount.nullable(),
    trump_set_aside: z.boolean(),
    trump_revealed: z.boolean(),
    trump_suit: suit.nullable(),
    trump_card: cardSchema.nullable(),
    concealed_trump: cardSchema.nullable(),
    revealed_by: player.nullable(),
    revealed_in_trick: z.number().int().min(1).max(8).nullable(),
    must_trump: player.nullable(),
    leader: player.nullable(),
    trick: z.array(played).max(4),
    tricks: z.array(trick).max(8),
    last_trick: trick.nullable(),
    points: pair,
    pair: z
      .object({ player, team, change: z.number().int().min(-4).max(4) })
      .strict()
      .nullable(),
    last_deal: z
      .object({
        deal: z.number().int().min(1),
        result: z.enum(['made', 'failed', 'annulled', 'all_passed']),
        bidder: player.nullable(),
        bid: bidAmount.nullable(),
        target: bidAmount.nullable(),
        points: pair,
        team: team.nullable(),
        change: z.number().int().min(-1).max(1),
      })
      .strict()
      .nullable(),
  })
  .strict();

export type TwentyNineSuit = z.infer<typeof suit>;
export type TwentyNineDetails = ReturnType<typeof twentyNineDetails>;
export type TwentyNineTrick = z.infer<typeof trick>;
export type TwentyNineLastDeal = NonNullable<TwentyNineDetails['lastDeal']>;

export function twentyNineDetails(detail: components['schemas']['GameView']['detail']) {
  const data = twentyNineSchema.parse(detail);
  return {
    deal: data.deal,
    dealer: data.dealer,
    teams: data.teams,
    gamePoints: data.game_points,
    matchTarget: data.match_target,
    shortMatch: data.settings.short_match,
    bids: data.bids,
    highBid: data.high_bid,
    passed: data.passed,
    bidder: data.bidder,
    bid: data.bid,
    target: data.target,
    trumpSetAside: data.trump_set_aside,
    trumpRevealed: data.trump_revealed,
    trumpSuit: data.trump_suit,
    trumpCard: data.trump_card,
    concealedTrump: data.concealed_trump,
    revealedBy: data.revealed_by,
    revealedInTrick: data.revealed_in_trick,
    mustTrump: data.must_trump,
    leader: data.leader,
    trick: data.trick,
    tricks: data.tricks,
    lastTrick: data.last_trick,
    points: data.points,
    pair: data.pair,
    lastDeal: data.last_deal,
  };
}
