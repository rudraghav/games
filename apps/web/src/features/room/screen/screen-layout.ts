import type { Room } from '@games/api-client';
import { findGame } from '@games/api-client/catalog';
import { groupRoomCode, roomShortPath } from '@/shared/room-invite';

/**
 * Which big-screen layout draws a room. Dedicated layouts cover the games most
 * often played around a TV; every other game, and any family this build does
 * not know, gets the generic layout. Choosing never throws.
 */
export type ScreenLayout =
  | 'lobby'
  | 'quiz'
  | 'housie'
  | 'party'
  | 'would-you-rather'
  | 'two-truths'
  | 'truth-or-dare'
  | 'generic';

/** Games drawn by their own layout whatever their family: both are family `party`. */
const byGame: Record<string, ScreenLayout> = {
  'would-you-rather': 'would-you-rather',
  'two-truths': 'two-truths',
};

const byFamily: Record<string, ScreenLayout> = {
  quiz: 'quiz',
  housie: 'housie',
  party: 'party',
  'truth-dare': 'truth-or-dare',
};

/** A game's family, or null for an id this build's catalogue does not have. */
export function familyOf(gameId: string) {
  return findGame(gameId)?.family ?? null;
}

export function screenLayout(room: Pick<Room, 'status' | 'gameId' | 'game'>): ScreenLayout {
  if (!room.game || room.status === 'lobby') return 'lobby';
  // A rematch lobby keeps the final table on screen until the next match starts.
  const id = room.game.id ?? room.gameId;
  if (byGame[id]) return byGame[id];
  const family = familyOf(id);
  return (family && byFamily[family]) || 'generic';
}

/**
 * Families whose own table component can be drawn read-only beside the generic
 * layout. Private or personal tables (a Tarot reading, a Secret Santa draw) and
 * families with their own big layout are left out; an unknown family is too.
 */
const readOnlyTables = new Set([
  'shedding',
  'property',
  'casino',
  'rummy',
  'grid',
  'board',
  'mancala',
  'words',
  'gems',
  'flip-seven',
  'trio',
  'azul',
  'cooperative-poker',
  'number-rows',
  'paper',
  'boop',
  // Not 'palace': Shithead's table reads the viewer's own seat and cannot draw a watcher.
  'dice',
  'bluff',
  // 29: the carpet with the bids, the trick, the trump state and the scores; no hand.
  'trick',
]);

export function showsReadOnlyTable(gameId: string) {
  const family = familyOf(gameId);
  return Boolean(family && readOnlyTables.has(family));
}

/**
 * "482 913" read aloud, the short link without its scheme for reading, and the whole short link
 * for the big screen's QR code (empty until the page knows its own address). Never the host's
 * secret /join/ link: a screen on a TV shows only what anyone in the room may already read.
 */
export function joinLine(origin: string, code: string, group = groupRoomCode) {
  // A private party table has no independent join link or QR code.
  if (!code) return { link: '', code: '', url: '' };
  const host = origin.replace(/^https?:\/\//, '');
  const path = roomShortPath(code);
  return { link: `${host}${path}`, code: group(code), url: origin ? `${origin}${path}` : '' };
}

export type JoinLine = ReturnType<typeof joinLine>;
