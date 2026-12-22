import type { SimState } from './sim-model';

type Pace = Pick<SimState, 'swarm' | 'siege'>;
const tier = (p: Pace) => (p.siege ? 'Siege' : p.swarm ? 'Swarm' : 'Classic');

// One number per pace. Only a completed Open Field run can write a record.
// No account, identifiers, score submission, or change to future runs.
export function fieldRecords() {
  const scores = new Map<string, number>();
  const key = (p: Pace) => 'games.last-local.field.kills.v1.' + tier(p);
  function best(p: Pace) {
    const id = key(p);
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
  function finish(s: SimState) {
    if (s.partner || !s.over || s.map.id !== 'field' || s.kills <= best(s)) return false;
    scores.set(key(s), s.kills);
    try {
      localStorage.setItem(key(s), String(s.kills));
    } catch {
      /* Keep it for this session. */
    }
    return true;
  }
  function label(p: Pace, improved = false) {
    const n = best(p);
    return n
      ? (improved ? 'New best' : 'Best') +
          ' · ' +
          tier(p) +
          ' · ' +
          n +
          (n === 1 ? ' kill' : ' kills')
      : '';
  }
  return { best, finish, label };
}
