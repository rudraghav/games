import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { Room } from '@games/api-client';
import type { Destination } from '@/shared/lounge-path';

/** A pending visitor has no floor presence, so the host needs the private
 * room signal. A seated player can also see their turn while on the floor.
 * Passive guests follow pulse revisions. The open main game owns its topic. */
export function floorRoomSource(room: Room | undefined, viewer?: string, playing?: string) {
  if (!viewer || !room?.partyZone || room.status === 'closed' || room.adultConfirmationRequired)
    return null;
  const member = room.members.find((person) => person.id === viewer && !person.isBot);
  if (!member) return null;
  const approving = room.ownerId === viewer && room.partyAccess === 'approval';
  const waitingForTurn = room.status === 'playing' && member.seated;
  return {
    view: 'floor' as const,
    viewer,
    listen: playing !== room.id && (approving || waitingForTurn),
  };
}

/** A hint can only bring forward the next checked request. Never merge
 * a broadcast into the floor, the guest list or voice permissions. */
export function listenForPartyChanges(
  client: SupabaseClient | null,
  room: string,
  zone: Destination,
  viewer: string,
  wake: () => void,
) {
  let closed = false;
  let channel: RealtimeChannel | undefined;
  if (client) {
    void (async () => {
      const { data } = await client.auth.getSession();
      const current = data.session;
      if (closed || !current || current.user.id !== viewer) return;
      await client.realtime.setAuth(current.access_token);
      if (closed) return;
      channel = client.channel(`party:${room}:${zone}:${viewer}`, { config: { private: true } });
      channel
        .on('broadcast', { event: 'party_changed' }, () => {
          if (!closed) wake();
        })
        .subscribe();
    })().catch(() => {
      // The normal snapshot heartbeat works on its own during an outage.
    });
  }
  return () => {
    closed = true;
    if (channel && client) void client.removeChannel(channel).catch(() => {});
  };
}
