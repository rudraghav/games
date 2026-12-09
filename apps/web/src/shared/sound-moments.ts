import type { Cue } from './sound-cues';

/**
 * Which changes in a room make which sound (house-party plan C12). Pure and small, because
 * the room page reads it on every update; the sounds themselves load only once they are on.
 */

/** What the room’s sounds watch for, read from each new room snapshot. */
export interface RoomMoment {
  roomId: string;
  matchId: string | null;
  status: string;
  /** A match is on the table (not a late arrival watching from the rail). */
  playing: boolean;
  /** It is your turn now. */
  yourTurn: boolean;
  /** You have a seat at this table. */
  seated: boolean;
  ready: boolean;
  /** Seats taken at this table. */
  seatedCount: number;
  /**
   * You played the match that just ended: whether you won. Null when you didn't play, or when
   * the match named no winner (a draw), which makes no result sound.
   */
  won: boolean | null;
}

/**
 * The sounds a change in the room makes for you, most important first. Nothing on the first
 * reading of a room, so a reload or a late arrival never replays a moment.
 */
export function roomCues(before: RoomMoment | null, after: RoomMoment): Cue[] {
  if (!before || before.roomId !== after.roomId) return [];
  const cues: Cue[] = [];
  const started = after.playing && (!before.playing || before.matchId !== after.matchId);
  const ended = before.playing && !after.playing && after.status === 'finished';
  if (ended && after.won !== null) cues.push(after.won ? 'win' : 'lose');
  if (started) cues.push('deal');
  if (after.playing && after.yourTurn && (!before.yourTurn || started)) cues.push('turn');
  if (!after.playing) {
    if (!before.seated && after.seated) cues.push('join');
    else if (after.seated && !before.ready && after.ready) cues.push('ready');
    // Someone else sat down at your table while you wait.
    if (before.seated && after.seated && after.seatedCount > before.seatedCount) cues.push('arrive');
  }
  return cues;
}
