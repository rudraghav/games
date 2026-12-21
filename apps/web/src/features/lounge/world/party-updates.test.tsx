import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { listenForPartyChanges } from './party-updates';

function stub(user = 'me') {
  let notify: (data: unknown) => void = () => {};
  const channel = {
    on: vi.fn((_kind, _filter, handler) => {
      notify = handler;
      return channel;
    }),
    subscribe: vi.fn(),
  };
  const client = {
    channel: vi.fn(() => channel),
    auth: {
      getSession: async () => ({ data: { session: { user: { id: user }, access_token: 'test' } } }),
    },
    realtime: { setAuth: vi.fn(async () => {}) },
    removeChannel: vi.fn(async () => {}),
  };
  const wake = vi.fn();
  const stop = listenForPartyChanges(
    client as unknown as SupabaseClient,
    'party-id',
    'reef',
    'me',
    wake,
  );
  return { wake, channel, client, stop, notify: (data: unknown) => notify(data) };
}

describe('private floor changes', () => {
  it('only subscribes to the current personal private topic and discards payloads', async () => {
    const { wake, channel, client, stop, notify } = stub();
    await vi.waitFor(() => expect(channel.subscribe).toHaveBeenCalledOnce());
    expect(client.channel).toHaveBeenCalledWith('party:party-id:reef:me', {
      config: { private: true },
    });
    expect(channel.on).toHaveBeenCalledWith(
      'broadcast',
      { event: 'party_changed' },
      expect.any(Function),
    );
    notify({ voicePeers: ['untrusted'], x: 10 });
    expect(wake.mock.calls).toEqual([[]]);
    stop();
    expect(client.removeChannel).toHaveBeenCalledWith(channel);
    notify({});
    expect(wake).toHaveBeenCalledOnce();
  });

  it('never subscribes on identity change or late authentication after leaving', async () => {
    const other = stub('other');
    const gone = stub();
    gone.stop();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(other.client.channel).not.toHaveBeenCalled();
    expect(gone.client.channel).not.toHaveBeenCalled();
    other.stop();
  });
});
