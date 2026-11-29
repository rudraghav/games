'use client';
import { createContext, useContext, type ReactNode } from 'react';
import type { CardPresentation } from './PlayingCard';
import { standardCardArtSize, standardCardAsset } from '../lib/standard-card-art';

/**
 * Which printed faces the standard 52-card deck uses. A table theme may supply its own
 * deck (for example the Persian salon's); every `PlayingCard` of the standard family
 * inside the provider draws that deck's face. Only the picture changes: the card's
 * accessible name, its large index on small cards and every label stay as they are.
 * `asset` returns null for a card the deck cannot draw, which keeps the plain face.
 */
export type StandardDeck = {
  asset: (card: CardPresentation) => string | null;
  /** The face images' size; only the aspect ratio is used. */
  width: number;
  height: number;
};

export const defaultStandardDeck: StandardDeck = {
  asset: standardCardAsset,
  width: standardCardArtSize.width,
  height: standardCardArtSize.height,
};

const StandardDeckContext = createContext<StandardDeck>(defaultStandardDeck);

export function StandardDeckProvider({
  deck,
  children,
}: {
  deck: StandardDeck | null | undefined;
  children: ReactNode;
}) {
  return (
    <StandardDeckContext.Provider value={deck ?? defaultStandardDeck}>
      {children}
    </StandardDeckContext.Provider>
  );
}

export function useStandardDeck() {
  return useContext(StandardDeckContext);
}
