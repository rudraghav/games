import { isStandardJoker, standardJokerInk } from '../../lib/standard-card-art';
import type { StandardDeck } from '../StandardDeck';
import type { CardFace, CardPresentation } from './types';

const suitPaths: Record<string, string> = {
  '♠': 'M12 1.8C9.4 5.6 3.6 8.9 3.6 13.4c0 2.9 2.2 4.9 4.7 4.9 1.4 0 2.6-.6 3.2-1.5-.2 2-1 3.8-2.4 5.4h5.8c-1.4-1.6-2.2-3.4-2.4-5.4.6.9 1.8 1.5 3.2 1.5 2.5 0 4.7-2 4.7-4.9 0-4.5-5.8-7.8-8.4-11.6z',
  '♥': 'M12 21.4S2.8 15.6 2.8 9.1c0-3.2 2.4-5.6 5.3-5.6 1.7 0 3.1.8 3.9 2.1.8-1.3 2.2-2.1 3.9-2.1 2.9 0 5.3 2.4 5.3 5.6 0 6.5-9.2 12.3-9.2 12.3z',
  '♦': 'M12 1.8 20.2 12 12 22.2 3.8 12z',
  '♣': 'M12 2.2a4.6 4.6 0 0 0-4.3 6.3 4.6 4.6 0 1 0 2.9 7.6c-.3 2.1-1.1 4-2.5 5.7h7.8c-1.4-1.7-2.2-3.6-2.5-5.7a4.6 4.6 0 1 0 2.9-7.6A4.6 4.6 0 0 0 12 2.2z',
};
function SuitMark({ suit, className }: { suit: string; className?: string }) {
  const d = suitPaths[suit];
  if (!d) return <i className={className}>{suit}</i>;
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  );
}
function faceKind(card: CardPresentation) {
  return isStandardJoker(card) ? 'joker' : /^[JQK]$/.test(card.value) ? 'court' : 'pips';
}
function standardInk(card: CardPresentation) {
  if (isStandardJoker(card)) return standardJokerInk(card);
  return card.suit === '♥' || card.suit === '♦' || card.color === 'red' ? 'red' : 'black';
}
function StandardFace({ card, deck }: { card: CardPresentation; deck: StandardDeck }) {
  const artwork = deck.asset(card);
  if (!artwork) return <LegacyFace card={card} />;
  const face = faceKind(card);
  return (
    <>
      <svg
        className="standard-card-art"
        viewBox={`0 0 ${deck.width} ${deck.height}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
      >
        <image href={artwork} width={deck.width} height={deck.height} />
      </svg>
      {/* Small tables cannot read the printed 5-7px corner: a large index replaces it there. */}
      <span className="standard-index" aria-hidden="true">
        {face === 'joker' ? (
          <b>Joker</b>
        ) : (
          <>
            <b>{card.value}</b>
            <SuitMark suit={card.suit} />
          </>
        )}
      </span>
      {face === 'pips' ? <SuitMark suit={card.suit} className="standard-pip" /> : null}
    </>
  );
}
/** The plain face, for a card the deck has no artwork for. */
function LegacyFace({ card }: { card: CardPresentation }) {
  const value = card.value;
  return (
    <>
      <span className="card-corner">
        <b>{value}</b>
        <span>{card.suit}</span>
      </span>
      <span className="card-center" data-small={value.length > 2}>
        {card.suit || value}
      </span>
      <span className="card-corner card-corner--bottom">
        <b>{value}</b>
        <span>{card.suit}</span>
      </span>
    </>
  );
}

export const standardFace: CardFace = {
  Face: StandardFace,
  attributes: (card, { deck }): Record<string, string> =>
    deck.asset(card) ? { 'data-standard-face': faceKind(card), 'data-ink': standardInk(card) } : {},
};
