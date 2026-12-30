/**
 * The room's quiet life, as plain numbers the renderer reads each frame: the doorway's curtains
 * stirring when someone arrives, steam over the tea, lamps that flicker, and the light's mood
 * through the day. Pure, so each is unit-tested. Under reduced motion nothing moves: the
 * curtains hang still, the steam holds its first pose and the lamps burn steadily (the mood,
 * which changes over hours, still follows the clock).
 */

/** The curtains' stir after an arrival: in over half a second, held, then out over 1.4 s. */
export const CURTAIN_IN_MS = 500;
export const CURTAIN_HOLD_MS = 300;
export const CURTAIN_OUT_MS = 1400;

const ease = (value: number) => value * value * (3 - 2 * value);

/** 0 (the still pose) to 1 (the stirred pose), `elapsed` ms after someone came in. */
export function curtainSway(elapsed: number, reducedMotion: boolean) {
  if (reducedMotion || !(elapsed >= 0)) return 0;
  if (elapsed < CURTAIN_IN_MS) return ease(elapsed / CURTAIN_IN_MS);
  if (elapsed < CURTAIN_IN_MS + CURTAIN_HOLD_MS) return 1;
  const out = (elapsed - CURTAIN_IN_MS - CURTAIN_HOLD_MS) / CURTAIN_OUT_MS;
  return out >= 1 ? 0 : 1 - ease(out);
}

/** Codex's steam loop: four poses of one periodic curve; slowed a little for a calm room. */
export const STEAM_FRAMES = 4;
export const STEAM_PERIOD_MS = 1200;

/** Which steam pose shows now; each tray starts at its own point in the loop. */
export function steamFrame(now: number, phase: number, reducedMotion: boolean) {
  if (reducedMotion) return 0;
  const cycle = (now / STEAM_PERIOD_MS + phase) % 1;
  return Math.min(STEAM_FRAMES - 1, Math.floor((cycle < 0 ? cycle + 1 : cycle) * STEAM_FRAMES));
}

/**
 * Where a tea tray's steam rises: over its pot, which the tray painting has just above its
 * middle (0.48 across, 0.29 down the cell). The tray lies flat, turned by `turn`, with the
 * painting's top toward the north before turning.
 */
export const TEAPOT = { across: 0.48, down: 0.29 };
export function steamSpot(tray: { x: number; z: number; size: number; turn: number }) {
  const u = (TEAPOT.across - 0.5) * tray.size;
  const v = (0.5 - TEAPOT.down) * tray.size;
  const cos = Math.cos(tray.turn);
  const sin = Math.sin(tray.turn);
  return { x: tray.x + u * cos - v * sin, z: tray.z - u * sin - v * cos };
}

/** A lamp's brightness around 1: a slow breath with a faint quick waver, never a strobe. */
export function lampFlicker(seconds: number, index: number, reducedMotion: boolean) {
  if (reducedMotion) return 1;
  const slow = Math.sin(seconds * 1.7 + index * 2.1);
  const quick = Math.sin(seconds * 7.3 + index * 1.3) * Math.sin(seconds * 3.1 + index);
  return 1 + slow * 0.035 + quick * 0.025;
}

export interface Mood {
  /** Ambient and sun light, as multiples of π (a Lambert surface at 1 shows its art as painted). */
  ambient: number;
  sun: number;
  ambientColour: [number, number, number];
  /** The lamps' glow (sprite opacity). */
  lamps: number;
  /** How strongly the painted light map darkens the floor's corners (1 = as Codex encoded it). */
  shade: number;
}

/**
 * The salon through a day, by the viewer's local hour: brightest in the afternoon, amber in the
 * evening, a little deeper at night with brighter lamps. Most parties are at night, so the night
 * stays light enough to find people and tables. Between these hours the values blend.
 */
export const MOOD_HOURS: { hour: number; mood: Mood }[] = [
  { hour: 0, mood: { ambient: 0.74, sun: 0.32, ambientColour: [0.96, 0.9, 0.95], lamps: 0.78, shade: 1 } },
  { hour: 6, mood: { ambient: 0.76, sun: 0.36, ambientColour: [1, 0.93, 0.88], lamps: 0.6, shade: 0.95 } },
  { hour: 10, mood: { ambient: 0.8, sun: 0.42, ambientColour: [1, 0.945, 0.863], lamps: 0.5, shade: 0.85 } },
  { hour: 16, mood: { ambient: 0.8, sun: 0.42, ambientColour: [1, 0.945, 0.863], lamps: 0.55, shade: 0.85 } },
  { hour: 19, mood: { ambient: 0.77, sun: 0.38, ambientColour: [1, 0.88, 0.76], lamps: 0.68, shade: 0.95 } },
  { hour: 22, mood: { ambient: 0.74, sun: 0.33, ambientColour: [0.97, 0.9, 0.94], lamps: 0.78, shade: 1 } },
  { hour: 24, mood: { ambient: 0.74, sun: 0.32, ambientColour: [0.96, 0.9, 0.95], lamps: 0.78, shade: 1 } },
];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** The mood at a local hour (0–24, fractions allowed). */
export function moodAt(hour: number): Mood {
  const h = ((hour % 24) + 24) % 24;
  const next = MOOD_HOURS.findIndex((entry) => entry.hour > h);
  const after = MOOD_HOURS[next];
  const before = MOOD_HOURS[next - 1];
  const k = (h - before.hour) / (after.hour - before.hour);
  const a = before.mood;
  const b = after.mood;
  return {
    ambient: mix(a.ambient, b.ambient, k),
    sun: mix(a.sun, b.sun, k),
    ambientColour: [0, 1, 2].map((index) => mix(a.ambientColour[index], b.ambientColour[index], k)) as Mood['ambientColour'],
    lamps: mix(a.lamps, b.lamps, k),
    shade: mix(a.shade, b.shade, k),
  };
}

/** The viewer's local hour now, with minutes as a fraction. */
export function localHour(date: Date) {
  return date.getHours() + date.getMinutes() / 60;
}

/** A fixed hour from the page address (`?hour=21`), for checks and screenshots; null otherwise. */
export function hourParam(value: string | null) {
  if (value === null || value.trim() === '') return null;
  const hour = Number(value);
  return Number.isFinite(hour) && hour >= 0 && hour < 24 ? hour : null;
}
