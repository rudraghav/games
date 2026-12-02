import { clothFor } from './table-look';

/**
 * The picture game picker for starting a game at a lounge table (house-party plan C1).
 * Pure: which games fit the table's cushions, the kinds to filter by, the seat range and
 * "Surprise us".
 */
export interface PickableGame {
  id: string;
  family: string;
  minPlayers: number;
  maxPlayers: number;
}

export type PickKind = 'all' | 'cards' | 'board' | 'party';

export const KIND_LABELS: Record<PickKind, string> = {
  all: 'All',
  cards: 'Cards',
  board: 'Board',
  party: 'Party',
};

/** Games a table can host: at least their fewest players fit on its cushions. */
export function fittingGames<T extends PickableGame>(games: readonly T[], cushions: number): T[] {
  return games.filter((game) => game.minPlayers <= cushions);
}

/** A game's kind, the same split as the table cloths (cards, board, party). */
export function kindOf(game: PickableGame): Exclude<PickKind, 'all'> {
  return clothFor(game.family);
}

/** The filter chips worth showing: All, then each kind that has at least one game. */
export function kindsAvailable(games: readonly PickableGame[]): PickKind[] {
  const present = new Set(games.map(kindOf));
  return (['all', 'cards', 'board', 'party'] as const).filter((kind) => kind === 'all' || present.has(kind));
}

export function ofKind<T extends PickableGame>(games: readonly T[], kind: PickKind): T[] {
  return kind === 'all' ? [...games] : games.filter((game) => kindOf(game) === kind);
}

/** The seats a game can have at this table, and the starting choice (4, or as near as fits). */
export function seatRange(game: PickableGame, cushions: number) {
  const most = Math.min(cushions, game.maxPlayers);
  const least = Math.min(most, Math.max(2, game.minPlayers));
  return { least, most, start: Math.min(most, Math.max(least, 4)) };
}

/** "Surprise us": a random game from the list, never the one already chosen when there is another. */
export function surprise(games: readonly PickableGame[], current: string | null, random: () => number = Math.random) {
  const others = games.length > 1 ? games.filter((game) => game.id !== current) : games;
  if (!others.length) return null;
  return others[Math.min(others.length - 1, Math.floor(random() * others.length))].id;
}
