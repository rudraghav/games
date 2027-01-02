/** A destination link identifies a public place, never a pass, account or room code. */
export const destinations = [
  'salon',
  'terrace',
  'garden',
  'reef',
  'stars',
  'dunes',
  'frat',
  'beach',
  'fair',
  'lodge',
] as const;
export type Destination = (typeof destinations)[number];

export function destinationOf(value: unknown): Destination {
  return destinations.find((id) => id === value) ?? 'salon';
}

export function loungePath(id: string, table?: string) {
  const zone = destinationOf(id);
  const path = table ? `/lounge/watch/${encodeURIComponent(table)}` : '/lounge';
  return zone === 'salon' ? path : `${path}?zone=${zone}`;
}

/** This URL identifies an existing members-only visit. It cannot admit a new guest. */
export function partyPath(roomId: string) {
  if (!roomId || roomId === '.' || roomId === '..') throw new Error('Invalid party link.');
  return '/party/' + encodeURIComponent(roomId);
}

/** Signs in, then returns to `next`. */
export const signInPath = (next: string) => '/sign-in?next=' + encodeURIComponent(next);

/** Home, with the form that hosts a party in this space open. */
export const hostPath = (zone: Destination) => '/?host=' + zone;

/** What each space is called, in the lounge and at a party. */
export const destinationNames = {
  salon: 'Persian salon',
  terrace: 'Monsoon terrace',
  garden: 'Moonlit garden',
  reef: 'Coral club',
  stars: 'Starlight observatory',
  dunes: 'Dune Palace',
  frat: 'Frat House',
  beach: 'Beach house',
  fair: 'Night fair',
  lodge: 'Snow lodge',
} as const satisfies Record<Destination, string>;

export const partyPlaces = [
  { id: 'salon', name: destinationNames.salon, activity: 'Raise a glass by the fire' },
  { id: 'terrace', name: destinationNames.terrace, activity: 'Release lanterns in the rain' },
  { id: 'garden', name: destinationNames.garden, activity: 'Feed the koi together' },
  { id: 'reef', name: destinationNames.reef, activity: 'Blow bubbles from the shell' },
  { id: 'stars', name: destinationNames.stars, activity: 'Align the planets' },
  {
    id: 'dunes',
    name: destinationNames.dunes,
    activity: 'Dance between the palace stage and desert tents',
  },
  {
    id: 'frat',
    name: destinationNames.frat,
    activity: 'Shoot pool, throw darts or play cup games',
  },
  { id: 'beach', name: destinationNames.beach, activity: 'Swim, bounce and dance round a bonfire' },
  { id: 'fair', name: destinationNames.fair, activity: 'Ride the carousel and crash bumper cars' },
  {
    id: 'lodge',
    name: destinationNames.lodge,
    activity: 'Skate on the lake and warm up by the fire',
  },
] as const satisfies readonly { id: Destination; name: string; activity: string }[];
