'use client';
import { useQuery } from '@tanstack/react-query';
import type { createLoungeAccessApi } from '@games/api-client/lounge-access';
import { passiveToken, sessionToken } from '@/lib/session';
import { keys } from './query-keys';

/**
 * Whether the live lounge is open to this player. The server's feature flag decides
 * (`GET /v1/lounge/zones`, `may_enter`); while it says no, no lounge link appears anywhere.
 * It never creates a guest: only a player this browser already knows is asked, so the public home page
 * uses the server’s everyone setting to advertise open destinations before play. Shared by the home page, the room and
 * `/lounge`; nothing here loads the lounge itself.
 */
export function useLoungeZones(enabled: boolean) {
  const zones = useQuery({
    queryKey: keys.loungeZones,
    // Never creates a guest: only a player this browser already knows is asked.
    queryFn: async () => (await client('passive')).loungeZones(),
    enabled,
    staleTime: 60000,
    retry: false,
  });
  return zones.data;
}

export function useLoungeOpen(enabled: boolean) {
  return Boolean(useLoungeZones(enabled)?.some((zone) => zone.mayEnter));
}

type LoungeAccess = ReturnType<typeof createLoungeAccessApi>;
const clients = new Map<string, Promise<LoungeAccess>>();
function client(kind: 'session' | 'passive') {
  let found = clients.get(kind);
  if (!found) {
    // Loaded on demand, so pages that show a lounge link carry none of its code up front.
    found = import('@games/api-client/lounge-access').then((module) =>
      module.createLoungeAccessApi(kind === 'session' ? sessionToken : passiveToken),
    );
    clients.set(kind, found);
  }
  return found;
}
/** The lounge calls other pages make (the flag, listing, room bans), with the usual session. */
export const loungeAccess = () => client('session');

/** The lounge's one route. */
export const LOUNGE_PATH = '/lounge';

/**
 * The listing toggle in a room's Options: shown to the host only while the lounge is open to
 * them; enabled for a Google-linked host in a multiplayer room. A game with no lounge table yet is
 * refused by the server in words, so this list never drifts from its registry.
 * Unlisting always works, so a listed room can always be taken back.
 */
export function listingControl(input: {
  host: boolean;
  anonymous: boolean;
  loungeOpen: boolean;
  solo: boolean;
  closed: boolean;
  listed: boolean;
}) {
  if (!input.host || input.solo || (!input.loungeOpen && !input.listed)) return { shown: false as const };
  const reason = input.anonymous
    ? 'Link a Google account to list a room in the lounge.'
    : input.closed
      ? 'This room has closed.'
      : null;
  return {
    shown: true as const,
    enabled: input.listed || reason === null,
    reason: input.listed ? null : reason,
  };
}

/**
 * What removing someone from a room does mid-match, in words for the confirm dialog. Matches
 * the server's `removal.seat_rule`: a bot takes the seat in games with bots; the match ends
 * for games without bots and for Two truths, whose rounds are the removed person's own.
 */
export function removalEffect(game: { id: string; botsSupported: boolean }, playing: boolean, seated: boolean) {
  if (!playing || !seated) return 'They leave the room. Nothing else changes.';
  if (game.id === 'two-truths' || !game.botsSupported)
    return 'The match ends for everyone and the room goes back to the lobby. It won’t be scored.';
  return 'A bot takes their seat with their cards and score, and the match carries on.';
}
