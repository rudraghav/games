import type { Player, WouldRatherResult, WouldRatherSide } from '@games/api-client';
import { nameList } from '../shared/turn-state';

/**
 * A Would you rather reveal as the table says it: who picked each side (the
 * viewer first, then seat order), who passed, the majority in words and who
 * guessed it. Every fact is the server's revealed result; nothing is inferred.
 */
export function splitView(result: WouldRatherResult, players: Player[], selfId: string) {
  const order = [...players].sort((x, y) => Number(y.id === selfId) - Number(x.id === selfId));
  const picked = (choice: string) =>
    order.filter((player) => result.choices[player.id] === choice).map((player) => player.id);
  const sides: Record<WouldRatherSide, string[]> = { a: picked('a'), b: picked('b') };
  const passed = picked('pass');
  const right = order
    .filter((player) => (result.points[player.id] ?? 0) > 0)
    .map((player) => player.id);
  const { a, b } = result.tallies;
  return {
    sides,
    passed,
    right,
    /** The majority in words; `text` adds the option itself where the split is not shown beside it. */
    headline(text?: (side: WouldRatherSide) => string) {
      if (result.answer)
        return `Most picked ${result.answer.toUpperCase()}${text ? ` · ${text(result.answer)}` : ''} (${Math.max(a, b)} to ${Math.min(a, b)})`;
      if (!a && !b) return 'Everyone passed. No points this round.';
      return `An even split, ${a} each. No points this round.`;
    },
    rightLine(name: (id: string) => string) {
      if (!result.answer) return 'With no majority, nobody scores.';
      if (!right.length) return 'Nobody guessed the majority.';
      return `Guessed right: ${nameList(right.map(name), 6)} (+1${right.length > 1 ? ' each' : ''})`;
    },
  };
}
