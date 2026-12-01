/**
 * Whether this tab is still in the lounge while showing another page (a game you joined
 * from a table, or a table you are watching). Tiny on purpose: every page carries it, and
 * the lounge's own code loads only once this says yes. See docs/LOUNGE_PARTY_PLAN.md.
 */
let docked = false;
const listeners = new Set<() => void>();

export function setLoungeDocked(value: boolean) {
  if (docked === value) return;
  docked = value;
  for (const listener of listeners) listener();
}

export function loungeDocked() {
  return docked;
}

export function onLoungeDock(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Pages where the lounge stays with you: rooms you play in, and watching a table. */
export function dockablePath(path: string) {
  return /^\/games\/[^/]+\/(?:rooms|play)\/[^/]+(?:\/screen)?$/.test(path) || /^\/lounge\/watch\/t\d{1,2}$/.test(path);
}
