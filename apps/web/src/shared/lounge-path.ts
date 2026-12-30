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

export const partyPlaces = [
  { id: 'salon', name: 'Persian salon', activity: 'Raise a glass by the fire' },
  { id: 'terrace', name: 'Monsoon terrace', activity: 'Release lanterns in the rain' },
  { id: 'garden', name: 'Moonlit garden', activity: 'Feed the koi together' },
  { id: 'reef', name: 'Coral club', activity: 'Blow bubbles from the shell' },
  { id: 'stars', name: 'Starlight observatory', activity: 'Align the planets' },
  { id: 'dunes', name: 'Dune Palace', activity: 'Dance between the palace stage and desert tents' },
  { id: 'frat', name: 'Frat House', activity: 'Shoot pool, throw darts or play cup games' },
  { id: 'beach', name: 'Beach house', activity: 'Swim, bounce and dance round a bonfire' },
  { id: 'fair', name: 'Night fair', activity: 'Ride the carousel and crash bumper cars' },
  { id: 'lodge', name: 'Snow lodge', activity: 'Skate on the lake and warm up by the fire' },
] as const satisfies readonly { id: Destination; name: string; activity: string }[];
