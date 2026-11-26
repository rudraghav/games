import { z } from 'zod';
import type { components } from './generated/schema';

const option = z.number().int().min(0).max(3);
const tally = z.record(z.string(), z.number().int().nonnegative());
const categoryKey = z.enum([
  'general_knowledge',
  'india',
  'movies_tv',
  'music',
  'sports',
  'science_nature',
  'geography',
  'food_drink',
]);

const revealSchema = z
  .object({
    number: z.number().int().min(1),
    id: z.string().min(1),
    correct: option,
    picks: z.record(z.string(), option.nullable()),
    answered: z.array(z.string()),
    first_correct: z.string().nullable(),
    points: tally,
    double: z.boolean(),
  })
  .strict();

/**
 * Quiz night's personalized projection. Strict on purpose: before a reveal the
 * view never carries the correct option or anyone else's pick, so an unexpected
 * key (a stray `answer` or `picks`) is refused rather than shown.
 */
const quizSchema = z
  .object({
    question: z
      .object({
        number: z.number().int().min(1),
        total: z.number().int().min(1),
        id: z.string().min(1),
        category: categoryKey,
        category_label: z.string().min(1),
        text: z.string().min(1),
        options: z.array(z.string().min(1)).length(4),
        double: z.boolean(),
      })
      .strict(),
    answered: z.array(z.string()),
    my_answer: option.nullable(),
    reveal: revealSchema.nullable(),
    scores: tally,
    correct_counts: tally,
    categories: z.array(categoryKey).min(1).max(8),
    scoring: z
      .object({
        answer_points: z.number().int().positive(),
        first_bonus: z.number().int().nonnegative(),
        final_multiplier: z.number().int().positive(),
      })
      .strict(),
  })
  .strict();

export type QuizCategory = z.infer<typeof categoryKey>;
export type QuizDetails = ReturnType<typeof quizDetails>;
export type QuizReveal = NonNullable<QuizDetails['reveal']>;

export function quizDetails(detail: components['schemas']['GameView']['detail']) {
  const data = quizSchema.parse(detail);
  return {
    question: {
      number: data.question.number,
      total: data.question.total,
      id: data.question.id,
      category: data.question.category,
      categoryLabel: data.question.category_label,
      text: data.question.text,
      options: data.question.options,
      double: data.question.double,
    },
    answered: data.answered,
    myAnswer: data.my_answer,
    reveal: data.reveal
      ? {
          number: data.reveal.number,
          id: data.reveal.id,
          correct: data.reveal.correct,
          picks: data.reveal.picks,
          answered: data.reveal.answered,
          firstCorrect: data.reveal.first_correct,
          points: data.reveal.points,
          double: data.reveal.double,
        }
      : null,
    scores: data.scores,
    correctCounts: data.correct_counts,
    categories: data.categories,
    scoring: {
      answerPoints: data.scoring.answer_points,
      firstBonus: data.scoring.first_bonus,
      finalMultiplier: data.scoring.final_multiplier,
    },
  };
}
