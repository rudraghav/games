import type { Game } from '@games/api-client/catalog';
import { adultsOnly, ADULTS_ONLY } from '@/shared/adults-only';

/** Match the entire group, without reserving bot seats or assuming a short round. */
export function partyFits(game: Game, players: number, minutes: number) {
  return (
    game.playMode !== 'solo' &&
    !adultsOnly(undefined, game.settings) &&
    Number.isInteger(players) &&
    players >= Math.max(2, game.minPlayers) &&
    players <= game.maxPlayers &&
    (!minutes || longestGame(game) <= minutes)
  );
}

function longestGame(game: Game) {
  const bounds = game.minutes.match(/^\s*(?:\d+\s*[-–]\s*)?(\d+)\s*$/);
  return bounds ? Number(bounds[1]) : Infinity;
}

export function editionNote(game: Game) {
  return game.settings.some((setting) => setting.key === ADULTS_ONLY && !setting.default)
    ? 'Optional 18+ edition'
    : '';
}

/** Prefer a familiar style, then a table built for this exact count, then shorter games. */
export function alternatives(
  games: readonly Game[],
  current: Game,
  players: number,
  minutes: number,
) {
  return games
    .filter((game) => game.id !== current.id && partyFits(game, players, minutes))
    .sort(
      (a, b) =>
        Number(b.family === current.family) - Number(a.family === current.family) ||
        Number(b.minPlayers === b.maxPlayers) - Number(a.minPlayers === a.maxPlayers) ||
        longestGame(a) - longestGame(b),
    );
}
