'use client';
import { lazy, Suspense, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { loungeDocked, onLoungeDock } from '@/shared/lounge-dock-signal';

// Loads only once this tab has entered the lounge; other visitors never fetch it.
const LoungePip = lazy(() => import('@/features/lounge/world/LoungePip'));

/** The lounge's mini map on game and table pages while you are still in the lounge. */
export function LoungeDockSlot() {
  const docked = useSyncExternalStore(onLoungeDock, loungeDocked, () => false);
  const path = usePathname();
  if (!docked || !path || path === '/lounge') return null;
  return (
    <Suspense fallback={null}>
      <LoungePip path={path} />
    </Suspense>
  );
}
