import { dealFace } from './deal';
import { flipFace } from './flip';
import { gridFace } from './grid';
import { standardFace } from './standard';
import type { CardFace, CardFamily } from './types';
import { unoFace } from './uno';

export { isFlipSevenCard } from './flip';
export type { CardFamily, CardPresentation } from './types';

/** One entry per card family: a new family adds its face here, never a check in PlayingCard. */
export const cardFaces: Record<CardFamily, CardFace> = {
  standard: standardFace,
  shedding: unoFace,
  property: dealFace,
  grid: gridFace,
  flip: flipFace,
};
