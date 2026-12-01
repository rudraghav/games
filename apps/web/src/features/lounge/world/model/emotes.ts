/**
 * The lounge's emote tray and quick lines (house-party plan B2/B3).
 *
 * Both are a fixed set, so moderation stays simple: an emote travels as an ordinary chat
 * message whose whole body is its token (`/wave`), through the same filtered, rate-limited
 * `say` as any bubble, and the server lets the same emote repeat (a second wave is fine).
 * Receivers show an emote as a short action over the person ("waves") and make them hop.
 * Quick lines are plain chat with a one-tap shortcut.
 */
export interface Emote {
  id: 'wave' | 'cheer' | 'laugh' | 'clap' | 'dance' | 'toast';
  /** The chat body that carries it. Must match the server's `EMOTES`. */
  token: string;
  /** The tray button's label. */
  label: string;
  /** What the bubble says over the person. */
  action: string;
}

export const EMOTES: readonly Emote[] = [
  { id: 'wave', token: '/wave', label: 'Wave', action: 'waves' },
  { id: 'cheer', token: '/cheer', label: 'Cheer', action: 'cheers' },
  { id: 'laugh', token: '/laugh', label: 'Laugh', action: 'laughs' },
  { id: 'clap', token: '/clap', label: 'Clap', action: 'claps' },
  { id: 'dance', token: '/dance', label: 'Dance', action: 'dances' },
  { id: 'toast', token: '/toast', label: 'Raise a glass', action: 'raises a glass' },
];

export const QUICK_LINES: readonly string[] = ['Room for one?', 'Deal me in', 'GG!', 'brb'];

/** How long an emote's hop lasts, in milliseconds. */
export const EMOTE_MS = 1400;

/** The emote a chat body carries, or null for ordinary chat. */
export function emoteOf(body: string): Emote | null {
  const token = body.trim().toLowerCase();
  return EMOTES.find((emote) => emote.token === token) ?? null;
}

/** What a bubble shows: an emote's action, or the words as said. */
export function bubbleText(body: string): string {
  return emoteOf(body)?.action ?? body;
}

/**
 * The hop an emote adds to a person's circle: up and back twice, easing out, as a height in
 * world units. Zero once it is over or under reduced motion.
 */
export function emoteHop(sinceMs: number, reducedMotion: boolean): number {
  if (reducedMotion || sinceMs < 0 || sinceMs >= EMOTE_MS) return 0;
  const t = sinceMs / EMOTE_MS;
  return Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t) * 0.22;
}
