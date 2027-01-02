import { useSyncExternalStore } from 'react';
import type { Store } from './model/store';

export const useStore = <T>(store: Pick<Store<T>, 'subscribe' | 'snapshot'>) =>
  useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
