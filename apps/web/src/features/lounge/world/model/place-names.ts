import type { Destination } from '@/shared/lounge-path';
import { centre, layoutFor, places } from './destinations';
import { houseHeight } from './house';
import { inFrontOf, type Point } from './layout';
import { brazier } from './room-plans';
import { isTopDown } from './top-down';
import { isVenue, stops, type Stop } from './venues';

/**
 * What the names on the map say, room by room, and what a tap on one does. A short list on
 * purpose: only somewhere worth walking to gets a name.
 */
export interface PlaceName {
  id: string;
  name: string;
  /** The object it belongs to: its middle, how far it reaches on the floor, and how tall it is. */
  x: number;
  z: number;
  w: number;
  d: number;
  tall: number;
  /** Shown while you walk about too. The others are only on the whole map. */
  always: boolean;
  /** What a tap opens. Without one it walks you to `walk`. */
  opens?: 'landmark' | 'guestbook' | Stop;
  walk: Point;
}

/** How tall each stop's furniture is, so the name clears the top of it. */
const tall: Partial<Record<Stop['id'], number>> = {
  palace: 0.4,
  canopy: 3.1,
  camp: 1.1,
  chai: 2.5,
  pong: 1.1,
  flip: 1.1,
  pool: 1,
  darts: 2.4,
  bar: 1.5,
  dj: 2.2,
  dancefloor: 0,
  firepit: 0.9,
  loft: 1.5,
};
/** Where the name goes when the middle of the furniture is the wrong place for it. */
const instead: Partial<Record<Stop['id'], Pick<PlaceName, 'x' | 'z' | 'w' | 'd'>>> = {
  // The stage is a building. Its name goes on the carpet in front, where people gather.
  palace: { x: 0, z: -7.3, w: 5, d: 0.6 },
  // The light tiles, not the speaker beside them.
  dancefloor: { x: 12.28, z: -1.58, w: 5, d: 0.4 },
};

const spot = (
  id: string,
  name: string,
  at: Pick<PlaceName, 'x' | 'z' | 'w' | 'd' | 'tall'>,
  walk: Point,
): PlaceName => ({ id, name, ...at, always: false, walk });

const extra: Partial<Record<Destination, PlaceName[]>> = {
  terrace: [
    spot('shelter', 'Fire shelter', { x: brazier.x, z: brazier.z, w: 1.3, d: 1.3, tall: 1.3 }, { x: -11.4, z: 0.5 }),
  ],
  garden: [
    spot('nook', 'Bamboo nook', { x: 7.9, z: -10.2, w: 4, d: 2, tall: 1.2 }, { x: 7.9, z: -8.6 }),
    spot('banks', 'Moon benches', { x: -6.4, z: 9.6, w: 5, d: 1.6, tall: 0.6 }, { x: -6, z: 8.4 }),
  ],
};

export function placeNames(id: Destination): PlaceName[] {
  const zone = layoutFor(id);
  const names: PlaceName[] = [];
  if (isTopDown(id)) {
    // From above a name lies flat, just past the far edge of its object, and a tap walks you there.
    const flat = (stop: Stop): PlaceName => ({
      ...spot(stop.id, stop.name, { x: stop.x, z: stop.z, w: stop.width, d: stop.depth, tall: 0 }, stop.approach),
      always: true,
    });
    names.push(...stops[id].map(flat));
    if (!names.some((place) => place.name === places[id].landmark))
      names.push({ ...spot('landmark', places[id].landmark, { ...centre, w: 4.4, d: 4.4, tall: 0 }, { x: 0, z: 3.2 }), always: true });
    names.push({
      ...spot('guestbook', 'Guestbook', { x: zone.guestbook.x ?? 0, z: zone.guestbook.z, w: 1.4, d: 1.4, tall: 0 }, inFrontOf(zone, 'guestbook')),
      opens: 'guestbook',
    });
    return names;
  }
  if (isVenue(id))
    for (const stop of stops[id])
      names.push({
        id: stop.id,
        name: stop.name,
        x: stop.x,
        z: stop.z,
        w: stop.width,
        d: stop.depth,
        ...instead[stop.id],
        tall: (id === 'frat' ? houseHeight(stop.x, stop.z) : 0) + (tall[stop.id] ?? 1),
        always: true,
        opens: stop,
        walk: stop.approach,
      });
  if (id === 'salon')
    names.push(
      spot('fire', places.salon.landmark, { x: zone.nook.x, z: -11.2, w: 3, d: 1, tall: 2.2 }, { x: zone.nook.x, z: -8.9 }),
    );
  else
    names.push({
      ...spot('landmark', places[id].landmark, { ...centre, w: 2.2, d: 2.2, tall: 1.6 }, { x: 2.4, z: 0.5 }),
      opens: 'landmark',
    });
  names.push(...(extra[id] ?? []));
  if (!isVenue(id))
    names.push({
      ...spot(
        'guestbook',
        'Guestbook',
        { x: 17.5, z: zone.guestbook.z, w: 0.8, d: 1.2, tall: 1.5 },
        inFrontOf(zone, 'guestbook'),
      ),
      opens: 'guestbook',
    });
  return names;
}

/** The point a name stands above: the far edge of its object, whichever way the map is turned. */
export function nameAt(place: PlaceName, yaw: number) {
  const turned = Math.abs(Math.sin(yaw)) > 0.5;
  const back = (turned ? place.w : place.d) / 2;
  return { x: place.x - Math.sin(yaw) * back, y: place.tall, z: place.z - Math.cos(yaw) * back };
}
