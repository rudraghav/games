'use client';
import { Volume2 } from 'lucide-react';
import { Button } from '@games/ui';
import { playSound, setSounds } from './sound';

/**
 * The offer of game sounds on the results of a person's first game (the owner's decision: off
 * by default, offered once). It shows until answered; either answer is saved on this device,
 * which hides it for good. A room's Options and the lounge's settings change the choice later.
 * Loaded on demand. Its buttons are quiet (secondary, ghost): the rematch stays the one filled
 * button in view.
 */
export function SoundOffer() {
  return (
    <section className="sound-offer" aria-labelledby="sound-offer-title">
      <Volume2 size={18} aria-hidden="true" />
      <p id="sound-offer-title">Turn on game sounds?</p>
      <div className="sound-offer-actions">
        <Button
          variant="secondary"
          onClick={() => {
            setSounds(true);
            playSound('ready');
          }}
        >
          Turn on
        </Button>
        <Button variant="ghost" onClick={() => setSounds(false)}>
          Not now
        </Button>
      </div>
    </section>
  );
}
