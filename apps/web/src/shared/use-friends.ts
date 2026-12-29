'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Friends } from '@games/api-client/friends';
import { api, passiveApi } from '@/lib/session';
import { keys } from './query-keys';

/** Your friends and the people asking to be. Reading never creates a guest. */
export function useFriends({ enabled = true, every }: { enabled?: boolean; every?: number } = {}) {
  return useQuery({
    queryKey: keys.friends,
    queryFn: () => passiveApi.friends(),
    enabled,
    refetchInterval: every ?? false,
    refetchOnWindowFocus: every ? 'always' : false,
  });
}

/** Ask, accept, decline or remove. `busy` is the person being answered. */
export function useFriendActions() {
  const cache = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  async function run(id: string, act: () => Promise<Friends>) {
    setBusy(id);
    setError('');
    try {
      const next = await act();
      await cache.cancelQueries({ queryKey: keys.friends });
      cache.setQueryData(keys.friends, next);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Please try again.');
      void cache.invalidateQueries({ queryKey: keys.friends });
      return false;
    } finally {
      setBusy(null);
    }
  }
  return {
    busy,
    error,
    add: (id: string) => run(id, () => api.addFriend(id)),
    remove: (id: string) => run(id, () => api.removeFriend(id)),
  };
}
