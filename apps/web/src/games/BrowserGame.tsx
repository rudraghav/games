'use client';

import { useEffect, useRef } from 'react';
import { setSounds, soundsOn } from '@/shared/sound';
import type { StartGame } from './arcade-kit/host';
import { browserGame, type BrowserGameId } from './browser-games';

// Each game is its own download, fetched only when its page opens.
const loaders: Record<BrowserGameId, () => Promise<StartGame>> = {
  'last-local': () => import('./last-local/mount').then((module) => module.mount),
  'cinder-cross': () => import('./cinder-cross/start').then((module) => module.startTown),
  'tanker-yard': () => import('./tanker-yard/start').then((module) => module.startYard),
};

/** The page of a browser-only game: loads it, starts it, and frees it on leaving. */
export function BrowserGame({ id }: { id: BrowserGameId }) {
  const host = useRef<HTMLDivElement>(null);
  const name = browserGame(id)?.name ?? 'the game';
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let left = false;
    let dispose: (() => void) | undefined;
    void loaders[id]()
      .then((start) => {
        if (!left) dispose = start(el, { soundsOn, setSounds });
      })
      .catch((error: unknown) => {
        if (left) return;
        console.error(`${name} did not start`, error);
        const back = document.createElement('a');
        back.href = '/#games';
        back.textContent = 'Back to Games';
        el.replaceChildren(`Could not load ${name}. Reload to try again. `, back);
      });
    return () => {
      left = true;
      dispose?.();
    };
  }, [id, name]);
  return <div ref={host}>Loading {name}…</div>;
}
