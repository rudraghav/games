'use client';

import { useEffect, useRef } from 'react';
import { setSounds, soundsOn } from '@/shared/sound';

export function Practice() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let finished = false;
    let dispose: (() => void) | undefined;
    void import('@/games/last-local/mount')
      .then(({ mount }) => {
        if (!finished) dispose = mount(el, { soundsOn, setSounds });
      })
      .catch(() => {
        if (finished) return;
        const back = document.createElement('a');
        back.href = '/#games';
        back.textContent = 'Back to Games';
        el.replaceChildren('Could not load Last Local. Reload to try again. ', back);
      });
    return () => {
      finished = true;
      dispose?.();
    };
  }, []);
  return <div ref={host}>Loading Last Local…</div>;
}
