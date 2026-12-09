'use client';
import { useEffect } from 'react';
import type { Room } from '@games/api-client';
import { useSoundChoice } from '@/shared/sound';

/**
 * Game sounds for a room's moments (house-party plan C12): the deal, your turn, the result,
 * taking a seat, marking ready and someone sitting down. The work (`room-moments.ts`) loads
 * only once sounds are on. A `quiet` page states its own progress (a tarot reading, an
 * organiser's draw): it has no turns or results to sound, and never offers them.
 *
 * Also says whether to offer sounds: on the results of a match you played, until you answer.
 * Never mid-game, where a banner would move a table laid out to fit a phone.
 */
export function useRoomSounds(room: Room | undefined, selfId: string, quiet: boolean) {
  const choice = useSoundChoice();
  useEffect(() => {
    if (!room || !selfId || quiet || choice !== 'on') return;
    void import('./room-moments').then((module) => module.observe(room, selfId), () => undefined);
  }, [room, selfId, quiet, choice]);
  const played = Boolean(
    room && room.status === 'finished' && room.game?.players.some((player) => player.id === selfId),
  );
  return { offer: played && !quiet && choice === null, on: choice === 'on' };
}
