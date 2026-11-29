import { isStandardJoker, standardJokerInk, type StandardDeck } from '@games/ui';

/**
 * The salon's standard deck: one mapping from a card to its face file. Faces are the
 * owner's art (second salon pack, `cards/standard/<suit>-<rank>.png`, 400×560), built
 * into WebP by `scripts/prepare_game_art.mjs`. Another deck with the same file names is a
 * file swap and a rebuild, with no code change. The face is a picture only: the card's
 * accessible name and the large index the card prints on small tables stay as they are.
 */
export const SALON_FACES = '/game-art/persian-salon-v1/cards/standard';

const suits: Record<string, string> = {
  '♠': 'spades',
  '♥': 'hearts',
  '♦': 'diamonds',
  '♣': 'clubs',
};
const ranks = new Set(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']);

/** The face file (without folder or extension) for a card, or null if the deck has none. */
export function salonFaceFile(card: Parameters<StandardDeck['asset']>[0]): string | null {
  if (isStandardJoker(card)) return `joker-${standardJokerInk(card)}`;
  const suit = suits[card.suit];
  return suit && ranks.has(card.value) ? `${suit}-${card.value.toLowerCase()}` : null;
}

export const salonStandardDeck: StandardDeck = {
  asset: (card) => {
    const file = salonFaceFile(card);
    return file ? `${SALON_FACES}/${file}.webp` : null;
  },
  width: 400,
  height: 560,
};
