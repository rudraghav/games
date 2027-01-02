import { HeartPlus, Layers3, Snowflake } from 'lucide-react';
import type { CardFace, CardPresentation } from './types';

type FlipKind = 'number' | 'modifier' | 'multiplier' | 'freeze' | 'flip-three' | 'second-chance';
const flipActions: Record<string, FlipKind> = {
  Freeze: 'freeze',
  'Flip Three': 'flip-three',
  'Second Chance': 'second-chance',
};
export function isFlipSevenCard(card: CardPresentation) {
  return (
    card.suit === '✦' &&
    /^(n-\d+-\d+|plus-\d+|times-2|freeze-\d+|three-\d+|chance-\d+)$/.test(card.id)
  );
}
function flipKind(card: CardPresentation): FlipKind {
  if (flipActions[card.value]) return flipActions[card.value];
  if (/^\+\d+$/.test(card.value)) return 'modifier';
  if (/^[×x]\d+$/.test(card.value)) return 'multiplier';
  return 'number';
}
/** Flip 7 faces whose meaning is a symbol or one word at row size. */
const flipTips: Record<Exclude<FlipKind, 'number'>, (value: string) => string> = {
  modifier: (value) => `${value} points on top of your number cards`,
  multiplier: () => 'Doubles your number cards before bonuses',
  freeze: () => 'Freeze: ends that player’s round and banks their points',
  'flip-three': () => 'Flip Three: that player flips three cards; a repeated number busts them',
  'second-chance': () => 'Second Chance: saves that player from one repeated number',
};
/** A front card printed 3 over two fanned cards: "the target flips three cards". */
function FlipThreeMark() {
  return (
    <svg className="flip-three-mark" viewBox="0 0 48 48" aria-hidden="true">
      <rect x="4" y="13" width="19" height="27" rx="3" transform="rotate(-17 13.5 26.5)" />
      <rect x="25" y="13" width="19" height="27" rx="3" transform="rotate(17 34.5 26.5)" />
      <rect x="13" y="7" width="22" height="32" rx="3.5" />
      <text x="24" y="31.5" textAnchor="middle">
        3
      </text>
    </svg>
  );
}
function FlipGlyph({ kind, index }: { kind: FlipKind; index?: boolean }) {
  if (kind === 'freeze') return <Snowflake />;
  if (kind === 'second-chance') return <HeartPlus />;
  // Never a bare "3" in the corner: it would read as the number card 3 when scanning for duplicates.
  return index ? <Layers3 /> : <FlipThreeMark />;
}
function FlipFace({ card }: { card: CardPresentation }) {
  const kind = flipKind(card);
  const action = kind === 'freeze' || kind === 'flip-three' || kind === 'second-chance';
  const value = kind === 'multiplier' ? '×2' : card.value;
  const caption =
    kind === 'modifier' ? 'points' : kind === 'multiplier' ? 'double' : action ? card.value : null;
  return (
    <>
      <span className="flip-index" aria-hidden="true">
        {action ? <FlipGlyph kind={kind} index /> : value}
      </span>
      <span className="flip-face" aria-hidden="true">
        {action ? <FlipGlyph kind={kind} /> : <strong data-chars={value.length}>{value}</strong>}
      </span>
      {caption ? (
        <span className="flip-caption" aria-hidden="true">
          {caption}
        </span>
      ) : null}
    </>
  );
}

export const flipFace: CardFace = {
  Face: FlipFace,
  attributes(card) {
    const kind = flipKind(card);
    return {
      'data-flip-kind': kind,
      'data-tip': kind === 'number' ? undefined : flipTips[kind](card.value),
    };
  },
};
