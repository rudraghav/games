import { photoAction, photoOf } from './photo';

/**
 * The lounge's emote tray and quick lines (house-party plan B2/B3).
 *
 * Both are a fixed set, so moderation stays simple: an emote travels as an ordinary chat
 * message whose whole body is its token (`/wave`), through the same filtered, rate-limited
 * `say` as any bubble, and the server lets the same emote repeat (a second wave is fine).
 * Receivers show an emote as a short action over the person ("waves") and make them hop.
 * Quick lines are plain chat with a one-tap shortcut.
 *
 * The toast (B3): when someone within earshot raises a glass, you get a short chance to clink
 * back (`/clink`, not in the tray). Both bubbles sparkle.
 *
 * The photo booth (B9) calls a group photo with `/photo`, an emote with its own tray button;
 * answers to it are in `photo.ts`.
 */
export interface Emote {
  id: 'wave' | 'cheer' | 'laugh' | 'clap' | 'dance' | 'toast' | 'clink' | 'photo';
  /** The chat body that carries it. Must match the server's `EMOTES`. */
  token: string;
  /** The tray button's label. */
  label: string;
  /** What the bubble says over the person. */
  action: string;
  /** Among the tray's reactions; the clink is only ever a reply to a toast, and the photo has its own button. */
  inTray: boolean;
}

export const EMOTES: readonly Emote[] = [
  { id: 'wave', token: '/wave', label: 'Wave', action: 'waves', inTray: true },
  { id: 'cheer', token: '/cheer', label: 'Cheer', action: 'cheers', inTray: true },
  { id: 'laugh', token: '/laugh', label: 'Laugh', action: 'laughs', inTray: true },
  { id: 'clap', token: '/clap', label: 'Clap', action: 'claps', inTray: true },
  { id: 'dance', token: '/dance', label: 'Dance', action: 'dances', inTray: true },
  { id: 'toast', token: '/toast', label: 'Raise a glass', action: 'raises a glass', inTray: true },
  { id: 'clink', token: '/clink', label: 'Clink', action: 'clinks a glass', inTray: false },
  { id: 'photo', token: '/photo', label: 'Group photo', action: 'is taking a group photo', inTray: false },
];

export const TRAY_EMOTES: readonly Emote[] = EMOTES.filter((emote) => emote.inTray);

export const QUICK_LINES: readonly string[] = ['Room for one?', 'Deal me in', 'GG!', 'brb'];

/** How long an emote's hop lasts, in milliseconds. */
export const EMOTE_MS = 1400;

/** The emote a chat body carries, or null for ordinary chat. */
export function emoteOf(body: string): Emote | null {
  const token = body.trim().toLowerCase();
  return EMOTES.find((emote) => emote.token === token) ?? null;
}

/** What a bubble shows: an emote's action (getting in a photo is one), or the words as said. */
export function bubbleText(body: string): string {
  const emote = emoteOf(body);
  if (emote) return emote.action;
  const photo = photoOf(body);
  return photo && photo.kind !== 'call' ? photoAction(photo.kind) : body;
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

/** How long after a toast you can clink back, in milliseconds. */
export const CLINK_MS = 6000;

/** The emotes whose bubble sparkles. */
export const SPARKLES: ReadonlySet<Emote['id']> = new Set(['toast', 'clink']);

/**
 * Whom you can clink with now: the latest toast heard from someone else in the last
 * `CLINK_MS`, unless you have clinked since. `bubbles` holds only what you heard (earshot,
 * mute and block already applied), keyed by who said it.
 */
export function clinkWith(
  bubbles: Iterable<[string, { at: number; emote: Emote['id'] | null }]>,
  selfId: string,
  now: number,
): { id: string; until: number } | null {
  let mine: { at: number; emote: Emote['id'] | null } | null = null;
  let toast: { id: string; at: number } | null = null;
  for (const [id, bubble] of bubbles) {
    if (id === selfId) mine = bubble;
    else if (bubble.emote === 'toast' && now - bubble.at < CLINK_MS && (!toast || bubble.at > toast.at)) toast = { id, at: bubble.at };
  }
  if (!toast) return null;
  if (mine?.emote === 'clink' && mine.at >= toast.at) return null;
  return { id: toast.id, until: toast.at + CLINK_MS };
}

/**
 * The clinks that answered your toast: people whose clink came after your latest bubble, a
 * toast, within `CLINK_MS` of it. Each is `{ id, at }` so the caller can show it once.
 */
export function clinksForYou(
  bubbles: Iterable<[string, { at: number; emote: Emote['id'] | null }]>,
  selfId: string,
): { id: string; at: number }[] {
  const all = [...bubbles];
  const mine = all.find(([id]) => id === selfId)?.[1];
  if (mine?.emote !== 'toast') return [];
  return all
    .filter(([id, bubble]) => id !== selfId && bubble.emote === 'clink' && bubble.at >= mine.at && bubble.at - mine.at < CLINK_MS)
    .map(([id, bubble]) => ({ id, at: bubble.at }));
}
