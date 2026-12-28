'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiError, type Room } from '@games/api-client';
import { api } from '@/lib/session';
import { keys } from '@/shared/query-keys';
import { useRoomChanges } from '@/shared/useRoomChanges';
import { acceptRoomSnapshot } from '../room-snapshot';

/**
 * A shared screen's live room. It follows the room the way the room page does
 * (the private realtime channel, polling as a fallback), but reads only the
 * public screen projection. It never sends a heartbeat, so a screen left on a
 * TV does not keep anyone "connected", and it never drives bots.
 */
export function useRoomScreen(id: string) {
  const [live, setLive] = useState(false);
  const me = useQuery({ queryKey: keys.me, queryFn: () => api.me() });
  const screen = useQuery({
    queryKey: keys.screen(id),
    queryFn: () => api.screen(id),
    structuralSharing: (current, incoming) =>
      acceptRoomSnapshot(current as Room | undefined, incoming as Room),
    // A quiz's answered count must move within a few seconds without realtime.
    refetchInterval: live ? 15000 : 3000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    retry: (count, error) => count < 2 && (!(error instanceof ApiError) || error.status >= 500),
  });
  useRoomChanges(id, { view: 'screen', setLive });
  return { screen, me, live };
}
