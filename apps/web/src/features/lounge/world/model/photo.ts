/**
 * The photo booth (house-party plan B9): a framed group picture of the people who chose to be
 * in it, with their names and the date.
 *
 * Anyone calls a photo (`/photo`, an emote sent through `say`). People within earshot who heard
 * the call may get in during the countdown (`/join-photo <call id>`) and step out again
 * (`/leave-photo <call id>`); the caller stepping out cancels it. The call id is the call's
 * message id from the server. Every one of these is an ordinary chat bubble, so the server
 * verifies who sent it and never passes it to anyone who shares a block with the sender.
 *
 * Each person in a photo draws the picture on their own device, from what that device heard:
 * the caller first, then everyone who got in, in the order the server stamped, up to eight.
 * Someone the device's owner blocked, was blocked by or muted never reaches it, so they are
 * never in it. Nothing about the picture goes to the server.
 */

/** How long people have to get in, in milliseconds. */
export const PHOTO_MS = 12_000;
/** Answers sent just before the end may still be on their way: wait this long to draw. */
export const PHOTO_GRACE_MS = 1_000;
/** The most people in one picture: the frame's ring holds eight. */
export const PHOTO_MAX = 8;
/** The offer closes this long before the end, so a tap reaches the server in time. */
export const LAST_TAP_MS = 800;
/** How long a finished call is remembered (so its answers still match), in milliseconds. */
const REMEMBER_MS = 120_000;

export const CALL = '/photo';
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ANSWER = new RegExp(`^/(join|leave)-photo (${UUID})$`);

export type PhotoMessage = { kind: 'call' } | { kind: 'join' | 'leave'; call: string };

/** The photo message a chat body carries, or null. Only these exact shapes count. */
export function photoOf(body: string): PhotoMessage | null {
  const text = body.trim().toLowerCase();
  if (text === CALL) return { kind: 'call' };
  const answer = ANSWER.exec(text);
  return answer ? { kind: answer[1] as 'join' | 'leave', call: answer[2] } : null;
}

/** The chat body that gets you in a call's photo, or steps you out of it. */
export function photoAnswer(kind: 'join' | 'leave', call: string) {
  return `/${kind}-photo ${call}`;
}

/** What an answer's bubble says over the person. */
export function photoAction(kind: 'join' | 'leave') {
  return kind === 'join' ? 'gets in the photo' : 'steps out of the photo';
}

export interface PhotoCall {
  /** The call's message id from the server; answers name it. */
  id: string;
  host: string;
  /** The server's clock when it was sent, in seconds. Answers count within `PHOTO_MS` of it. */
  sentAt: number;
  /** This device's clock (`performance.now()`) when it heard or sent the call. */
  heardAt: number;
  /** Heard within earshot (or your own): only such a call is offered. */
  near: boolean;
}

export interface PhotoAnswerHeard {
  call: string;
  user: string;
  kind: 'join' | 'leave';
  /** The server's clock, in seconds. */
  sentAt: number;
  /** This device's clock when it arrived. */
  heardAt: number;
}

/** The photo calls and answers this device has heard. */
export class PhotoBook {
  readonly calls = new Map<string, PhotoCall>();
  answers: PhotoAnswerHeard[] = [];
  /** Calls whose picture this device has taken (or let go): each is taken once. */
  readonly taken = new Set<string>();

  hearCall(call: PhotoCall) {
    if (!this.calls.has(call.id)) this.calls.set(call.id, call);
  }

  hearAnswer(answer: PhotoAnswerHeard) {
    this.answers.push(answer);
  }

  /** Forget calls and answers long over. */
  prune(now: number) {
    for (const [id, call] of this.calls) {
      if (now - call.heardAt <= REMEMBER_MS) continue;
      this.calls.delete(id);
      this.taken.delete(id);
    }
    this.answers = this.answers.filter((answer) => now - answer.heardAt <= REMEMBER_MS);
  }
}

/** Everyone's latest answer to a call within its countdown, by who sent it. */
function latestAnswers(book: PhotoBook, call: PhotoCall) {
  const latest = new Map<string, PhotoAnswerHeard>();
  for (const answer of book.answers) {
    if (answer.call !== call.id || answer.sentAt - call.sentAt > PHOTO_MS / 1000) continue;
    const previous = latest.get(answer.user);
    if (!previous || answer.sentAt >= previous.sentAt) latest.set(answer.user, answer);
  }
  return latest;
}

/**
 * Who is in a call's photo, in order: the caller, then everyone whose latest answer gets them
 * in, by when they got in (the server's clock), at most `PHOTO_MAX`. `shown` says whom this
 * device may show (in the salon, not blocked either way, not muted); anyone else is left out.
 * Null when there is no such call, or the caller cancelled it or can't be shown.
 */
export function photoPeople(book: PhotoBook, callId: string, shown: (id: string) => boolean): string[] | null {
  const call = book.calls.get(callId);
  if (!call || !shown(call.host)) return null;
  const latest = latestAnswers(book, call);
  if (latest.get(call.host)?.kind === 'leave') return null;
  const joined = [...latest.values()]
    .filter((answer) => answer.kind === 'join' && answer.user !== call.host && shown(answer.user))
    .sort((a, b) => a.sentAt - b.sentAt || a.user.localeCompare(b.user))
    .map((answer) => answer.user);
  return [call.host, ...joined].slice(0, PHOTO_MAX);
}

/** Has this person got in (or called) the photo, without stepping out since? */
function isIn(book: PhotoBook, call: PhotoCall, id: string) {
  const answer = latestAnswers(book, call).get(id);
  return call.host === id ? answer?.kind !== 'leave' : answer?.kind === 'join';
}

export interface PhotoOffer {
  call: string;
  host: string;
  /** This device's clock when the countdown ends. */
  until: number;
}

export interface YourPhoto extends PhotoOffer {
  /** Who is in it so far, as this device sees it, caller first. */
  people: string[];
  /** You called it. */
  yours: boolean;
}

/**
 * The photo you are in (you called it or got in), from its call until its picture is taken:
 * the newest one not yet taken. Null when you are in none.
 */
export function yourPhoto(book: PhotoBook, selfId: string, shown: (id: string) => boolean): YourPhoto | null {
  let best: YourPhoto | null = null;
  for (const call of book.calls.values()) {
    if (book.taken.has(call.id) || !isIn(book, call, selfId)) continue;
    const people = photoPeople(book, call.id, shown);
    // Got in after it was full (two taps at once): this device's picture would not show you.
    if (!people?.includes(selfId)) continue;
    if (best && book.calls.get(best.call)!.heardAt >= call.heardAt) continue;
    best = { call: call.id, host: call.host, until: call.heardAt + PHOTO_MS, people, yours: call.host === selfId };
  }
  return best;
}

/**
 * The photo you could get in now: the newest call heard within earshot from someone you can
 * see, still counting down, not cancelled and not full, while you are in no photo yourself.
 */
export function photoOffer(book: PhotoBook, selfId: string, now: number, shown: (id: string) => boolean): PhotoOffer | null {
  if (yourPhoto(book, selfId, shown)) return null;
  let best: PhotoCall | null = null;
  for (const call of book.calls.values()) {
    if (!call.near || call.host === selfId || now >= call.heardAt + PHOTO_MS - LAST_TAP_MS) continue;
    const people = photoPeople(book, call.id, shown);
    if (!people || people.length >= PHOTO_MAX || people.includes(selfId)) continue;
    if (!best || call.heardAt > best.heardAt) best = call;
  }
  return best ? { call: best.id, host: best.host, until: best.heardAt + PHOTO_MS } : null;
}

/** Whole seconds left on a countdown, for the words ("Group photo in 9"). */
export function secondsLeft(until: number, now: number) {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

// The picture: Codex's frame (`design/lounge-assets/photo-booth/frame.json`), 1080 px square.
export const PICTURE_SIZE = 1080;
/** The dark teal field the circles stand in. */
export const GROUP_AREA = { x: 120, y: 124, w: 840, h: 720 } as const;
/** The teak strip below it: the names, then the date. */
export const CAPTION_AREA = { x: 120, y: 890, w: 840, h: 88 } as const;
/** Cream on the teak strip: Codex measured at least 16.25:1 against every pixel of it. */
export const CAPTION_INK = '#fffcf7';
/** The corners outside the carved frame: the salon's dusk, so no app shows them black. */
export const PICTURE_BACKDROP = '#33211a';
const RING_CENTRE = { x: 540, y: 484 };

export interface Spot {
  x: number;
  y: number;
  diameter: number;
}

// Fewer people stand closer and larger; five or more use the frame's ring (radius 248, 144 px).
const RING: Record<number, { radius: number; diameter: number }> = {
  1: { radius: 0, diameter: 240 },
  2: { radius: 180, diameter: 208 },
  3: { radius: 200, diameter: 184 },
  4: { radius: 210, diameter: 184 },
};

/**
 * Where each person's circle goes, in the order given: round the frame's ring from the top,
 * clockwise. An even count turns half a step so its top is level (two side by side, a square
 * of four).
 */
export function ringSpots(count: number): Spot[] {
  const n = Math.max(0, Math.min(PHOTO_MAX, Math.floor(count)));
  const { radius, diameter } = RING[n] ?? { radius: 248, diameter: 144 };
  const start = -90 - (n % 2 === 0 ? 180 / n : 0);
  return Array.from({ length: n }, (_, index) => {
    const angle = ((start + (index * 360) / n) * Math.PI) / 180;
    return {
      x: RING_CENTRE.x + Math.cos(angle) * radius,
      y: RING_CENTRE.y + Math.sin(angle) * radius,
      diameter,
    };
  });
}

/** "Mira", "Mira and Asha", "Mira, Asha and Ben". */
export function nameList(names: readonly string[]) {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** The names line's sizes, largest first, and the room it has on the strip. */
export const NAME_SIZES = [34, 32, 30, 28, 26, 24, 22] as const;
export const CAPTION_WIDTH = CAPTION_AREA.w - 48;

/**
 * The names line as it fits the strip: all the names at the largest size that fits, else at
 * the smallest size the first names and "and 3 more". `measure` gives a text's width at a size.
 */
export function fitNames(names: readonly string[], measure: (text: string, size: number) => number) {
  for (const size of NAME_SIZES) {
    const text = nameList(names);
    if (measure(text, size) <= CAPTION_WIDTH) return { text, size };
  }
  const size = NAME_SIZES[NAME_SIZES.length - 1];
  for (let shown = names.length - 1; shown >= 1; shown -= 1) {
    const text = nameList([...names.slice(0, shown), `${names.length - shown} more`]);
    if (measure(text, size) <= CAPTION_WIDTH) return { text, size };
  }
  return { text: names[0] ?? '', size };
}

/** "Friday 11 December 2026", in the viewer's own time zone. */
export function photoDate(sentAt: number) {
  const parts = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(
    new Date(sentAt * 1000),
  );
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((each) => each.type === type)?.value ?? '';
  return `${part('weekday')} ${part('day')} ${part('month')} ${part('year')}`;
}

/** What a screen reader hears for the picture. */
export function photoAlt(names: readonly string[], date: string, place = 'the salon') {
  return `Group photo in ${place} of ${nameList(names)}, ${date}`;
}

/** `${zone}-photo-2026-12-11-2135.jpg`, by the viewer's own clock. */
export function photoFileName(sentAt: number, zone = 'salon') {
  const at = new Date(sentAt * 1000);
  const two = (value: number) => String(value).padStart(2, '0');
  return `${zone}-photo-${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}.jpg`;
}
