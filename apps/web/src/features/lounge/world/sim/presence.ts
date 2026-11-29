import { NOT_LIVE, parseSignal, type LiveState, type SignalData } from './media';

/**
 * Presence in a lounge zone: who is here and where they stand. Positions are ephemeral: they
 * travel between browsers and are never stored. A transport implements `PresenceChannel`; this
 * prototype ships a BroadcastChannel one (tabs of one browser) and sketches Supabase Realtime in
 * `supabase-presence.ts`.
 */

export interface PresenceIdentity {
  id: string;
  name: string;
  avatar: number;
  frame: string | null;
}

export interface PresencePosition {
  x: number;
  z: number;
}

export type PresenceEvent =
  | { kind: 'state'; who: PresenceIdentity; at: PresencePosition; live: LiveState }
  | { kind: 'chat'; id: string; text: string; at: PresencePosition }
  | { kind: 'signal'; from: string; data: SignalData }
  | { kind: 'leave'; id: string };

export interface PresenceChannel {
  /** Announce yourself in the zone instance. */
  join(self: PresenceIdentity, at: PresencePosition): void;
  /** Offer your position; the channel throttles it to at most `MAX_RATE_HZ`. Call every frame. */
  move(at: PresencePosition, now: number): void;
  /** Say something to whoever is near. Receivers apply the distance filter. */
  say(text: string, at: PresencePosition): void;
  /** Tell everyone whether your camera and mic are on (sent at once, then with every position). */
  setLive?(live: LiveState): void;
  /**
   * Send WebRTC signalling (offer, answer, ICE, subscribe) to one person. On a real transport
   * this would go through the server, which can refuse it for a block or a ban.
   */
  signal?(to: string, data: SignalData): void;
  /** Listen to everyone else. Returns an unsubscribe function. */
  subscribe(listener: (event: PresenceEvent) => void): () => void;
  leave(): void;
}

export const MAX_RATE_HZ = 10;
/** How far a chat bubble carries, in world units. */
export const EARSHOT = 7;
/** A peer not heard from for this long has left (closed tab, lost network). */
export const PEER_TIMEOUT_MS = 6000;
/** Longest chat message, in characters. */
export const CHAT_LIMIT = 80;

/**
 * Decides when a position goes out: never more often than `intervalMs`, only when it moved,
 * plus a heartbeat while standing still so others know you are still here. The latest
 * position always wins, so the last step of a walk is always sent.
 */
export class PresenceThrottle {
  private lastSent: PresencePosition | null = null;
  private lastAt = -Infinity;

  constructor(
    private readonly intervalMs = 1000 / MAX_RATE_HZ,
    private readonly heartbeatMs = 2000,
    private readonly epsilon = 0.01,
  ) {}

  offer(at: PresencePosition, now: number): PresencePosition | null {
    const elapsed = now - this.lastAt;
    if (elapsed < this.intervalMs) return null;
    const moved =
      !this.lastSent ||
      Math.abs(at.x - this.lastSent.x) > this.epsilon ||
      Math.abs(at.z - this.lastSent.z) > this.epsilon;
    if (!moved && elapsed < this.heartbeatMs) return null;
    this.lastSent = { x: at.x, z: at.z };
    this.lastAt = now;
    return this.lastSent;
  }
}

/**
 * A remote person's track. Samples are stamped with the local receive time (no clock sync
 * needed) and drawn `delayMs` in the past, so movement is smooth between 10 Hz updates.
 */
export class RemoteTrack {
  private samples: { t: number; x: number; z: number }[] = [];

  constructor(private readonly delayMs = 150) {}

  push(at: PresencePosition, receivedAt: number) {
    const last = this.samples[this.samples.length - 1];
    if (last && receivedAt <= last.t) return;
    this.samples.push({ t: receivedAt, x: at.x, z: at.z });
    if (this.samples.length > 8) this.samples.shift();
  }

  get latest() {
    return this.samples[this.samples.length - 1] ?? null;
  }

  sample(now: number): PresencePosition | null {
    if (!this.samples.length) return null;
    const t = now - this.delayMs;
    const first = this.samples[0];
    if (t <= first.t) return { x: first.x, z: first.z };
    for (let index = 1; index < this.samples.length; index += 1) {
      const next = this.samples[index];
      if (t <= next.t) {
        const previous = this.samples[index - 1];
        const k = (t - previous.t) / (next.t - previous.t);
        return { x: previous.x + (next.x - previous.x) * k, z: previous.z + (next.z - previous.z) * k };
      }
    }
    const last = this.samples[this.samples.length - 1];
    return { x: last.x, z: last.z };
  }
}

export function withinEarshot(a: PresencePosition, b: PresencePosition, radius = EARSHOT) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= radius * radius;
}

/** Plain text only: no markup, no control characters, trimmed to the limit. */
export function cleanChat(text: string) {
  return Array.from(text, (character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127 ? ' ' : character;
  })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHAT_LIMIT);
}

type Wire =
  | { type: 'state'; who: PresenceIdentity; at: PresencePosition; live?: LiveState }
  | { type: 'hello'; who: PresenceIdentity; at: PresencePosition; live?: LiveState }
  | { type: 'chat'; id: string; text: string; at: PresencePosition }
  | { type: 'signal'; from: string; to: string; data: SignalData }
  | { type: 'leave'; id: string };

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Accept only well-formed messages; anything else on the channel is ignored. */
export function parseWire(data: unknown): Wire | null {
  if (!data || typeof data !== 'object') return null;
  const message = data as Record<string, unknown>;
  const at = message.at as Record<string, unknown> | undefined;
  const position = at && finite(at.x) && finite(at.z) ? { x: at.x, z: at.z } : null;
  if (message.type === 'leave' && typeof message.id === 'string') return { type: 'leave', id: message.id };
  if (message.type === 'signal' && typeof message.from === 'string' && typeof message.to === 'string') {
    const data = parseSignal(message.data);
    return data ? { type: 'signal', from: message.from, to: message.to, data } : null;
  }
  if (message.type === 'chat' && typeof message.id === 'string' && typeof message.text === 'string' && position) {
    const text = cleanChat(message.text);
    return text ? { type: 'chat', id: message.id, text, at: position } : null;
  }
  if ((message.type === 'state' || message.type === 'hello') && position) {
    const who = message.who as Record<string, unknown> | undefined;
    if (!who || typeof who.id !== 'string' || typeof who.name !== 'string' || !finite(who.avatar)) return null;
    const live = message.live as Record<string, unknown> | undefined;
    return {
      type: message.type,
      at: position,
      live: { camera: live?.camera === true, mic: live?.mic === true },
      who: {
        id: who.id,
        name: who.name.slice(0, 40),
        avatar: Math.abs(Math.floor(who.avatar)) % 8,
        frame: typeof who.frame === 'string' ? who.frame : null,
      },
    };
  }
  return null;
}

/** Presence between tabs of one browser. The channel name carries the zone and its instance. */
export class BroadcastPresence implements PresenceChannel {
  private channel: BroadcastChannel | null = null;
  private self: PresenceIdentity | null = null;
  private position: PresencePosition = { x: 0, z: 0 };
  private live: LiveState = NOT_LIVE;
  private readonly throttle = new PresenceThrottle();
  private readonly listeners = new Set<(event: PresenceEvent) => void>();

  constructor(private readonly name: string) {}

  join(self: PresenceIdentity, at: PresencePosition) {
    if (typeof BroadcastChannel === 'undefined') return;
    this.self = self;
    this.position = at;
    this.channel = new BroadcastChannel(this.name);
    this.channel.onmessage = (message) => this.receive(message.data);
    this.post({ type: 'hello', who: self, at, live: this.live });
  }

  move(at: PresencePosition, now: number) {
    this.position = at;
    const send = this.throttle.offer(at, now);
    if (send && this.self) this.post({ type: 'state', who: this.self, at: send, live: this.live });
  }

  setLive(live: LiveState) {
    this.live = { camera: live.camera, mic: live.mic };
    if (this.self) this.post({ type: 'state', who: this.self, at: this.position, live: this.live });
  }

  signal(to: string, data: SignalData) {
    if (this.self) this.post({ type: 'signal', from: this.self.id, to, data });
  }

  say(text: string, at: PresencePosition) {
    const clean = cleanChat(text);
    if (clean && this.self) this.post({ type: 'chat', id: this.self.id, text: clean, at });
  }

  subscribe(listener: (event: PresenceEvent) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  leave() {
    if (this.self) this.post({ type: 'leave', id: this.self.id });
    this.channel?.close();
    this.channel = null;
  }

  private post(message: Wire) {
    this.channel?.postMessage(message);
  }

  private receive(data: unknown) {
    const message = parseWire(data);
    if (!message || !this.self) return;
    if (message.type === 'leave') return this.emit({ kind: 'leave', id: message.id });
    if (message.type === 'chat') {
      if (message.id !== this.self.id) this.emit({ kind: 'chat', id: message.id, text: message.text, at: message.at });
      return;
    }
    if (message.type === 'signal') {
      // Everyone on the channel hears it; only the addressee acts on it.
      if (message.to === this.self.id && message.from !== this.self.id) this.emit({ kind: 'signal', from: message.from, data: message.data });
      return;
    }
    if (message.who.id === this.self.id) return;
    // A newcomer says hello; answer so they see us before our next heartbeat.
    if (message.type === 'hello') this.post({ type: 'state', who: this.self, at: this.position, live: this.live });
    this.emit({ kind: 'state', who: message.who, at: message.at, live: message.live ?? NOT_LIVE });
  }

  private emit(event: PresenceEvent) {
    for (const listener of this.listeners) listener(event);
  }
}
