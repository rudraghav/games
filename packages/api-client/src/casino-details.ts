import { z } from 'zod';
import { cardSchema as card } from './card-schema';
import { count, counts, type GameDetail } from './detail-schema';

export const pokerEvaluation = z.object({
  category: z.string(),
  comparison: z.array(z.number().int()),
  description: z.string(),
  // Absent from older saved hands.
  short: z.string().optional().catch(undefined),
  cards: z.array(card).length(5),
});
const insurance = z.object({
  stake: count,
  payout: count.nullable(),
  net: z.number().int().nullable(),
});
const blackjackHand = z.object({
  cards: z.array(card),
  bet: count,
  settlement: z
    .object({
      outcome: z.enum(['win', 'loss', 'push', 'blackjack']),
      reason: z.string(),
      payout: count,
      net: z.number().int(),
      natural: z.boolean(),
    })
    .nullable()
    .default(null),
});
const blackjack = z.object({
  dealer_hidden: z.boolean(),
  hand_index: count,
  active_hand_index: count.nullable().default(null),
  hands: z.array(blackjackHand),
  insurance: insurance.default({ stake: 0, payout: null, net: null }),
  settlements: z
    .record(
      z.string(),
      z.object({ hands: z.array(blackjackHand), insurance, net: z.number().int() }),
    )
    .default({}),
});
export function blackjackDetails(detail: GameDetail) {
  const data = blackjack.parse(detail);
  return {
    dealerHidden: data.dealer_hidden,
    activeHand: data.active_hand_index,
    hands: data.hands,
    insurance: data.insurance,
    settlements: data.settlements,
  };
}
const holdem = z.object({
  current_bet: count,
  pots: z.array(
    z.object({
      amount: count,
      winners: z.array(z.string()),
      eligible: z.array(z.string()).default([]),
      awards: counts.default({}),
      odd_chips: z.array(z.string()).default([]),
    }),
  ),
  refunds: counts.default({}),
  contributions: counts.default({}),
  live_pots: z
    .array(
      z.object({
        amount: count,
        contributors: z.array(z.string()),
        eligible: z.array(z.string()),
        refund_to: z.string().nullable(),
        all_in: z.array(z.string()).default([]).catch([]),
      }),
    )
    .default([]),
  hand_evaluations: z.record(z.string(), pokerEvaluation).default({}),
  settlement_reason: z.enum(['showdown', 'uncontested']).nullable().default(null),
});
export function holdemDetails(detail: GameDetail) {
  const data = holdem.parse(detail);
  return {
    currentBet: data.current_bet,
    pots: data.pots,
    refunds: data.refunds,
    contributions: data.contributions,
    livePots: data.live_pots,
    evaluations: data.hand_evaluations,
    settlementReason: data.settlement_reason,
  };
}
const skyjo = z.object({
  round: z.number().int().positive(),
  finisher: z.string().nullable(),
  remaining: z.array(z.string()).default([]),
  round_ledger: z
    .record(
      z.string(),
      z.object({
        grid_total: z.number().int(),
        removed_columns: count,
        multiplier: z.union([z.literal(1), z.literal(2)]),
        round_points: z.number().int(),
        total_points: z.number().int(),
      }),
    )
    .default({}),
});
export const skyjoDetails = (detail: GameDetail) => skyjo.parse(detail);

const rummyAnalysis = z.object({
  valid: z.boolean(),
  deadwood: count.max(80),
  raw_points: count.max(80),
  scoring_gate: z.boolean(),
  sequence_count: count,
  pure_sequence_count: count,
  melds: z.array(
    z.object({ cards: z.array(z.string()), kind: z.enum(['pure_sequence', 'sequence', 'set']) }),
  ),
  unmatched: z.array(z.string()),
});
const rummy = z.object({
  wild_rank: z.string(),
  analysis: rummyAnalysis.nullable().default(null),
  discard_analyses: z.record(z.string(), rummyAnalysis).default({}),
  drop_cost: count.default(20),
  finish_reason: z.string().nullable().default(null),
  settlements: z
    .record(
      z.string(),
      z.object({
        analysis: rummyAnalysis,
        penalty: count.nullable(),
        score: z.number().int(),
      }),
    )
    .default({}),
});
export const rummyDetails = (detail: GameDetail) => rummy.parse(detail);

const teenPatti = z.object({
  stake: count,
  blind: z.boolean(),
  seen: z.record(z.string(), z.boolean()).default({}),
  sideshow: z
    .object({ actor: z.string(), target: z.string(), cost: count })
    .nullable()
    .default(null),
  sideshow_target: z.string().nullable().default(null),
  sideshow_cost: count.nullable().default(null),
});
export const teenPattiDetails = (detail: GameDetail) => teenPatti.parse(detail);
