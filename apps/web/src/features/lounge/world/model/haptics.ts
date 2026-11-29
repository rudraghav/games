/**
 * When the lounge vibrates. Pure, so the triggers are unit-tested: a short pulse on settling
 * onto a seat, a lighter one on getting up, a double pulse when a "Join this table" chip
 * appears. Each fires once per event; a repeat for the same anchor inside `REPEAT_MS` is
 * dropped, so hovering at a capture edge never buzzes again and again (the magnet's hysteresis
 * already prevents that; this is the second guard). Every pulse is paired with a visual cue
 * by the caller (the cushion ring glows, the circle settles).
 */

export type HapticEvent = 'snap' | 'release' | 'chip';

export const PATTERNS: Record<HapticEvent, number | number[]> = {
  snap: 12,
  release: 8,
  chip: [10, 60, 10],
};
export const REPEAT_MS = 600;

export interface HapticSettings {
  vibration: boolean;
  sound: boolean;
}

/**
 * Defaults: vibration on for touch devices only, and off under reduced motion unless the
 * person turned it on themselves; the click sound always starts off.
 */
export function defaultSettings(touch: boolean, reducedMotion: boolean, saved: Partial<HapticSettings> | null) {
  return {
    vibration: saved?.vibration ?? (touch && !reducedMotion),
    sound: saved?.sound ?? false,
  };
}

export class HapticTrigger {
  private last = new Map<string, number>();

  /** The pattern to play for an event, or null when it should stay silent. */
  fire(event: HapticEvent, key: string, now: number, enabled: boolean): number | number[] | null {
    const id = `${event}:${key}`;
    const previous = this.last.get(id);
    if (previous !== undefined && now - previous < REPEAT_MS) return null;
    this.last.set(id, now);
    return enabled ? PATTERNS[event] : null;
  }
}

const KEY = 'games.lounge.settings';

export function readSettings(): Partial<HapticSettings> | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Record<string, unknown>;
    return {
      ...(typeof value.vibration === 'boolean' ? { vibration: value.vibration } : {}),
      ...(typeof value.sound === 'boolean' ? { sound: value.sound } : {}),
    };
  } catch {
    return null;
  }
}

export function saveSettings(settings: HapticSettings) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private windows and blocked storage: the choice lasts for this visit only.
  }
}

/** Whether this browser can vibrate at all (iOS Safari cannot). */
export function canVibrate() {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

let audio: AudioContext | null = null;
/** A very short, soft click for people who turned the sound on. */
export function click() {
  try {
    audio ??= new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 1800;
    gain.gain.setValueAtTime(0.04, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.03);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.035);
  } catch {
    // No audio: the visual cue stands alone.
  }
}
