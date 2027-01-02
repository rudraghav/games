const KEY = 'tanker-yard';
export const LOOK_SPEED = { min: 0.3, max: 3, step: 0.1 };

export type Saved = {
  lookSpeed: number;
  /** Less camera shake. */
  calm: boolean;
  /** The most waves held in one game. */
  best: number;
};

/** What this device remembers. Without storage it lasts for the visit. */
export function loadSaved(): Saved {
  const saved: Saved = {
    lookSpeed: 1,
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
    best: 0,
  };
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!kept || typeof kept !== 'object') return saved;
    const { lookSpeed, calm, best } = kept as Partial<Record<keyof Saved, unknown>>;
    if (typeof lookSpeed === 'number' && lookSpeed >= LOOK_SPEED.min && lookSpeed <= LOOK_SPEED.max)
      saved.lookSpeed = lookSpeed;
    if (typeof calm === 'boolean') saved.calm = calm;
    if (Number.isSafeInteger(best) && Number(best) > 0) saved.best = Number(best);
  } catch {
    // Storage can be off, or hold something else.
  }
  return saved;
}

export function keep(saved: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Private windows can refuse. The choice still lasts for this visit.
  }
}
