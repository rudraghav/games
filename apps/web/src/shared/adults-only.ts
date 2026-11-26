/** The room setting that switches Truth or Dare to its 18+ (naughty) edition. */
export const ADULTS_ONLY = 'adults_only';

/** True when a room's (or the dialog's) settings turn the 18+ edition on. */
export function adultsOnly(
  settings: Record<string, boolean | undefined> | null | undefined,
  defaults: readonly { key: string; default: boolean }[] = [],
) {
  const fallback = defaults.find((setting) => setting.key === ADULTS_ONLY)?.default ?? false;
  return settings?.[ADULTS_ONLY] ?? fallback;
}

/**
 * Create room and Room settings: whether the dialog's choices use the 18+ edition,
 * and whether the host still has to confirm everyone in the room is 18 or older.
 * Whether a joiner still has to confirm is the server's `adultConfirmationRequired`.
 */
export function adultsGate(
  mode: 'create' | 'join' | 'configure',
  gameSettings: readonly { key: string; default: boolean }[],
  settings: Record<string, boolean | undefined>,
  confirmed: boolean,
) {
  const wanted =
    mode !== 'join' &&
    gameSettings.some((setting) => setting.key === ADULTS_ONLY) &&
    adultsOnly(settings, gameSettings);
  return { wanted, blocked: wanted && !confirmed };
}
