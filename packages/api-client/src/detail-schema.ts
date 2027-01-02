import { z } from 'zod';
import type { components } from './generated/schema';

/** A match's game-specific fields as the server sends them, before that game's parser checks them. */
export type GameDetail = components['schemas']['GameView']['detail'];

export const count = z.number().int().nonnegative();
/** Counts by name: usually one per player id. */
export const counts = z.record(z.string(), count);
