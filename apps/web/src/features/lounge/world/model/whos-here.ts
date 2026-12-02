import { EARSHOT, withinEarshot } from './presence';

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
export function whosHere(people: readonly HereEntry[], self: { at: Point; spot: string | null }): HereRow[] {
  const distance = (entry: HereEntry) => (entry.at ? Math.hypot(entry.at.x - self.at.x, entry.at.z - self.at.z) : Infinity);
  const distances = new Map(people.map((entry) => [entry.id, distance(entry)]));
  return people
    .map((entry): HereRow => {
      const inEarshot = entry.at !== null && withinEarshot(self.at, entry.at, EARSHOT);
      const group: HereGroup = self.spot !== null && entry.spot === self.spot ? 'table' : inEarshot ? 'near' : 'room';
      return { ...entry, group, inEarshot };
    })
    .sort((a, b) => ORDER[a.group] - ORDER[b.group] || distances.get(a.id)! - distances.get(b.id)! || a.name.localeCompare(b.name));
}

/** Where to walk to stand beside someone: `gap` short of them on the line from you. */
export function besideOf(from: Point, to: Point, gap = 1.2): Point {
  const dx = from.x - to.x;
  const dz = from.z - to.z;
  const length = Math.hypot(dx, dz);
  if (length <= gap) return { x: from.x, z: from.z };
  return { x: to.x + (dx / length) * gap, z: to.z + (dz / length) * gap };
}
