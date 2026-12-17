import { z } from 'zod';
import type { components } from './generated/schema';
import { cardSchema } from './card-schema';

type Wire = components['schemas'];

const readingStyleGate = z.enum(['classic', 'fun']);

const savedReadingGate = z.object({
  match_id: z.string().uuid(),
  room_id: z.string().uuid(),
  created_at: z.number().finite().nonnegative(),
  status: z.enum(['complete', 'generating', 'incomplete', 'unavailable']),
  question: z.string().max(400),
  cards: z.array(cardSchema).max(3),
  can_resume: z.boolean(),
  reading_style: readingStyleGate.default('classic'),
  original_reading_style: readingStyleGate.nullish(),
});

export function mapSavedReading(wire: Wire['SavedReadingView']) {
  const parsed = savedReadingGate.parse(wire);
  if (parsed.status === 'complete' && !wire.reading)
    throw new Error('The saved reading is incomplete. Please try again.');
  return {
    matchId: parsed.match_id,
    roomId: parsed.room_id,
    createdAt: parsed.created_at,
    status: parsed.status,
    question: parsed.question,
    cards: parsed.cards,
    reading: wire.reading,
    canResume: parsed.can_resume,
    readingStyle: parsed.reading_style,
    originalReadingStyle: parsed.original_reading_style ?? parsed.reading_style,
  };
}

const readingProgressGate = z.object({
  stage: z.enum(['preparing', 'matching', 'writing', 'retrying', 'checking', 'saving']),
  provider: z.enum(['Gemini', 'Groq', 'Cloudflare']).nullable().optional(),
  attempt: z.number().int().min(0).max(12),
  max_attempts: z.number().int().min(1).max(12),
  started_at: z.number().finite().nonnegative(),
  updated_at: z.number().finite().nonnegative(),
  estimated_percent: z.number().int().min(1).max(99),
  estimated_seconds_remaining: z.number().int().positive().nullable().optional(),
  retry_detail: z.string().min(1).max(160).nullable().optional(),
});

function mapReadingProgress(wire: NonNullable<Wire['ReadingView']['progress']>) {
  const parsed = readingProgressGate.parse(wire);
  return {
    stage: parsed.stage,
    provider: parsed.provider ?? null,
    attempt: parsed.attempt,
    maxAttempts: parsed.max_attempts,
    startedAt: parsed.started_at,
    updatedAt: parsed.updated_at,
    estimatedPercent: parsed.estimated_percent,
    estimatedSecondsRemaining: parsed.estimated_seconds_remaining ?? null,
    ...(parsed.retry_detail ? { retryDetail: parsed.retry_detail } : {}),
  };
}

export function mapReading(wire: Wire['ReadingView']): ReadingView {
  const { progress, ...rest } = wire;
  return {
    ...rest,
    reading_style: readingStyleGate.parse(wire.reading_style ?? 'classic'),
    ...(progress ? { progress: mapReadingProgress(progress) } : {}),
  };
}

export type ReadingStyle = NonNullable<Wire['ReadingInput']['reading_style']>;
export type ReadingView = Omit<Wire['ReadingView'], 'progress'> & {
  progress?: ReturnType<typeof mapReadingProgress>;
};
export type SavedReading = ReturnType<typeof mapSavedReading>;
