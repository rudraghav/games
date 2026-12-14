import type { PartyTable } from '@games/api-client';
import { gameById, games, type Game } from '@games/api-client/catalog';
import { adultsOnly } from '@/shared/adults-only';

export interface TableActions {
  open(slot: number, gameId: string, capacity: number): Promise<void>;
  join(tableId: string): Promise<void>;
  leave?(tableId: string): Promise<void>;
  close(tableId: string): Promise<void>;
  visit(table: PartyTable): void;
  href?(table: PartyTable): string;
}

export const slots = [0, 1, 2, 3] as const;
export const titleFor = (slot: number) => 'Table ' + (slot + 1);
export const tableGames = games
  .filter((g) => g.playMode !== 'solo' && g.maxPlayers >= 2 && !adultsOnly(undefined, g.settings))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));

export function seatOptions(game: Game) {
  const minimum = Math.max(2, game.minPlayers);
  return Array.from({ length: game.maxPlayers - minimum + 1 }, (_, i) => i + minimum);
}

export function defaultGame(tables: readonly PartyTable[]) {
  const taken = new Set(tables.map((t) => t.gameId));
  const suggestions = ['housie', 'uno', 'four-in-a-row', 'quiz-night', 'trio'];
  return gameById(suggestions.find((id) => !taken.has(id)) ?? tableGames[0].id);
}

export function tableSummary(table: PartyTable) {
  const state =
    table.status === 'playing'
      ? 'Playing'
      : table.status === 'finished'
        ? 'Round over'
        : table.seated === table.capacity
          ? 'Full'
          : table.seated === 0
            ? 'Waiting for a host'
            : 'In lobby';
  return state + ' · ' + table.seated + ' of ' + table.capacity + ' seats';
}

/** While a round is running the server protects its seats. A spectator can still move. */
export function tableDecision(current: PartyTable | undefined, target: PartyTable | undefined) {
  if (target?.joined)
    return {
      label: 'Go to game',
      note: target.mySeat ? 'Your seat is here.' : 'You’re watching this table.',
      blocked: false,
    };
  if (current?.mySeat && current.status === 'playing')
    return {
      label: 'Finish your round first',
      blocked: true,
      note:
        'You’re playing ' +
        gameById(current.gameId).name +
        ' at ' +
        titleFor(current.slot) +
        '. Walk over now or change tables after your round.',
    };
  const switching = current?.mySeat
    ? ' You’ll give up your seat at ' + titleFor(current.slot) + '.'
    : '';
  if (!target)
    return {
      label: 'Open table',
      note: 'Friends can join from this floor.' + switching,
      blocked: false,
    };
  if (target.status === 'playing' || target.seated >= target.capacity)
    return {
      label: 'Visit table',
      note:
        (target.status === 'playing'
          ? 'A round is underway. You can watch and wait for the next one.'
          : 'This table is full. You can visit and wait for a seat.') + switching,
      blocked: false,
    };
  return {
    label: target.seated === 0 ? 'Host this table' : 'Join table',
    note:
      (target.seated === 0 ? 'You’ll host the game here.' : 'You’ll join ready to play.') +
      switching,
    blocked: false,
  };
}

export type Selection = { slot: number; id: string | null; gameId: string | null };
export function chooseTable(tables: readonly PartyTable[], slot: number): Selection {
  const table = tables.find((t) => t.slot === slot);
  return { slot, id: table?.id ?? null, gameId: table?.gameId ?? null };
}
/** Keep the confirmation bound to the game that was actually chosen. */
export function selectionChanged(selection: Selection, tables: readonly PartyTable[]) {
  const latest = chooseTable(tables, selection.slot);
  return selection.id !== latest.id || selection.gameId !== latest.gameId;
}
