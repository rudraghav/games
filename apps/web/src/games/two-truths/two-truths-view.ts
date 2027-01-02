import type { Player, TwoTruthsDetails, TwoTruthsReveal } from '@games/api-client';
import { rankByTotal } from '../shared/ranking';

/** The seats voting this round: everyone but the spotlight. */
export function voters(players: Player[], spotlight: string) {
  return players.filter((player) => player.id !== spotlight).map((player) => player.id);
}

/** Who voted for each shown statement, in the order they voted. Public only after a reveal. */
export function votesByStatement(reveal: TwoTruthsReveal) {
  const rows: string[][] = [[], [], []];
  for (const id of reveal.voted) {
    const vote = reveal.votes[id];
    if (vote !== null && vote !== undefined) rows[vote].push(id);
  }
  return rows;
}

/** Voters who had not voted when the lie was revealed early. */
export function unvoted(reveal: TwoTruthsReveal) {
  return Object.entries(reveal.votes)
    .filter(([, vote]) => vote === null)
    .map(([id]) => id);
}

export type Standing = { id: string; rank: number; total: number; round: number | null };

/** Every seat, highest total first then seat order; equal totals share a rank. */
export function standings(data: TwoTruthsDetails, players: Player[]): Standing[] {
  const reveal = data.reveal;
  const rows = players.map((player) => ({
    id: player.id,
    total: data.scores[player.id] ?? player.score,
    round: reveal ? (reveal.points[player.id] ?? 0) : null,
  }));
  return rankByTotal(rows);
}
