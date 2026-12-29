import type { Party, PartyKeepsake } from '@games/api-client';
import { partyPlaces } from '@/shared/lounge-path';
import { photoDate } from './photo';

/** A guest who has stayed this long takes a keepsake home when they leave. */
export const STAYED_S = 15 * 60;
/** Who was here is only known for sure from a look at the room this recent. */
export const FRESH_MS = 60_000;

export type KeptGuest = Pick<Party['people'][number], 'id' | 'name' | 'avatar' | 'frame' | 'photo'>;
export interface Night {
  place: PartyKeepsake['zone'];
  title: string;
  date: string;
  /** You first, then everyone who was still there. */
  guests: KeptGuest[];
  lines: string[];
}

/** What the floor last showed you, and when. */
export interface Seen {
  party: Party;
  at: number;
}

/** The last time the server was asked what there is to keep. */
export interface Look {
  of: string;
  at: number;
}
export const LOOK_EVERY_MS = 10_000;
const LOOK_AGAIN_MS = 120_000;

/** What would change the card: someone came or left, or a round of questions finished. */
const soFar = ({ people, elsewhere, question }: Party) =>
  [
    people.length + elsewhere.length,
    question?.round?.phase === 'end' ? question.round.id : '',
  ].join('/');

/** Whether to ask again. Null while the last answer is still good. */
export function lookDue(last: Look | null, seen: Seen | null, now: number): Look | null {
  if (!seen) return null;
  const of = soFar(seen.party);
  return last?.of === of && now - last.at < LOOK_AGAIN_MS ? null : { of, at: now };
}

/** Nobody keeps a picture of an evening on their own. */
export const worthKeeping = (keepsake: PartyKeepsake | null) =>
  Boolean(keepsake && keepsake.came > 1);

export function theNight(
  keepsake: PartyKeepsake,
  self: KeptGuest,
  seen: Seen | null,
  now: number,
  clock: number,
): Night {
  const around =
    seen && now - seen.at <= FRESH_MS ? [...seen.party.people, ...seen.party.elsewhere] : [];
  const guests = new Map<string, KeptGuest>([[self.id, self]]);
  for (const guest of around) if (!guests.has(guest.id)) guests.set(guest.id, guest);
  const { match, came, won, zone } = keepsake;
  const friend = match && guests.get(match.userId);
  return {
    place: zone,
    title: partyPlaces.find((place) => place.id === zone)!.name,
    date: photoDate(clock / 1000),
    guests: [...guests.values()].slice(0, 30),
    lines: [
      came + ' people came',
      ...(won ? ['You won ' + (won === 1 ? 'a game' : won + ' games')] : []),
      ...(friend ? [`You and ${friend.name} agreed ${match.agreed} of ${match.of} times`] : []),
    ],
  };
}

export const PICTURE = { width: 1080, height: 1350 } as const;
const FACES = { x: 80, y: 130, width: 920, height: 640 } as const;

/** Rows of a group photo, back row first. The circles shrink until everyone fits. */
export function groupRows(count: number) {
  const n = Math.max(1, Math.min(30, count));
  const rows = n <= 4 ? 1 : n <= 10 ? 2 : n <= 18 ? 3 : 4;
  const widest = Math.ceil(n / rows);
  const diameter = Math.min(230, FACES.width / (widest * 1.16), FACES.height / (rows * 1.16));
  const step = diameter * 1.16;
  const spots: { x: number; y: number; diameter: number }[] = [];
  let left = n;
  for (let row = 0; row < rows; row++) {
    const inRow = Math.ceil(left / (rows - row));
    left -= inRow;
    for (let i = 0; i < inRow; i++)
      spots.push({
        x: FACES.x + FACES.width / 2 + (i - (inRow - 1) / 2) * step,
        y: FACES.y + FACES.height / 2 + (row - (rows - 1) / 2) * step,
        diameter,
      });
  }
  return spots;
}

/** "garden-party-2026-12-29.png", by the viewer's own calendar. */
export function keepsakeFile(night: Night, clock: number) {
  const at = new Date(clock);
  const two = (value: number) => String(value).padStart(2, '0');
  return `${night.place}-party-${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}.png`;
}

export function keepsakeAlt({ title, date, lines, guests }: Night) {
  const names = guests.slice(1).map((guest) => guest.name);
  return `${title}, ${date}. ${lines.join('. ')}. ${names.length ? 'In the picture: you, ' + names.join(', ') : 'In the picture: you'}.`;
}
