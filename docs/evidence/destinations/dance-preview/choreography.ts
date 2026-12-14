import type { Party, PartyPulse } from '@games/api-client';
import { you } from 'local:visitors';

/**
 * Simulated heartbeat. Mira and Dev lead, Tara waits for a step to mirror.
 * The visitor and Tara stop as soon as an idle heartbeat comes in. Dancing
 * never writes to the tables, position or other spontaneous guest actions.
 */
export function pulse(party: Party, body: PartyPulse, now: number): Party {
  return {
    ...party,
    beatMs: Math.floor(now) % 8000,
    people: party.people.map((guest) => ({
      ...guest,
      dance:
        guest.id === you.id || guest.id === 'tara'
          ? (body.dance ?? null)
          : guest.id === 'mira'
            ? 'sway'
            : guest.id === 'dev'
              ? 'bounce'
              : null,
    })),
  };
}
