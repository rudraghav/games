/**
 * Table themes: an opt-in look for a game's table, chosen by game id. The room puts
 * `data-table-theme` on the table frame and `packages/ui/src/styles/salon-table.css`
 * draws it. A theme is decoration only: it never changes what a table shows or hides.
 *
 * The Persian salon (owner decision, 29 November 2026): a hand-knotted carpet for the
 * table surface, a floor cushion under each seat, diwans and small props on roomy
 * screens, and the Persian card back as the table's standard back. Every other card
 * table keeps the felt. 29's own table (games/twenty-nine) seats its four players on
 * cushions around the carpet.
 */
import type { StandardDeck } from '@games/ui';
import { salonStandardDeck } from './salon-deck';

export type TableTheme = 'salon';

export const salonTableGames = ['twenty-nine', 'teen-patti', 'rummy', 'bluff'] as const;

const themes: Readonly<Record<string, TableTheme>> = Object.fromEntries(
  salonTableGames.map((id) => [id, 'salon' as const]),
);

export function tableTheme(gameId: string): TableTheme | undefined {
  return Object.hasOwn(themes, gameId) ? themes[gameId] : undefined;
}

/** The salon's standard card back, as a `data-card-back` value (not an earned reward). */
export const SALON_CARD_BACK = 'salon-persian';

/**
 * The back this viewer's face-down cards wear at this table: the card back they earned
 * and wear always wins; otherwise the theme's own back; otherwise the standard back
 * (undefined). It is the same for every face-down card, so it says nothing about them.
 */
export function tableCardBack(gameId: string, worn: string | null | undefined): string | undefined {
  if (worn) return worn;
  return tableTheme(gameId) === 'salon' ? SALON_CARD_BACK : undefined;
}

/** The printed standard deck a themed table uses (the salon's faces), or none. */
export function tableDeck(gameId: string): StandardDeck | undefined {
  return tableTheme(gameId) === 'salon' ? salonStandardDeck : undefined;
}
