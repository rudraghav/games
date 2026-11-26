'use client';
import Link from 'next/link';
import { Button, Wordmark } from '@games/ui';

/**
 * Shown before anything of a room that uses the 18+ edition while the server says
 * this viewer has not confirmed (`room.adultConfirmationRequired`): no lobby,
 * table, chat or prompt appears, and the server holds the adult text back until
 * Continue records the confirmation.
 */
export function AdultsOnlyGate({
  gameName,
  onContinue,
  confirming,
  onLeave,
  leaving,
  error,
}: {
  gameName: string;
  onContinue: () => void;
  confirming: boolean;
  onLeave: () => void;
  leaving: boolean;
  error?: string | null;
}) {
  return (
    <main className="center-state adults-gate" aria-labelledby="adults-gate-title">
      <Link href="/">
        <Wordmark />
      </Link>
      <span className="adults-badge">18+</span>
      <h1 className="heading-md" id="adults-gate-title">
        This room uses the 18+ edition. Continue?
      </h1>
      <p className="muted">
        {gameName}’s naughty edition has prompts for adults only. Continue only if you are 18 or
        older. Anyone can pass on any prompt.
      </p>
      {error ? (
        <p className="muted" role="alert">
          {error}
        </p>
      ) : null}
      <div className="adults-gate__actions">
        <Button onClick={onContinue} pending={confirming} disabled={leaving}>
          Continue
        </Button>
        <Button variant="secondary" pending={leaving} disabled={confirming} onClick={onLeave}>
          Leave the room
        </Button>
      </div>
    </main>
  );
}
