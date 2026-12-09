'use client';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button } from '@games/ui';
import { playSound } from '@/shared/sound';

/**
 * The shared 3-2-1 before a match. Everyone sees the same count: it follows the server's
 * `startsIn` (seconds, relative, so a wrong phone clock doesn't matter) and re-syncs on each
 * room update, so a restart (someone sat down) shows at once. At zero the host's page starts
 * the match; everyone else sees "Dealing…" until it does. The host can cancel. With reduced
 * motion the number simply changes.
 */
export function StartCountdown({
  startsIn,
  host,
  onCancel,
  onDone,
}: {
  startsIn: number;
  host: boolean;
  onCancel: () => void;
  onDone: () => void;
}) {
  const [left, setLeft] = useState(() => Math.ceil(startsIn));
  const deadline = useRef(0);
  const fired = useRef(false);
  const heard = useRef<number | null>(null);
  const done = useEffectEvent(() => onDone());
  useEffect(() => {
    deadline.current = performance.now() + startsIn * 1000;
    fired.current = false;
    const tick = () => {
      const remaining = (deadline.current - performance.now()) / 1000;
      const count = Math.max(0, Math.ceil(remaining));
      // A soft knock for each number, and a rising three at zero (if sounds are on).
      if (count !== heard.current) {
        heard.current = count;
        playSound(count > 0 ? 'tick' : 'go');
      }
      setLeft(count);
      if (remaining <= 0 && !fired.current) {
        fired.current = true;
        done();
      }
    };
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [startsIn]);
  return (
    <div className="start-countdown" role="status" aria-live="assertive">
      <p className="start-countdown__label">{left > 0 ? 'Starting in' : 'Dealing…'}</p>
      {left > 0 ? (
        <p className="start-countdown__number" key={left} aria-label={`${left}`}>
          {left}
        </p>
      ) : null}
      {host && left > 0 ? (
        <Button variant="secondary" onClick={onCancel}>
          Wait, not yet
        </Button>
      ) : null}
    </div>
  );
}
