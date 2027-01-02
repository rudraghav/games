'use client';
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../lib/cn';
import { cardFaces, isFlipSevenCard, type CardFamily, type CardPresentation } from './card-faces';
import { useStandardDeck } from './StandardDeck';

export type { CardFamily, CardPresentation } from './card-faces';

interface PlayingCardProps {
  card?: CardPresentation;
  family?: CardFamily;
  faceDown?: boolean;
  selected?: boolean;
  compact?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  label?: string;
  playable?: boolean;
  /** What the card does, for the app tooltip. Tables pass rule-aware wording. */
  tip?: string;
}

function faceFamily(card: CardPresentation | undefined, family: CardFamily): CardFamily {
  return card && family === 'shedding' && isFlipSevenCard(card) ? 'flip' : family;
}

/** The printed back, also laid over a face for the first half of a turn-over. */
function CardBack({ className }: { className: string }) {
  return (
    <span className={className} aria-hidden={className === 'card-turn-back' || undefined}>
      <span>g.</span>
    </span>
  );
}

/**
 * Which way a card has just turned, for as long as the turn-over plays. A face only
 * ever arrives here once the table has been sent it, and the turn starts from the back,
 * so nothing shows early. The mark is dropped afterwards so a re-rendered card (a slot
 * that becomes a button on your turn) does not turn over again.
 */
function useTurn(hidden: boolean) {
  const [state, setState] = useState<{ hidden: boolean; turn?: 'up' | 'down' }>({ hidden });
  if (state.hidden !== hidden) setState({ hidden, turn: hidden ? 'down' : 'up' });
  const turn = state.hidden === hidden ? state.turn : undefined;
  useEffect(() => {
    if (!turn) return;
    const timer = window.setTimeout(() => setState((now) => ({ hidden: now.hidden })), 360);
    return () => window.clearTimeout(timer);
  }, [turn]);
  return turn;
}

export function PlayingCard(props: PlayingCardProps) {
  const {
    card,
    family: requestedFamily = 'standard',
    faceDown = false,
    selected = false,
    compact,
    onClick,
    disabled,
    className,
    label,
    playable,
    tip: tableTip,
  } = props;
  const reduced = useReducedMotion();
  const deck = useStandardDeck();
  const turn = useTurn(faceDown || !card);
  const family = faceFamily(faceDown ? undefined : card, requestedFamily);
  const classes = cn(
    'playing-card',
    `playing-card--${family}`,
    compact && 'playing-card--compact',
    faceDown && 'playing-card--back',
    selected && 'playing-card--selected',
    className,
  );
  // A hidden card prints only its back: nothing below may describe its face.
  const shown = faceDown ? undefined : card;
  const face = cardFaces[family];
  const content = (
    <>
      {shown ? <face.Face card={shown} deck={deck} /> : <CardBack className="card-back-pattern" />}
      {turn === 'up' && !reduced ? <CardBack className="card-turn-back" /> : null}
    </>
  );
  const appearance = {
    className: classes,
    'data-tip': undefined, // Holds the tip's place, so every family lists its attributes alike.
    'data-playable': playable,
    'data-color': shown ? shown.color : 'neutral',
    ...(shown ? face.attributes?.(shown, { deck, compact: Boolean(compact) }) : undefined),
    ...(tableTip && !faceDown ? { 'data-tip': tableTip } : {}),
    'data-turn': reduced ? undefined : turn,
  };
  const accessibleName =
    label || (shown && (face.accessibleName?.(shown) ?? shown.label)) || 'Face-down card';
  if (onClick)
    return (
      <motion.button
        {...appearance}
        type="button"
        aria-label={accessibleName}
        aria-pressed={selected}
        disabled={disabled}
        onClick={onClick}
        animate={{ y: selected ? -12 : 0 }}
        whileHover={reduced || disabled ? undefined : { y: selected ? -14 : -5 }}
        whileTap={reduced || disabled ? undefined : { scale: 0.97 }}
        transition={{ duration: reduced ? 0 : 0.18 }}
      >
        {content}
      </motion.button>
    );
  return (
    <div {...appearance} role="img" aria-label={accessibleName}>
      {content}
    </div>
  );
}
