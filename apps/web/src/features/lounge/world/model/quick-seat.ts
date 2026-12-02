import type { Point } from './layout';
import type { ListedRoom } from './scene-spec';
import { callsForPlayers } from './table-look';

/**
 * "Quick seat" (house-party plan C6): the best table to sit down and join now. Only tables
 * waiting for players with a free seat count, never your own game's table. The table that
 * needs the fewest more players comes first (its game starts soonest), then the nearest.
 */
export function quickSeat(
  tables: readonly { spot: { id: string; x: number; z: number }; room: ListedRoom | null }[],
  from: Point,
  exclude: string | null = null,
) {
  let best: { spot: string; room: ListedRoom; open: number; distance: number } | null = null;
  for (const { spot, room } of tables) {
    if (!room || !callsForPlayers(room) || room.code === exclude) continue;
    const open = room.seatsTotal - room.seatsTaken;
    const distance = Math.hypot(spot.x - from.x, spot.z - from.z);
    if (!best || open < best.open || (open === best.open && distance < best.distance))
      best = { spot: spot.id, room, open, distance };
  }
  return best ? { spot: best.spot, room: best.room } : null;
}
