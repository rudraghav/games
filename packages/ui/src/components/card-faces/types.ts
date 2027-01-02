import type { ComponentType } from 'react';
import type { StandardDeck } from '../StandardDeck';

export interface CardPresentation {
  id: string;
  label: string;
  value: string;
  color: string;
  subtitle: string;
  suit: string;
  colors?: readonly string[];
  effect?: string;
  setName?: string | null;
  setSize?: number | null;
  rentLadder?: readonly number[];
  set_name?: string | null;
  set_size?: number | null;
  rent_ladder?: readonly number[];
}
/**
 * Face families. `flip` is Flip 7 (numbers, score modifiers and action cards);
 * Flip 7 cards passed as `shedding` are recognised by their printed ✦ suit.
 */
export type CardFamily = 'standard' | 'shedding' | 'property' | 'grid' | 'flip';

/** What one family prints on the shared card frame. Only ever asked about a face-up card. */
export interface CardFace {
  Face: ComponentType<{ card: CardPresentation; deck: StandardDeck }>;
  /** Attributes the family's styles and tooltip read from the frame. */
  attributes?(
    card: CardPresentation,
    context: { deck: StandardDeck; compact: boolean },
  ): Record<string, string | undefined>;
  /** What the card is called when its printed label is not enough. */
  accessibleName?(card: CardPresentation): string;
}
