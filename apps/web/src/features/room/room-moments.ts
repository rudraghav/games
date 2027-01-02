import type { Room } from '@games/api-client';
import { memberOf } from '@/games/shared/members';
import { turnState } from '@/games/shared/turn-state';
import { playSound } from '@/shared/sound';
import { roomCues, type RoomMoment } from '@/shared/sound-moments';

/**
 * The room's sounds, worked out from each snapshot (house-party plan C12). Loaded on demand by
 * `room-sounds.ts`, and only once someone has turned sounds on, so the room page's first load
 * carries none of it.
 */

/** What the room's sounds watch for, from a room snapshot. */
export function roomMoment(room: Room, selfId: string): RoomMoment {
  const self = memberOf(room, selfId);
  const match = room.game;
  const played = Boolean(match?.players.some((player) => player.id === selfId));
  return {
    roomId: room.id,
    matchId: room.matchId ?? null,
    status: room.status,
    playing: room.status === 'playing' && Boolean(match),
    yourTurn:
      room.status === 'playing' && match ? turnState(match, room, selfId).tone === 'active' : false,
    seated: Boolean(self?.seated),
    ready: Boolean(self?.ready),
    seatedCount: room.members.filter((member) => member.seated).length,
    // A draw, or a game that names nobody, makes no result sound rather than a loss.
    won:
      room.status === 'finished' && match && played && match.winners.length > 0
        ? match.winners.includes(selfId)
        : null,
  };
}

/** Moments that arrive together play in turn, this far apart, so none is lost. */
const SPACING_MS = 450;
let last: RoomMoment | null = null;

/** Hear one room snapshot: play what changed since the last one (nothing on the first). */
export function observe(room: Room, selfId: string) {
  const moment = roomMoment(room, selfId);
  const cues = roomCues(last, moment);
  last = moment;
  cues.forEach((cue, index) => window.setTimeout(() => playSound(cue), index * SPACING_MS));
}
