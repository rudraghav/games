import type { ActionOption, Player, QuizDetails } from '@games/api-client';

/** Each option keeps a printed letter, so a pick can be named without colour. */
export const optionLetters = ['A', 'B', 'C', 'D'] as const;

/** Offered `answer` actions by option index (the action's `choice` digit). */
export function answerOptions(actions: ActionOption[]) {
  return new Map(
    actions
      .filter((option) => option.value.type === 'answer' && option.value.choice != null)
      .map((option) => [Number(option.value.choice), option] as const),
  );
}

export const findAction = (actions: ActionOption[], type: string) =>
  actions.find((option) => option.value.type === type);

export type PickResult = 'right' | 'wrong' | 'none';

export type Standing = {
  id: string;
  /** 1 for the leader; equal totals share a rank. */
  rank: number;
  total: number;
  correct: number;
  /** This question's pick and points, once revealed. */
  pick: number | null;
  result: PickResult | null;
  points: number;
  first: boolean;
  answered: boolean;
};

/**
 * Every seat with its total and, after a reveal, its pick and points on that
 * question. Highest total first, then seat order; equal totals share a rank.
 * Before a reveal only whether a seat has answered is known, never what.
 */
export function standings(data: QuizDetails, players: Player[]): Standing[] {
  const reveal = data.reveal;
  const rows = players.map((player, seat) => {
    const pick = reveal ? (reveal.picks[player.id] ?? null) : null;
    return {
      seat,
      id: player.id,
      total: data.scores[player.id] ?? player.score,
      correct: data.correctCounts[player.id] ?? player.count,
      pick,
      result: reveal
        ? pick === null
          ? ('none' as const)
          : pick === reveal.correct
            ? ('right' as const)
            : ('wrong' as const)
        : null,
      points: reveal ? (reveal.points[player.id] ?? 0) : 0,
      first: reveal?.firstCorrect === player.id,
      answered: (reveal ? reveal.answered : data.answered).includes(player.id),
    };
  });
  rows.sort((a, b) => b.total - a.total || a.seat - b.seat);
  return rows.map((row) => {
    const { seat, ...rest } = row;
    void seat; // Seat order only breaks ties above; it is not shown.
    return { ...rest, rank: rows.findIndex((other) => other.total === row.total) + 1 };
  });
}

/** How many seats picked each option, after a reveal. Public once revealed. */
export function pickCounts(data: QuizDetails) {
  const counts = [0, 0, 0, 0];
  for (const pick of Object.values(data.reveal?.picks ?? {})) if (pick !== null) counts[pick] += 1;
  return counts;
}

/** A pick in words: "B, right", "C, wrong" or "No answer". */
export function pickWords(row: Pick<Standing, 'pick' | 'result'>) {
  if (row.result === null) return '';
  if (row.pick === null) return 'No answer';
  return `${optionLetters[row.pick]}, ${row.result === 'right' ? 'right' : 'wrong'}`;
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;
