import { QueryClient, QueryObserver } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Room } from '@games/api-client';
import { mapRoom } from '@games/api-client/mappers';
import { fixtures } from '@/stories/generated/rooms';
import { floorRoomSource } from '@/features/lounge/world/party-updates';
import { keys } from '@/shared/query-keys';
import { listenForRoomChanges, roomUpdates } from '@/shared/useRoomChanges';

const table = mapRoom(fixtures.find((item) => item.room.game_id === 'uno')!.room);
const host = table.ownerId;
const guest = table.members.find((member) => member.id !== host)!.id;
const party: Room = {
  ...table,
  partyZone: 'garden',
  partyAccess: 'approval',
  status: 'lobby',
  revision: 5,
  members: table.members.map((m) => ({ ...m, isBot: false, seated: true })),
};

function connection(viewer = host) {
  let emit: (payload: unknown) => void = () => {};
  let signal: (state: string) => void = () => {};
  const channel = {
    on: vi.fn((_type, _filter, callback) => {
      emit = (payload) => callback({ payload });
      return channel;
    }),
    subscribe: vi.fn((callback) => {
      signal = callback;
    }),
  };
  const client = {
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: { user: { id: viewer }, access_token: 'test' } },
      })),
    },
    realtime: { setAuth: vi.fn(async () => {}) },
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(async () => 'ok'),
  };
  return {
    client,
    channel,
    source: client as unknown as SupabaseClient,
    emit: (payload: unknown) => emit(payload),
    signal: (state: string) => signal(state),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('private room updates on the party floor', () => {
  it('targets approval hosts and seated players, leaving the open main game to subscribe once', () => {
    const playing = { ...party, status: 'playing' as const };
    expect(floorRoomSource(party, host)?.listen).toBe(true);
    expect(floorRoomSource(party, guest)?.listen).toBe(false);
    expect(floorRoomSource({ ...party, partyAccess: 'link' }, host)?.listen).toBe(false);
    expect(floorRoomSource(playing, guest)?.listen).toBe(true);
    expect(floorRoomSource(playing, guest, party.id)?.listen).toBe(false);
    expect(floorRoomSource(playing, host, party.id)?.listen).toBe(false);
    expect(floorRoomSource(playing, host, 'side')?.listen).toBe(true);
    const spectators = playing.members.map((m) => ({ ...m, seated: false }));
    expect(floorRoomSource({ ...playing, members: spectators }, guest)?.listen).toBe(false);
    expect(floorRoomSource({ ...party, adultConfirmationRequired: true }, host)).toBeNull();
    expect(floorRoomSource({ ...party, status: 'closed' }, host)).toBeNull();
    expect(floorRoomSource(party, 'removed')).toBeNull();
    expect(floorRoomSource(undefined, host)).toBeNull();
  });

  it('reconciles on subscribe and waits for the old channel to close before rejoining', async () => {
    const first = connection();
    const next = connection();
    const closed = Promise.withResolvers<string>();
    first.client.removeChannel.mockReturnValue(closed.promise);
    const updates = { changed: vi.fn(), reconnect: vi.fn() };
    const stop = listenForRoomChanges(first.source, party.id, updates, host);
    await vi.waitFor(() => expect(first.channel.subscribe).toHaveBeenCalledOnce());
    expect(first.client.channel).toHaveBeenCalledWith('room:' + party.id, {
      config: { private: true },
    });
    expect(first.channel.on).toHaveBeenCalledWith(
      'broadcast',
      { event: 'state_changed' },
      expect.any(Function),
    );
    first.signal('SUBSCRIBED');
    first.emit({ roomId: party.id, version: 6 });
    expect(updates.reconnect).toHaveBeenCalledOnce();
    expect(updates.changed).toHaveBeenCalledOnce();
    stop();
    const leave = listenForRoomChanges(next.source, party.id, updates, host);
    first.signal('SUBSCRIBED');
    first.emit({ roomId: party.id, version: 7 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(next.client.channel).not.toHaveBeenCalled();
    expect(updates.reconnect).toHaveBeenCalledOnce();
    expect(updates.changed).toHaveBeenCalledOnce();
    closed.resolve('ok');
    await vi.waitFor(() => expect(next.channel.subscribe).toHaveBeenCalledOnce());
    leave();
    expect(next.client.removeChannel).toHaveBeenCalledOnce();
  });

  it('does not subscribe after a session switch or unmount', async () => {
    const changed = connection(guest);
    const left = connection();
    const updates = { changed: vi.fn(), reconnect: vi.fn() };
    const stop = listenForRoomChanges(changed.source, party.id, updates, host);
    listenForRoomChanges(left.source, party.id, updates, host)();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(changed.client.channel).not.toHaveBeenCalled();
    expect(left.client.channel).not.toHaveBeenCalled();
    stop();
  });

  it.each(['behind', 'current', 'denied', 'left'])(
    'keeps the latest pulse and broadcast through a pending authorized read (%s)',
    async (scenario) => {
      vi.stubGlobal('document', { visibilityState: 'visible' });
      vi.stubGlobal('navigator', { onLine: true });
      const cache = new QueryClient();
      const key = keys.room(party.id);
      const first = Promise.withResolvers<Room>();
      const fetch = vi
        .fn(async () => ({ ...party, revision: 8 }))
        .mockReturnValueOnce(first.promise);
      const observer = new QueryObserver(cache, {
        queryKey: key,
        queryFn: fetch,
        initialData: party,
        staleTime: Infinity,
        retry: false,
      });
      const unsubscribe = observer.subscribe(() => {});
      const updates = roomUpdates(cache, party.id, 'room');
      try {
        const pending = observer.refetch();
        const pulse = (version: number) => updates.changed({ roomId: party.id, version });
        pulse(6);
        updates.changed({ roomId: party.id, version: 7, partyRequests: [{ name: 'untrusted' }] });
        pulse(8);
        expect(fetch).toHaveBeenCalledOnce();
        expect(cache.getQueryData(key)).toEqual(party);
        if (scenario === 'left') updates.stop();
        if (scenario === 'denied') first.reject(new Error('removed'));
        else first.resolve({ ...party, revision: scenario === 'current' ? 8 : 6 });
        await pending;
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(fetch).toHaveBeenCalledTimes(scenario === 'behind' ? 2 : 1);
        if (scenario === 'behind' || scenario === 'current') {
          expect(cache.getQueryData(key)).toEqual({ ...party, revision: 8 });
        }
        expect(cache.getQueryData(keys.screen(party.id))).toBeUndefined();
      } finally {
        updates.stop();
        unsubscribe();
        cache.clear();
      }
    },
  );
});
