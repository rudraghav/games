'use client';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, type Room } from '@games/api-client';
import { api, ensureSession, supabase } from '@/lib/session';
import { keys } from '@/shared/query-keys';
import { acceptRoomSnapshot } from '../room-snapshot';

/**
 * A shared screen's live room. It follows the room the way the room page does
 * (the private realtime channel, polling as a fallback), but reads only the
 * public screen projection. It never sends a heartbeat, so a screen left on a
 * TV does not keep anyone "connected", and it never drives bots.
 */
export function useRoomScreen(id: string) {
  const cache = useQueryClient();
  const [live, setLive] = useState(false);
  const me = useQuery({ queryKey: keys.me, queryFn: () => api.me() });
  const screen = useQuery({
    queryKey: keys.screen(id),
    queryFn: () => api.screen(id),
    structuralSharing: (current, incoming) =>
      acceptRoomSnapshot(current as Room | undefined, incoming as Room),
    // A quiz's answered count must move within a few seconds without realtime.
    refetchInterval: live ? 15000 : 3000,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    retry: (count, error) => count < 2 && (!(error instanceof ApiError) || error.status >= 500),
  });
  useEffect(() => {
    let cancelled = false;
    const client = supabase;
    const channel = client?.channel(`room:${id}`, { config: { private: true } });
    if (channel && client)
      void ensureSession()
        .then(async () => {
          if (cancelled) return;
          const token = (await client.auth.getSession()).data.session?.access_token;
          await client.realtime.setAuth(token);
          channel
            .on('broadcast', { event: 'state_changed' }, () => {
              void cache.invalidateQueries({ queryKey: keys.screen(id) });
            })
            .subscribe((status) => {
              if (!cancelled) setLive(status === 'SUBSCRIBED');
            });
        })
        .catch(() => {
          if (!cancelled) setLive(false);
        });
    return () => {
      cancelled = true;
      if (channel && client) void client.removeChannel(channel);
    };
  }, [cache, id]);
  return { screen, me, live };
}
