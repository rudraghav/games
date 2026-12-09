import type { Point, Rect } from './layout';
import { isDrink, type Drink } from './drinks';

/**
 * Presence in a zone instance: who is here and where they stand. Positions are ephemeral:
 * they travel between browsers at most `MAX_RATE_HZ` times a second, only while someone
 * moves, and are never stored. A transport
 * implements `PresenceChannel`: Supabase Realtime on hosted builds, BroadcastChannel locally.
 *
 * Identity never comes from a payload. Each transport reports the sender as the key its own
 * channel knows (the Realtime presence key, or the local relay's), and the world shows a
 * person only when the server's people list (`GET /zones/{zone}/people`) holds that id.
 */

export interface PresenceState {
  x: number;
  z: number;
  /** The anchor this person sits or stands on, with when they took it (their own clock). */
  seat: { anchor: string; since: number } | null;
  /** What they hold from the tray (house-party B7): sent once when it changes. */
  held: Drink | null;
}

export interface ChatEvent {
  id: string;
  userId: string;
  body: string;
  sentAt: number;
}

export type PresenceEvent =
  | { kind: 'state'; userId: string; state: PresenceState }
  | { kind: 'keys'; userIds: string[] }
  | { kind: 'chat'; message: ChatEvent }
  | { kind: 'removed'; userId: string }
  | { kind: 'status'; status: 'connecting' | 'live' | 'reconnecting' | 'closed' };

export interface PresenceChannel {
  /** Join the instance's channels as the server-confirmed user. Resolves when subscribed. */
  join(self: string, state: PresenceState): Promise<void>;
  /** Offer your state; the channel throttles it to at most `MAX_RATE_HZ`. Call every frame. */
  move(state: PresenceState, now: number): void;
  /** Local transport only: pass a bubble the server accepted on to who may receive it. */
  relay(message: ChatEvent, to: readonly string[]): void;
  subscribe(listener: (event: PresenceEvent) => void): () => void;
  leave(): Promise<void>;
}

/**
 * Position sends a second while walking. Every send is counted once more for each receiver
 * on Supabase's plans, so this stays low; receivers smooth between samples (`RemoteTrack`).
 */
export const MAX_RATE_HZ = 5;
/** How far a chat bubble carries, in world units. */
export const EARSHOT = 7;
/**
 * A peer not heard from for this long, and no longer present on the channel, has gone. While
 * their presence key stays, a still person is kept however long they are quiet.
 */
export const PEER_TIMEOUT_MS = 6000;
/** The fastest anyone walks, with slack for jitter and catch-up after a dropped packet. */
export const MAX_SPEED = 3.4;
const JUMP_SLACK = 1.5;

/** Positions on the wire: two decimals, about a centimetre. */
export function roundPosition(value: number) {
  return Math.round(value * 100) / 100;
}

/**
 * Decides when your state goes out: never more often than `intervalMs`, and only when it
 * moved, your seat changed, or `force()` asked (someone new joined and needs to see you).
 * `heartbeatMs` also resends while still; the hosted transport passes null (presence says
 * who is here), the local one keeps a heartbeat because it costs nothing.
 */
export class PresenceThrottle {
  private last: PresenceState | null = null;
  private lastAt = -Infinity;
  private forced = false;

  constructor(
    private readonly intervalMs = 1000 / MAX_RATE_HZ,
    private readonly heartbeatMs: number | null = null,
    private readonly epsilon = 0.01,
  ) {}

  /** Send the current state at the next chance, moved or not. */
  force() {
    this.forced = true;
  }

  offer(state: PresenceState, now: number): PresenceState | null {
    const elapsed = now - this.lastAt;
    if (elapsed < this.intervalMs) return null;
    const changed =
      this.forced ||
      !this.last ||
      Math.abs(state.x - this.last.x) > this.epsilon ||
      Math.abs(state.z - this.last.z) > this.epsilon ||
      state.seat?.anchor !== this.last.seat?.anchor ||
      state.held !== this.last.held;
    if (!changed && (this.heartbeatMs === null || elapsed < this.heartbeatMs)) return null;
    this.forced = false;
    this.last = {
      x: roundPosition(state.x),
      z: roundPosition(state.z),
      seat: state.seat ? { ...state.seat } : null,
      held: state.held,
    };
    this.lastAt = now;
    return this.last;
  }
}

/**
 * Whether a received position is believable, and where to draw it: clamped into the zone,
 * and refused when it is further from the last accepted one than anyone could walk in the
 * time between (plus slack). Nothing in a game depends on positions, so a refused jump only
 * keeps a spoofed circle from teleporting. A refusal resets after `PEER_TIMEOUT_MS` of silence.
 */
export function admitPosition(
  bounds: Rect,
  previous: { x: number; z: number; at: number } | null,
  next: Point,
  at: number,
): Point | null {
  if (!Number.isFinite(next.x) || !Number.isFinite(next.z)) return null;
  const clamped = {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, next.x)),
    z: Math.max(bounds.minZ, Math.min(bounds.maxZ, next.z)),
  };
  if (!previous || at - previous.at > PEER_TIMEOUT_MS) return clamped;
  const seconds = Math.max(0.1, (at - previous.at) / 1000);
  const distance = Math.hypot(clamped.x - previous.x, clamped.z - previous.z);
  return distance <= MAX_SPEED * seconds + JUMP_SLACK ? clamped : null;
}

/**
 * A remote person's track. Samples are stamped with the local receive time (no clock sync)
 * and drawn `delayMs` in the past, so movement is smooth between 10 Hz updates.
 */
export class RemoteTrack {
  private samples: { t: number; x: number; z: number }[] = [];

  // Drawn a little behind the newest sample, so 5 Hz samples still move smoothly.
  constructor(private readonly delayMs = 260) {}

  push(at: Point, receivedAt: number) {
    const last = this.samples[this.samples.length - 1];
    if (last && receivedAt <= last.t) return;
    this.samples.push({ t: receivedAt, x: at.x, z: at.z });
    if (this.samples.length > 8) this.samples.shift();
  }

  get latest() {
    return this.samples[this.samples.length - 1] ?? null;
  }

  sample(now: number): Point | null {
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

  /** Velocity at `now` in units a second, from the two samples around the drawn time. */
  velocity(now: number): Point {
    const a = this.sample(now - 100);
    const b = this.sample(now);
    if (!a || !b) return { x: 0, z: 0 };
    return { x: (b.x - a.x) * 10, z: (b.z - a.z) * 10 };
  }
}

export function withinEarshot(a: Point, b: Point, radius = EARSHOT) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= radius * radius;
}

const anchorId = /^(?:seat:t\d{1,2}:\d{1,2}|diwan:\d{1,2}:\d|stand:\d{1,2}|hearth:\d)$/;

/** A state message from the wire, or null when it is not well formed. */
export function parseState(data: unknown): PresenceState | null {
  if (!data || typeof data !== 'object') return null;
  const message = data as Record<string, unknown>;
  if (typeof message.x !== 'number' || typeof message.z !== 'number') return null;
  if (!Number.isFinite(message.x) || !Number.isFinite(message.z)) return null;
  const seat = message.seat as Record<string, unknown> | null | undefined;
  const parsedSeat =
    seat &&
    typeof seat === 'object' &&
    typeof seat.anchor === 'string' &&
    anchorId.test(seat.anchor) &&
    typeof seat.since === 'number' &&
    Number.isFinite(seat.since)
      ? { anchor: seat.anchor, since: seat.since }
      : null;
  // Only a drink the tray offers; anything else reads as empty hands.
  return { x: message.x, z: message.z, seat: parsedSeat, held: isDrink(message.held) ? message.held : null };
}
