import { gameById, type Game } from '@games/api-client/catalog';

function segment(value: string) {
  if (!value || value === '.' || value === '..') throw new Error('Invalid game link.');
  return encodeURIComponent(value);
}

/** A public game entry. Construct paths from the registered game, never a room name. */
export function gamePath(gameId: string) {
  return `/games/${segment(gameById(gameId).id)}`;
}

/** The server's authorized room projection decides which game this session belongs to. */
export function roomPath(room: { id: string; gameId: string }) {
  const route = gameById(room.gameId).playMode === 'solo' ? 'play' : 'rooms';
  return `${gamePath(room.gameId)}/${route}/${segment(room.id)}`;
}

export function readingPath(matchId: string) {
  return `${gamePath('tarot')}/readings/${segment(matchId)}`;
}

/** A game one person plays against the house in chips, such as roulette. */
export function isChanceGame(game: Pick<Game, 'playMode' | 'family'>) {
  return game.playMode === 'solo' && game.family === 'casino';
}

/** Where a finished match from your history opens: its own saved page, or else its room. */
export function savedMatchPath(match: { id: string; roomId: string; gameId: string }) {
  if (match.gameId === 'tarot') return readingPath(match.id);
  if (isChanceGame(gameById(match.gameId)))
    return `${gamePath(match.gameId)}/results/${segment(match.id)}`;
  return roomPath({ id: match.roomId, gameId: match.gameId });
}

/** A room's shared screen (a TV or laptop): the room path plus `/screen`, multiplayer only. */
export function screenPath(room: { id: string; gameId: string }) {
  return `${gamePath(room.gameId)}/rooms/${segment(room.id)}/screen`;
}
