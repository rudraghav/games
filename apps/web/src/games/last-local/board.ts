import {
  contractMask,
  contractStart,
  contractProgress,
  contracts,
  type ContractStart,
} from './contracts';
import type { SimState } from './sim-model';
import type { Arena } from './types';

export const bonus = 20;
export const stars = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);

// Credit each task once per visit. Career marks are cosmetic and never pay out.
export function startBoard(s: SimState) {
  return { start: contractStart(s), mask: 0 };
}
type Board = { start: ContractStart; mask: number };
export function advanceBoard(s: SimState, board: Board) {
  if (board.mask === 7 || s.player.hp <= 0) return;
  const next = contractMask(s, board.start, board.mask);
  const earned = next ^ board.mask;
  if (!earned) return;
  board.mask = next;
  const reward = stars(earned) * bonus;
  s.player.scrap += reward;
  const titles = board.start.goals.filter((_, i) => earned & (1 << i)).map((g) => g.name);
  return titles.join(' + ') + ' · +' + reward + ' scrap';
}

export function boardRows(
  map: Arena,
  swarm: boolean,
  marks: number,
  run?: { s: SimState; board: Board },
) {
  const rows = run
    ? contractProgress(run.s, run.board.start, run.board.mask)
    : contracts(map, swarm).map((goal, i) => ({
        ...goal,
        done: Boolean(marks & (1 << i)),
        value: 0,
      }));
  return (
    '<ol class="ll-jobs">' +
    rows
      .map(
        (g, i) =>
          '<li data-earned="' +
          g.done +
          '"><span>' +
          (g.done ? '★' : '0' + (i + 1)) +
          '</span><div><b>' +
          g.name +
          '</b><small>' +
          g.hint +
          '</small></div><strong>' +
          (g.done
            ? run
              ? 'Paid'
              : 'Done'
            : run && g.target > 1
              ? g.value + ' / ' + g.target
              : '+' + bonus) +
          '</strong></li>',
      )
      .join('') +
    '</ol>'
  );
}

const key = 'games.last-local.contracts.v1';
export function records() {
  const earned = new Map<string, number>();
  const read = (id: string) => {
    let bits = earned.get(id) ?? 0;
    try {
      const value = Number(localStorage.getItem(key + '.' + id));
      if (Number.isInteger(value) && value >= 0 && value <= 7) bits |= value;
    } catch {
      /* Storage is optional. */
    }
    earned.set(id, bits);
    return bits;
  };
  function add(id: string, mask: number) {
    const bits = read(id) | (mask & 7);
    earned.set(id, bits);
    try {
      localStorage.setItem(key + '.' + id, String(bits));
    } catch {
      /* Session only. */
    }
  }
  return { read, add };
}
