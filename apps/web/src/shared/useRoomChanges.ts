'use client';
import { useCallback, useEffect, useRef } from 'react';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { Room } from '@games/api-client';
import { sessionToken, supabase } from '@/lib/session';
import { keys } from './query-keys';
import { roomChanges } from './room-changes';

export const roomWrite = (id: string) => ['room-write', id] as const;

type Status = (active: boolean) => void;
type RoomSource =
  { view: 'room' | 'screen'; setLive: Status } | { view: 'floor'; viewer: string; listen: boolean };

export function roomUpdates(cache: QueryClient, id: string, view: 'room' | 'screen') {
  const queryKey = keys[view](id);
  return roomChanges(id, {
    revision: () => cache.getQueryData<Room>(queryKey)?.revision,
    refreshing: () => cache.getQueryState(queryKey)?.fetchStatus === 'fetching',
    saving: () => view === 'room' && cache.isMutating({ mutationKey: roomWrite(id) }) > 0,
    visible: () => document.visibilityState === 'visible' && navigator.onLine,
    async refresh() {
      await cache.refetchQueries(
        { queryKey, exact: true, type: 'active' },
        { cancelRefetch: false },
      );
      const state = cache.getQueryState(queryKey);
      return state?.status === 'success' && state.fetchStatus === 'idle';
    },
  });
}

// The SDK can return a channel that is still leaving when switching between
// the floor and its main game. Wait for that exact topic before rejoining.
const leaving = new Map<string, Promise<unknown>>();

export function listenForRoomChanges(
  client: SupabaseClient,
  id: string,
  changes: Pick<ReturnType<typeof roomChanges>, 'changed' | 'reconnect'>,
  viewer?: string,
  setLive?: Status,
) {
  const topic = 'room:' + id;
  let stopped = false;
  let channel: RealtimeChannel | undefined;
  void (async () => {
    await leaving.get(topic);
    if (stopped) return;
    let token;
    if (viewer) {
      // A floor listener can only use the already verified member's session.
      const { data } = await client.auth.getSession();
      if (data.session?.user.id !== viewer) return;
      token = data.session.access_token;
    } else token = await sessionToken();
    if (stopped || !token) return;
    await client.realtime.setAuth(token);
    if (stopped) return;
    channel = client.channel(topic, { config: { private: true } });
    channel
      .on('broadcast', { event: 'state_changed' }, ({ payload }) => {
        if (!stopped) changes.changed(payload);
      })
      .subscribe((status) => {
        if (stopped) return;
        setLive?.(status === 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') changes.reconnect();
      });
  })().catch(() => {
    if (!stopped) setLive?.(false);
  });
  return () => {
    stopped = true;
    if (!channel) return;
    const done = client.removeChannel(channel).catch(() => {});
    leaving.set(topic, done);
    void done.then(() => {
      if (leaving.get(topic) === done) leaving.delete(topic);
    });
  };
}

/** A floor pulse and a private notification can cover the same change.
 * Both feed one active room read. The shared screen keeps its own projection. */
export function useRoomChanges(id: string, source: RoomSource | null) {
  const cache = useQueryClient();
  const current = useRef<ReturnType<typeof roomChanges> | null>(null);
  const view = source?.view;
  const viewer = source?.view === 'floor' ? source.viewer : undefined;
  const listen = source?.view === 'floor' ? source.listen : true;
  const setLive = source?.view === 'floor' ? undefined : source?.setLive;

  useEffect(() => {
    if (!view) return;
    const changes = roomUpdates(cache, id, view === 'screen' ? 'screen' : 'room');
    current.current = changes;
    if (listen) window.addEventListener('online', changes.reconnect);
    const stop =
      listen && supabase ? listenForRoomChanges(supabase, id, changes, viewer, setLive) : undefined;
    return () => {
      current.current = null;
      changes.stop();
      window.removeEventListener('online', changes.reconnect);
      stop?.();
    };
  }, [cache, id, listen, setLive, view, viewer]);

  return useCallback(
    (version: number) => {
      current.current?.changed({ roomId: id, version });
    },
    [id],
  );
}
