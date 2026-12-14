'use client';
import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { Modal, TarotCard } from '@games/ui';
import type { Orientation } from './orientation';
import { positionMeaning } from './spread';
import { TarotCardPage } from './TarotCardPage';

interface DetailCard {
  id: string;
  label: string;
  position: string;
  orientation: Orientation;
}

interface SpreadProps {
  /** Only cards already revealed by the server, in draw order. */
  spread: readonly DetailCard[];
  selectedId: string | null;
  onChange: (id: string | null) => void;
  imageLoader?: (path: string) => string;
}

export function DrawnCards({ spread, selectedId, onChange, imageLoader }: SpreadProps) {
  const bar = useRef<HTMLDivElement>(null);

  // As in the gallery, leave room for a long card title to wrap on narrow screens.
  useLayoutEffect(() => {
    const row = bar.current;
    const dialog = row?.closest<HTMLElement>('.modal');
    const heading = dialog?.querySelector<HTMLElement>('.modal-heading');
    if (!row || !dialog || !heading) return;
    const place = () => {
      row.style.setProperty('--tarot-filter-top', `${heading.offsetHeight}px`);
      dialog.style.scrollPaddingTop = `${heading.offsetHeight + row.offsetHeight}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(heading);
    observer.observe(row);
    return () => {
      observer.disconnect();
      dialog.style.removeProperty('scroll-padding-top');
    };
  }, [spread.length]);

  if (spread.length < 2) return null;

  function select(id: string) {
    const dialog = bar.current?.closest<HTMLElement>('.modal');
    if (dialog) dialog.scrollTop = 0;
    onChange(id);
  }
  function turn(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const index = buttons.findIndex((button) => button === event.target);
    if (index < 0) return;
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % spread.length
        : event.key === 'ArrowLeft'
          ? (index + spread.length - 1) % spread.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? spread.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    select(spread[next].id);
    buttons[next].focus({ preventScroll: true });
  }

  return (
    <div
      ref={bar}
      className="tarot-deck-filter tarot-drawn-cards"
      role="group"
      aria-label="Drawn cards"
      onKeyDown={turn}
    >
      {spread.map((card) => (
        <TarotCard
          key={card.id}
          id={card.id}
          name={card.position}
          label={`${card.position}, ${card.label}${card.orientation === 'upright' ? ', upright' : ''}`}
          selected={card.id === selectedId}
          reversed={card.orientation === 'reversed'}
          imageLoader={imageLoader}
          onClick={() => select(card.id)}
        />
      ))}
    </div>
  );
}

/** The dialog follows the selected card. Closing it still returns to the original opener. */
export function TarotCardDetail(props: SpreadProps) {
  const { spread, selectedId, onChange, imageLoader } = props;
  const card = spread.find((item) => item.id === selectedId);
  const meaning = card && positionMeaning(card.position);
  return (
    <Modal
      open={!!card}
      onOpenChange={(open) => {
        if (!open) onChange(null);
      }}
      title={card?.label || 'Tarot card'}
      description={
        card
          ? [`${card.position}.`, ...(meaning ? [meaning] : []), `Drawn ${card.orientation}.`].join(
              ' ',
            )
          : undefined
      }
      wide
      stickyHeader
    >
      {card ? (
        <>
          <DrawnCards {...props} />
          <span role="status" className="sr-only">
            {card.label}, {card.position}, drawn {card.orientation}.
          </span>
          <div className="tarot-card-detail">
            <TarotCardPage
              cardId={card.id}
              orientation={card.orientation}
              position={card.position}
              imageLoader={imageLoader}
            />
          </div>
        </>
      ) : null}
    </Modal>
  );
}
