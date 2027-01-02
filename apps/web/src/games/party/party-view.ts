import type { partyDetails, Player } from '@games/api-client';
import { nameList, plural } from '@/shared/words';

export type PartyDetails = ReturnType<typeof partyDetails>;

/** The three modes that share one prompt-and-reveal flow. */
export const partyTitles: Record<PartyDetails['mode'], string> = {
  'spill-or-chill': 'Spill or Chill',
  'most-likely': 'Most Likely',
  'hot-seat': 'Hot Seat',
};

/**
 * A reveal in one line, or null before there is one. The phones and the TV both print it,
 * each with its own way of naming a seat; `showPoints` adds what a Most Likely win earned.
 */
export function partyHeadline(
  data: PartyDetails,
  players: readonly Player[],
  name: (id: string) => string,
  { showPoints = false }: { showPoints?: boolean } = {},
): string | null {
  const { mode, result } = data;
  if (!result) return null;
  if (mode === 'most-likely') {
    const top = Math.max(0, ...Object.values(result.tallies));
    if (!top) return 'Everyone passed. No points this round.';
    const leaders = players.filter((player) => result.tallies[player.id] === top);
    const names = nameList(
      leaders.map((player) => name(player.id)),
      4,
    );
    return `Most likely: ${names} · ${plural(top, 'vote')}${leaders.length > 1 ? ' each' : ''}${showPoints ? ' (+1)' : ''}`;
  }
  if (mode === 'hot-seat') {
    if (result.answer === 'pass') return `${name(data.spotlight)} passed. No points this round.`;
    const option = result.answer === 'a' ? data.options[0] : data.options[1];
    const right = Object.values(result.points).filter((points) => points > 0).length;
    return `${name(data.spotlight)} chose ${result.answer?.toUpperCase()} · ${option}. ${plural(right, 'correct prediction')}.`;
  }
  const answer = result.choices[data.spotlight];
  return `${name(data.spotlight)} ${answer === 'share' ? 'spilled (+1)' : answer === 'chill' ? 'chilled (+1)' : 'passed (no point)'}.`;
}
