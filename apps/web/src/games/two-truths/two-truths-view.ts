import type { Player, TwoTruthsDetails, TwoTruthsReveal } from '@games/api-client';

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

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
  const rows = players.map((player, seat) => ({
    seat,
    id: player.id,
    total: data.scores[player.id] ?? player.score,
    round: reveal ? (reveal.points[player.id] ?? 0) : null,
  }));
  rows.sort((a, b) => b.total - a.total || a.seat - b.seat);
  return rows.map(({ seat, ...row }) => {
    void seat; // Seat order only breaks ties above.
    return { ...row, rank: rows.findIndex((other) => other.total === row.total) + 1 };
  });
}
