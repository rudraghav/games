import { plural } from '@/shared/words';
import { canHear } from './hearing';

/**
 * The "Who's here" sheet (house-party plan B1). Pure: who is in the salon, grouped by how
 * close they are to you, and where to walk to reach someone.
 *
 * The plan says "friends first"; the product has no friends list yet, so closeness stands in:
 * people at your table, then people within earshot (a wave reaches them), then the rest.
 */
interface Point {
  x: number;
  z: number;
}

export interface HereEntry {
  id: string;
  name: string;
  /** Where they are now, or null when their position has not arrived yet. */
  at: Point | null;
  /** The table they sit at, or null. */
  spot: string | null;
}

export type HereGroup = 'table' | 'near' | 'room';

export const HERE_GROUP_LABELS: Record<HereGroup, string> = {
  table: 'At your table',
  near: 'Near you',
  room: 'In the salon',
};

export interface HereRow extends HereEntry {
  group: HereGroup;
  /** A wave (any bubble) reaches them from where you stand. */
  inEarshot: boolean;
}

const ORDER: Record<HereGroup, number> = { table: 0, near: 1, room: 2 };

/** Everyone else, closest group first; within a group the nearest first, then by name. */
export function whosHere(people: readonly HereEntry[], self: { at: Point; spot: string | null; zone?: string }): HereRow[] {
  const distance = (entry: HereEntry) => (entry.at ? Math.hypot(entry.at.x - self.at.x, entry.at.z - self.at.z) : Infinity);
  const distances = new Map(people.map((entry) => [entry.id, distance(entry)]));
  return people
    .map((entry): HereRow => {
      const inEarshot = entry.at !== null && canHear(self.zone ?? 'salon', self.at, entry.at);
      const group: HereGroup = self.spot !== null && entry.spot === self.spot ? 'table' : inEarshot ? 'near' : 'room';
      return { ...entry, group, inEarshot };
    })
    .sort((a, b) => ORDER[a.group] - ORDER[b.group] || distances.get(a.id)! - distances.get(b.id)! || a.name.localeCompare(b.name));
}

/**
 * What someone is doing, in words that answer "could I play with them now?": the game at
 * their table and whether it has room, is under way, or just ended. `near` is the game at the
 * table they stand by, when they are not sitting.
 */
export function placeLine(
  seat: 'table' | 'diwan' | 'hearth' | 'other' | null,
  room: { gameName: string; status: 'open' | 'playing'; seatsTaken: number; seatsTotal: number; result?: unknown } | null,
  near: { gameName: string } | null = null,
) {
  if (seat === 'table' && room) {
    if (room.status === 'playing') return `Playing ${room.gameName}`;
    if (room.result) return `Just finished ${room.gameName}`;
    const free = room.seatsTotal - room.seatsTaken;
    return free > 0 ? `At ${room.gameName} · ${plural(free, 'seat')} free` : `At ${room.gameName}, about to start`;
  }
  if (seat === 'table') return 'At an empty table';
  if (seat === 'diwan') return 'On a diwan';
  if (seat === 'hearth') return 'By the fire';
  if (seat) return 'Sitting';
  return near ? `Near ${near.gameName}` : 'Walking around';
}

/** Where to walk to stand beside someone: `gap` short of them on the line from you. */
export function besideOf(from: Point, to: Point, gap = 1.2): Point {
  const dx = from.x - to.x;
  const dz = from.z - to.z;
  const length = Math.hypot(dx, dz);
  if (length <= gap) return { x: from.x, z: from.z };
  return { x: to.x + (dx / length) * gap, z: to.z + (dz / length) * gap };
}
