import type { CardFace, CardPresentation } from './types';

/** The number games that share this face: Skyjo, Trio and 6 nimmt! */
type GridGame = 'skyjo' | 'trio' | 'six-nimmt';
function gridGame(card: CardPresentation): GridGame | undefined {
  if (card.subtitle === 'SKYJO' || card.id.startsWith('sky:')) return 'skyjo';
  if (card.id.startsWith('trio-')) return 'trio';
  if (card.id.startsWith('number-')) return 'six-nimmt';
  return undefined;
}
/** Skyjo prints -2/-1, 0, 1-4, 5-8 and 9-12 in five different colours. */
function skyjoBand(value: number) {
  return value < 0
    ? 'negative'
    : value === 0
      ? 'zero'
      : value < 5
        ? 'low'
        : value < 9
          ? 'middle'
          : 'high';
}
function GridFace({ card }: { card: CardPresentation }) {
  return (
    <span className="grid-card-value" data-chars={card.value.length}>
      {card.value}
    </span>
  );
}

export const gridFace: CardFace = {
  Face: GridFace,
  attributes(card) {
    const game = gridGame(card);
    const number = Number(card.value);
    return {
      'data-grid-game': game,
      'data-grid-band': game === 'skyjo' && Number.isFinite(number) ? skyjoBand(number) : undefined,
      'data-grid-number': game === 'trio' ? card.value : undefined,
    };
  },
};
