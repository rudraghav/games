import { z } from 'zod';
import type { components } from './generated/schema';

const index = z.number().int().min(0).max(2);
const statements = z.array(z.string()).length(3);
const tally = z.record(z.string(), z.number().int().nonnegative());

const revealSchema = z
  .object({
    number: z.number().int().min(1),
    spotlight: z.string().min(1),
    statements,
    lie: index,
    votes: z.record(z.string(), index.nullable()),
    voted: z.array(z.string()),
    correct: z.array(z.string()),
    fooled: z.array(z.string()),
    points: tally,
  })
  .strict();

/**
 * Two truths and a lie's personalized projection. Strict on purpose: a round
 * carries the spotlight's statements but never where the lie is, and nobody's
 * draft but the viewer's own; an unexpected key (a `lie` in a round, someone
 * else's draft) is refused rather than shown.
 */
const twoTruthsSchema = z
  .object({
    ready: z.array(z.string()).max(12),
    own: z.object({ statements, lie: index.nullable(), locked: z.boolean() }).strict().nullable(),
    round: z
      .object({
        number: z.number().int().min(1),
        total: z.number().int().min(1),
        spotlight: z.string().min(1),
        statements,
      })
      .strict()
      .nullable(),
    voted: z.array(z.string()),
    my_vote: index.nullable(),
    my_lie: index.nullable(),
    reveal: revealSchema.nullable(),
    reveals: z.array(revealSchema),
    scores: tally,
    correct_counts: tally,
    limits: z
      .object({
        statements: z.literal(3),
        min_length: z.number().int().positive(),
        max_length: z.number().int().positive(),
      })
      .strict(),
  })
  .strict();

export type TwoTruthsDetails = ReturnType<typeof twoTruthsDetails>;
export type TwoTruthsReveal = NonNullable<TwoTruthsDetails['reveal']>;

export function twoTruthsDetails(detail: components['schemas']['GameView']['detail']) {
  const data = twoTruthsSchema.parse(detail);
  return {
    ready: data.ready,
    own: data.own,
    round: data.round,
    voted: data.voted,
    myVote: data.my_vote,
    myLie: data.my_lie,
    reveal: data.reveal,
    reveals: data.reveals,
    scores: data.scores,
    correctCounts: data.correct_counts,
    limits: {
      statements: data.limits.statements,
      minLength: data.limits.min_length,
      maxLength: data.limits.max_length,
    },
  };
}
