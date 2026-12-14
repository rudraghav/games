/**
 * How a table in the salon looks, from its room: free furniture, a table waiting for players
 * (a cloth on, a soft warm pool of light), or a game in play (cards on the cloth, the light
 * breathing slowly). Pure, so the scene and the tests share it.
 */
import type { TableActivity } from './scene-spec';

export type TableLook = 'free' | 'waiting' | 'playing';
export type Cloth = 'cards' | 'board' | 'party';

const BOARD_FAMILIES = new Set(['board', 'mancala', 'azul', 'boop', 'gems']);
const PARTY_FAMILIES = new Set(['party', 'truth-dare', 'quiz', 'housie', 'words', 'dice']);

export function tableLook(room: TableActivity | null): TableLook {
  if (!room) return 'free';
  return room.status === 'playing' ? 'playing' : 'waiting';
}

/** The cloth a game is played on: wood inlay for board games, a bright cloth for party games, baize for cards. */
export function clothFor(family: string | null | undefined): Cloth {
  if (family && BOARD_FAMILIES.has(family)) return 'board';
  if (family && PARTY_FAMILIES.has(family)) return 'party';
  return 'cards';
}

/** A table calling for players: waiting for its game to start, with a free seat (plan C6). */
export function callsForPlayers(room: TableActivity | null) {
  return Boolean(room && room.status !== 'playing' && room.seatsTaken < room.seatsTotal);
}

/**
 * The pool of light around a table: none when free; while it waits, a gentle pulse that calls
 * across the room when it has a free seat (steady when full or with reduced motion); a slow
 * breath in play.
 */
export function poolOpacity(look: TableLook, seconds: number, phase: number, reducedMotion: boolean, calling = false) {
  if (look === 'free') return 0;
  if (look === 'waiting')
    return calling && !reducedMotion ? 0.3 + 0.1 * Math.sin((seconds / 2.2) * Math.PI * 2 + phase) : 0.3;
  if (reducedMotion) return 0.42;
  // One breath about every 4 seconds, between 0.34 and 0.5; each table on its own phase.
  return 0.42 + 0.08 * Math.sin((seconds / 4) * Math.PI * 2 + phase);
}
