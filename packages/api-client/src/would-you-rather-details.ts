import { z } from 'zod';
import type { components } from './generated/schema';

const side = z.enum(['a', 'b']);
const points = z.record(z.string(), z.number().int().nonnegative());

/** The five decisions a seat can lock in: its side, then its guess of the majority. */
export const wouldRatherChoices = ['a:a', 'a:b', 'b:a', 'b:b', 'pass'] as const;
export type WouldRatherChoice = (typeof wouldRatherChoices)[number];
export type WouldRatherSide = z.infer<typeof side>;

/**
 * Would you rather's personalized projection (party mode `would-you-rather`).
 * Strict on purpose: while picks are being collected the view carries only who
 * has decided and the viewer's own choice, so an unexpected key (another seat's
 * pick, a tally) is refused rather than shown.
 */
const wouldRatherSchema = z
  .object({
    mode: z.literal('would-you-rather'),
    round: z.number().int().positive(),
    // Two rotations of 3 to 16 seats.
    rounds: z.number().int().min(6).max(32),
    spotlight: z.string().min(1),
    prompt: z.string().min(1),
    options: z.array(z.string().min(1)).length(2),
    submitted: z.array(z.string()).max(16),
    own_choice: z.enum(wouldRatherChoices).nullable(),
    sip_prompts: z.boolean(),
    result: z
      .object({
        choices: z.record(z.string(), z.enum(['a', 'b', 'pass'])),
        predictions: z.record(z.string(), side.nullable()),
        tallies: z
          .object({
            a: z.number().int().nonnegative(),
            b: z.number().int().nonnegative(),
            pass: z.number().int().nonnegative(),
          })
          .strict(),
        answer: side.nullable(),
        points,
      })
      .strict()
      .nullable(),
  })
  .strict();

export type WouldRatherDetails = ReturnType<typeof wouldRatherDetails>;
export type WouldRatherResult = NonNullable<WouldRatherDetails['result']>;

export function wouldRatherDetails(detail: components['schemas']['GameView']['detail']) {
  const data = wouldRatherSchema.parse(detail);
  return {
    mode: data.mode,
    round: data.round,
    rounds: data.rounds,
    spotlight: data.spotlight,
    prompt: data.prompt,
    options: data.options as [string, string],
    submitted: data.submitted,
    ownChoice: data.own_choice,
    sipPrompts: data.sip_prompts,
    result: data.result,
  };
}

/** The `pick` choice for a side and a guess, or a pass. */
export function wouldRatherChoice(
  pick: WouldRatherSide | 'pass',
  guess: WouldRatherSide | null,
): WouldRatherChoice | null {
  if (pick === 'pass') return 'pass';
  return guess ? (`${pick}:${guess}` as WouldRatherChoice) : null;
}

/** A locked choice read back as its side and guess. */
export function readWouldRatherChoice(choice: WouldRatherChoice) {
  if (choice === 'pass') return { pick: 'pass' as const, guess: null };
  const [pick, guess] = choice.split(':') as [WouldRatherSide, WouldRatherSide];
  return { pick, guess };
}
