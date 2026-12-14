import { useSyncExternalStore } from 'react';
import type { Cue } from './sound-cues';

/**
 * Game sounds, everywhere (house-party plan C12): off by default, offered once after a person's
 * first game, saved on this device. This part is tiny because every game page carries it: it
 * knows the choice and asks for a cue. The player (Web Audio and the files) loads the first
 * time a sound actually plays, so nobody downloads sound they did not turn on. Every sound
 * has something to see beside it already; none carries information on its own.
 */
const KEY = 'games.sounds';
/** The lounge's earlier "Click sound" switch, which turned on a sound before this kit. */
const LOUNGE_KEY = 'games.lounge.settings';

export type SoundChoice = 'on' | 'off';

/** The saved choice, or null while the person has never been asked. */
export function soundChoice(): SoundChoice | null {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved === 'on' || saved === 'off') return saved;
    return JSON.parse(window.localStorage.getItem(LOUNGE_KEY) ?? '{}')?.sound === true ? 'on' : null;
  } catch {
    return null;
  }
}

export const soundsOn = () => soundChoice() === 'on';

const listeners = new Set<() => void>();
/** Hear about a change made on this page (another switch, the one-time offer). */
export function onSoundChoice(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * The choice, kept current for a switch or the offer. While rendering on the server it reads
 * as off, so nothing is offered before the browser can say.
 */
export function useSoundChoice() {
  return useSyncExternalStore<SoundChoice | null>(onSoundChoice, soundChoice, () => 'off');
}
export const useSoundsOn = () => useSoundChoice() === 'on';

const player = () => import('./sound-player');

/** Save the choice. Turning sounds on (a tap, so the browser lets audio start) warms the player. */
export function setSounds(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Private windows and blocked storage: the choice lasts for this visit only.
  }
  for (const listener of listeners) listener();
  if (on) void player().then((module) => module.warm(), () => undefined);
}

/** Play a cue if sounds are on; silent otherwise, and never an error. */
export function playSound(cue: Cue, mix?: { level: number; pan: number }) {
  if (!soundsOn() || (mix && mix.level <= 0)) return;
  void player().then((module) => module.play(cue, mix), () => undefined);
}

let fireOn = false;
/**
 * The fire's crackle in the lounge (house-party B5) at `level` (0 to 1; 0 stops it), only while
 * sounds are on. Silence never loads the player: nothing is fetched for a crackle nobody hears.
 */
export function setFireLevel(level: number) {
  const next = soundsOn() ? level : 0;
  if (next <= 0 && !fireOn) return;
  fireOn = next > 0;
  // Browser checks read the levels sent (a test sets this list; nobody else does).
  (window as unknown as { __fireLog?: number[] }).__fireLog?.push(next);
  void player().then((module) => module.fireLevel(next), () => undefined);
}

