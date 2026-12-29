import { garden } from './garden';
import { isVenue, venueLayout } from './venues';
import type { Destination } from '@/shared/lounge-path';
import { salon, type Point, type Zone } from './layout';

interface Place {
  name: string;
  games: string;
  landmark: string;
  walk: string;
  act: string;
  token: string;
  result: string;
  sound: string;
}

export const places = {
  dunes: {
    name: 'Dune Palace',
    games: 'Desert festival',
    landmark: 'Mirror tower',
    walk: 'Go to the mirror tower',
    act: 'Light the beacons',
    token: '/beacons',
    result: 'lights the beacons',
    sound: 'Two live stages',
  },
  frat: {
    name: 'Frat House',
    games: 'Four house games',
    landmark: 'Victory cup',
    walk: 'Go to the trophy',
    act: 'Rally the house',
    token: '/rally',
    result: 'starts a house cheer',
    sound: 'Games room',
  },
  salon: {
    name: 'Persian salon',
    games: 'Cards',
    landmark: 'Fireplace',
    walk: 'Go to the fire',
    act: 'Raise a glass',
    token: '/toast',
    result: 'raises a glass',
    sound: 'Crackling fire',
  },
  terrace: {
    name: 'Monsoon terrace',
    games: 'Icebreakers',
    landmark: 'Lantern stand',
    walk: 'Go to the lanterns',
    act: 'Release lanterns',
    token: '/lanterns',
    result: 'releases three lanterns',
    sound: 'Rooftop rain',
  },
  garden: {
    name: 'Moonlit garden',
    games: 'Two-player games',
    landmark: 'Koi pond',
    walk: 'Go to the pond',
    act: 'Feed the koi',
    token: '/koi',
    result: 'feeds the koi',
    sound: 'Water and bamboo chimes',
  },
  reef: {
    name: 'Coral club',
    games: 'Strategy and dice',
    landmark: 'Pearl shell',
    walk: 'Go to the pearl',
    act: 'Blow bubbles',
    token: '/bubbles',
    result: 'blows a trail of bubbles',
    sound: 'Underwater currents',
  },
  stars: {
    name: 'Starlight observatory',
    games: 'Quiz and team games',
    landmark: 'Brass orrery',
    walk: 'Go to the orrery',
    act: 'Align the planets',
    token: '/planets',
    result: 'lines up the planets',
    sound: 'Star chimes',
  },
} as const satisfies Record<Destination, Place>;

export const centre = { x: 0, z: 0.5 };
export const landmarkRadius = 1.35;
export function nearLandmark(at: Point) {
  return Math.hypot(at.x - centre.x, at.z - centre.z) <= 3.4;
}

/** The same six table IDs and seat counts everywhere. Leave a clear route all around the landmark.
 * A room with a floor plan of its own (see `floor-plan.ts`) keeps both promises itself. */
export function layoutFor(id: Destination): Zone {
  if (id === 'salon') return salon;
  if (isVenue(id)) return venueLayout(id, places[id].name);
  if (id === 'garden') return garden;
  return {
    ...salon,
    id,
    name: places[id].name,
    spawn: { x: 3.1, z: centre.z },
    anchors: salon.anchors.filter((a) => a.kind !== 'hearth'),
    obstacles: [...salon.obstacles, { kind: 'circle', ...centre, r: landmarkRadius }],
  };
}

/** Approach from the nearest side, allowing a group to gather around the object. */
export function besideLandmark(from: Point) {
  const angle = Math.atan2(from.z - centre.z, from.x - centre.x);
  return { x: centre.x + 2.35 * Math.cos(angle), z: centre.z + 2.35 * Math.sin(angle) };
}
