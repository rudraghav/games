import type { ComponentType } from 'react';
import { Ban, Layers, Shuffle, SkipForward } from 'lucide-react';
import type { CardFace, CardPresentation } from './types';

/** Four printed panels keep the plain Wild recognisable at hand and pile sizes. */
function WildMark({ size }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <g transform="rotate(12 16 16)" stroke="var(--face-ink)" strokeWidth="1.5">
        <path fill="var(--face-red)" d="M16 2a14 14 0 0 0-14 14h14Z" />
        <path fill="var(--face-yellow)" d="M16 2a14 14 0 0 1 14 14H16Z" />
        <path fill="var(--face-green)" d="M30 16a14 14 0 0 1-14 14V16Z" />
        <path fill="var(--face-blue)" d="M16 30A14 14 0 0 1 2 16h14Z" />
      </g>
    </svg>
  );
}
/** Uno's reverse: two parallel arrows pointing opposite ways. */
function ReverseMark(props: { size?: number }) {
  return (
    <svg
      className="shedding-reverse-mark"
      viewBox="0 0 24 24"
      width={props.size}
      height={props.size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 13.5 13.5 3.5M7.5 3.5h6v6" />
      <path d="M20.5 10.5 10.5 20.5M16.5 20.5h-6v-6" />
    </svg>
  );
}
const unoSymbols: Partial<Record<string, ComponentType<{ size?: number }>>> = {
  Skip: Ban,
  Reverse: ReverseMark,
  'Discard all': Layers,
  'Skip everyone': SkipForward,
  Wild: WildMark,
  'Reverse +4': ReverseMark,
  'Colour roulette': Shuffle,
};
/** A non-colour cue for every coloured card, so colours never rely on hue alone. */
const unoColourMarks: Record<string, string> = { red: 'R', yellow: 'Y', green: 'G', blue: 'B' };
function unoName(card: CardPresentation) {
  if (/^\d$/.test(card.value)) return card.color.charAt(0).toUpperCase() + card.color.slice(1);
  const draw = card.value.match(/^\+(\d+)$/);
  return draw ? `Draw ${draw[1]}` : card.value;
}
function SheddingFace({ card }: { card: CardPresentation }) {
  const Icon = unoSymbols[card.value];
  const draw = /^\+\d+$/.test(card.value);
  const index =
    card.value === 'Reverse +4' ? '+4' : draw || /^\d+$/.test(card.value) ? card.value : '';
  const mark = unoColourMarks[card.color];
  return (
    <>
      {/* Value and colour letter share the top-left corner: the part a fanned hand leaves visible. */}
      <span className="shedding-index">
        {index || (Icon ? <Icon size={13} /> : '')}
        {mark ? (
          <span className="shedding-colour" aria-hidden="true">
            {mark}
          </span>
        ) : null}
      </span>
      <span
        className="shedding-face"
        data-design={
          card.value === 'Reverse +4'
            ? 'reverse-draw'
            : draw
              ? 'draw'
              : card.value === 'Skip everyone'
                ? 'skip-all'
                : Icon
                  ? 'symbol'
                  : 'number'
        }
        aria-hidden="true"
      >
        {Icon ? <Icon /> : null}
        {index ? (
          <strong data-baseline={index === '6' || index === '9' || undefined}>{index}</strong>
        ) : null}
      </span>
      <span className="card-action-name">{unoName(card)}</span>
    </>
  );
}

export const unoFace: CardFace = { Face: SheddingFace };
