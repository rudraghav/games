import type { TarotCardGuide } from '@games/api-client/card-guide';

const suitNames: Record<string, string> = {
  wands: 'Suit of Wands',
  cups: 'Suit of Cups',
  swords: 'Suit of Swords',
  pentacles: 'Suit of Pentacles',
};

/** "Major Arcana · XIII" or "Suit of Wands · Nine". */
export const cardFamily = (card: Pick<TarotCardGuide, 'arcana' | 'suit' | 'number_label'>) =>
  card.arcana === 'major'
    ? `Major Arcana · ${card.number_label}`
    : `${suitNames[card.suit ?? ''] ?? 'Minor Arcana'} · ${card.number_label}`;
