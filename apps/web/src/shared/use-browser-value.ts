'use client';
import { useSyncExternalStore } from 'react';

const never = () => () => undefined;

/**
 * A value only the browser knows and that does not change while the page is open. The
 * server and the first client render both use `server`. Read a plain value: a new object
 * on every read would render for ever.
 */
export function useBrowserValue<T extends string | number | boolean | null>(
  read: () => T,
  server: T,
): T {
  return useSyncExternalStore(never, read, () => server);
}

/** The page's own origin; empty until the browser answers. */
export const useOrigin = () => useBrowserValue(() => window.location.origin, '');

/** Whether this device has a share sheet. */
export const useCanShare = () =>
  useBrowserValue<boolean>(() => typeof navigator.share === 'function', false);

function subscribeToNetwork(notify: () => void) {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
}

export const useOnline = () =>
  useSyncExternalStore(
    subscribeToNetwork,
    () => navigator.onLine,
    () => true,
  );
