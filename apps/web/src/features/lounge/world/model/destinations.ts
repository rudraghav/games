import { garden } from './garden';
import { plannedZones } from './room-plans';
import { isTopDown } from './top-down';
import { topDown } from './top-down-rooms';
import { isVenue, venueLayout } from './venues';
import { destinationNames, type Destination } from '@/shared/lounge-path';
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
    name: destinationNames.dunes,
    games: 'Desert festival',
    landmark: 'Mirror tower',
    walk: 'Go to the mirror tower',
    act: 'Light the beacons',
    token: '/beacons',
    result: 'lights the beacons',
    sound: 'Two live stages',
  },
  frat: {
    name: destinationNames.frat,
    games: 'Four house games',
    landmark: 'Victory cup',
    walk: 'Go to the trophy',
    act: 'Rally the house',
    token: '/rally',
    result: 'starts a house cheer',
    sound: 'Games room',
  },
  beach: {
    name: destinationNames.beach,
    games: 'Pool and beer pong',
    landmark: 'Bonfire',
    walk: 'Go to the bonfire',
    act: 'Feed the fire',
    token: '/bonfire',
    result: 'throws a log on the fire',
    sound: 'Beach DJ and the bonfire',
  },
  fair: {
    name: destinationNames.fair,
    games: 'Darts, beer pong and flip cup',
    landmark: 'Carousel',
    walk: 'Go to the carousel',
    act: 'Set off fireworks',
    token: '/fireworks',
    result: 'sets off fireworks',
    sound: 'Main stage',
  },
  lodge: {
    name: destinationNames.lodge,
    games: 'Pool and darts',
    landmark: 'Big tree',
    walk: 'Go to the big tree',
    act: 'Light the tree',
    token: '/lights',
    result: 'lights up the tree',
    sound: 'Lodge DJ and the fireplace',
  },
  salon: {
    name: destinationNames.salon,
    games: 'Cards',
    landmark: 'Fireplace',
    walk: 'Go to the fire',
    act: 'Raise a glass',
    token: '/toast',
    result: 'raises a glass',
    sound: 'Crackling fire',
  },
  terrace: {
    name: destinationNames.terrace,
    games: 'Icebreakers',
    landmark: 'Lantern stand',
    walk: 'Go to the lanterns',
    act: 'Release lanterns',
    token: '/lanterns',
    result: 'releases three lanterns',
    sound: 'Rooftop rain',
  },
  garden: {
    name: destinationNames.garden,
    games: 'Two-player games',
    landmark: 'Koi pond',
    walk: 'Go to the pond',
    act: 'Feed the koi',
    token: '/koi',
    result: 'feeds the koi',
    sound: 'Water and bamboo chimes',
  },
  reef: {
    name: destinationNames.reef,
    games: 'Strategy and dice',
    landmark: 'Pearl shell',
    walk: 'Go to the pearl',
    act: 'Blow bubbles',
    token: '/bubbles',
    result: 'blows a trail of bubbles',
    sound: 'Underwater currents',
  },
  stars: {
    name: destinationNames.stars,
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
 * Every room but the salon and the two older venues has a floor plan of its own (see `floor-plan.ts`). */
export function layoutFor(id: Destination): Zone {
  if (id === 'salon') return salon;
  if (isTopDown(id)) return topDown[id].zone();
  if (isVenue(id)) return venueLayout(id, places[id].name);
  if (id === 'garden') return garden;
  return plannedZones[id];
}

/** Approach from the nearest side, allowing a group to gather around the object. */
export function besideLandmark(from: Point) {
  const angle = Math.atan2(from.z - centre.z, from.x - centre.x);
  return { x: centre.x + 2.35 * Math.cos(angle), z: centre.z + 2.35 * Math.sin(angle) };
}
