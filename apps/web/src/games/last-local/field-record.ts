import { paceNames, paceOf } from './pace';
import { clock, points } from './score-run';
import type { SimState } from './sim-model';

type Run = Pick<SimState, 'swarm' | 'siege'> & { map?: { id: string } };
const tier = (p: Run) => paceNames[paceOf(p)];

// Points for every map and pace, from completed solo score runs. Open Field also keeps the kills of
// runs played by rounds. No account, identifiers or score submission.
export function fieldRecords() {
  const scores = new Map<string, number>();
  const key = (p: Run, scored: boolean) =>
    `games.last-local.${p.map?.id ?? 'field'}.${scored ? 'score' : 'kills'}.v1.${tier(p)}`;
  function read(id: string) {
    let value = scores.get(id) ?? 0;
    try {
      const n = Number(localStorage.getItem(id));
      if (Number.isSafeInteger(n) && n > value) value = n;
    } catch {
      /* Storage may be disabled in standalone files. */
    }
    scores.set(id, value);
    return value;
  }
  const best = (p: Run) => read(key(p, false));
  const top = (p: Run) => read(key(p, true));
  function finish(s: SimState) {
    const id = key(s, !!s.score),
      value = s.score?.points ?? s.kills;
    if (s.team || !s.over || (!s.score && s.map.id !== 'field') || value <= read(id)) return false;
    scores.set(id, value);
    try {
      localStorage.setItem(id, String(value));
    } catch {
      /* Keep it for this session. */
    }
    return true;
  }
  function label(p: Run & Pick<SimState, 'score'>, improved = false) {
    const n = p.score ? top(p) : best(p);
    if (!n) return '';
    const unit = p.score ? 'points' : n === 1 ? 'kill' : 'kills';
    return (improved ? 'New best' : 'Best') + ' · ' + tier(p) + ' · ' + points(n) + ' ' + unit;
  }
  return { best, top, finish, label };
}

/** What to say after a score run: how far off the record it was, or that it is the record. */
export function verdict(s: SimState, best: number, improved: boolean) {
  const r = s.score!;
  if (improved) return 'New best · ' + points(r.points) + ' points';
  if (!best) return '';
  const short = best - r.points;
  return short > 0
    ? points(short) + ' points short of your best, ' + points(best)
    : 'You matched your best after ' + clock(s.time);
}
