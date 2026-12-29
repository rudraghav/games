import type { Party } from '@games/api-client';
import type { Destination } from '@/shared/lounge-path';
import { places, layoutFor } from './destinations';
import type { Point } from './layout';
import { buildGrid, findPath, isFree } from './navigation';

/** Someone at the party in another of its spaces. */
export type Away = Party['elsewhere'][number];

/** Doors a host can open from the main space. */
export const DOORS = 2;

/** "the Frat House", "the Persian salon", but "Dune Palace". */
export const theSpace = (id: Destination) => (id === 'dunes' ? '' : 'the ') + places[id].name;

/** "Ravi", "Ravi and Mira", "Ravi, Mira and 3 more". */
export function named(names: readonly string[]) {
  if (names.length <= 2) return names.join(' and ');
  const rest = names.length - 2;
  return names[0] + ', ' + names[1] + ' and ' + (rest === 1 ? names[2] : rest + ' more');
}

/** What to say when you come out on the other side of a door. */
export function welcome(zone: Destination, others: readonly string[]) {
  const here = 'You’re in ' + theSpace(zone) + '.';
  return others.length
    ? here + ' ' + named(others) + (others.length === 1 ? ' is' : ' are') + ' here.'
    : here;
}

const known = new Map<Destination, Point[]>();
const PARTY = 30;

/** Free places just inside the doorway, nearest first and never on top of each other. */
export function doorPoints(zone: Destination) {
  const saved = known.get(zone);
  if (saved) return saved;
  const layout = layoutFor(zone);
  const grid = buildGrid(layout);
  const door = { x: layout.portal.x - 3, z: layout.portal.z };
  const points: Point[] = [];
  const ring = (r: number) => Math.max(1, Math.floor((2 * Math.PI * r) / 1.1));
  for (let r = 0; r < 18 && points.length < PARTY; r += 1.1)
    for (let i = 0, count = ring(r); i < count && points.length < PARTY; i++) {
      const angle = Math.PI + (2 * Math.PI * i) / count;
      const point = { x: door.x + r * Math.cos(angle), z: door.z + r * Math.sin(angle) };
      if (
        isFree(layout, point) &&
        points.every((other) => Math.hypot(other.x - point.x, other.z - point.z) > 0.95) &&
        findPath(grid, layout.spawn, point).length
      )
        points.push(point);
    }
  if (!points.length) points.push(layout.spawn);
  known.set(zone, points);
  return points;
}

/** Notice a new door, or the host calling from behind one. Each is said once. */
export class DoorWatch {
  private spaces: readonly Destination[] | null = null;
  private calls = new Set<string>();

  accept(party: Pick<Party, 'spaces' | 'elsewhere' | 'zone'>) {
    const before = this.spaces;
    this.spaces = party.spaces;
    const caller = party.elsewhere.find((p) => p.calling && !this.calls.has(p.calling));
    if (caller?.calling) {
      this.calls.add(caller.calling);
      return {
        message: caller.name + ' is calling everyone to ' + theSpace(caller.zone) + '.',
        door: caller.zone,
      };
    }
    const opened = before && party.spaces.find((id) => id !== party.zone && !before.includes(id));
    return opened
      ? { message: 'There’s a door to ' + theSpace(opened) + ' now.', door: opened }
      : undefined;
  }
}
