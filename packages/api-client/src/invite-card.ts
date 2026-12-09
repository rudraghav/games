import { z } from 'zod';
import type { components } from './generated/schema';

type Wire = components['schemas']['InviteCard'];

/**
 * A host's secret invite link, as its link preview reads it (house-party C11): the game, the
 * host's name and the seats left. Only the long secret link has one; a 6-digit room code never
 * does, because a million codes can be scanned. Strict at this boundary: anything that does not
 * match draws no card.
 */
export const INVITE_TOKEN = /^[A-Za-z0-9_-]{32,128}$/;

const card = z.object({
  game_id: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/),
  host_name: z.string().min(1).max(40),
  seats_left: z.number().int().nonnegative(),
  seats_total: z.number().int().positive(),
  playing: z.boolean(),
}) satisfies z.ZodType<Wire>;

export interface InviteCard {
  gameId: string;
  hostName: string;
  seatsLeft: number;
  seatsTotal: number;
  playing: boolean;
}

export function mapInviteCard(wire: Wire): InviteCard {
  return {
    gameId: wire.game_id,
    hostName: wire.host_name,
    seatsLeft: wire.seats_left,
    seatsTotal: wire.seats_total,
    playing: wire.playing,
  };
}

/**
 * The card for a secret invite link, read by the web server from the backend (never from a
 * browser): null for anything that is not a secret token, or that the backend has no card for.
 */
export async function fetchInviteCard(backend: string, token: string): Promise<InviteCard | null> {
  if (!INVITE_TOKEN.test(token)) return null;
  try {
    const response = await fetch(new URL(`/v1/invites/${token}/card`, backend), { cache: 'no-store' });
    if (!response.ok) return null;
    const parsed = card.safeParse(await response.json());
    return parsed.success ? mapInviteCard(parsed.data) : null;
  } catch {
    return null;
  }
}

/** What the card says to the right of the game: who invites you, and how many seats are free. */
export function inviteCardLines(input: InviteCard, gameName: string) {
  // A long name is shortened before the seat count ever is.
  const host = input.hostName.length > 16 ? `${input.hostName.slice(0, 15).trimEnd()}…` : input.hostName;
  const seats = `${input.seatsLeft} ${input.seatsLeft === 1 ? 'seat' : 'seats'} left`;
  const details = input.playing
    ? input.seatsLeft > 0
      ? `Playing now · ${seats}`
      : 'Playing now · join the next round'
    : input.seatsLeft > 0
      ? seats
      : 'Table full · ask for the next round';
  return { title: `Join ${host} for ${gameName}`, details };
}
