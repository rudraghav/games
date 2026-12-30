import type { Point, Rect, Zone } from './layout';
import { isFree } from './navigation';
import { carried, rideAt, type Ride } from './surfaces';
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
  /** Optional public rendering hint, in units per second. Never used for proximity decisions. */
  drift?: Point;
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
  /** Unranked, opt-in Open Field spectator markers. Never a score or presence identity. */
  radar?(payload: import('../arcade-relay').Relay): void;
  observeRadar?(receive: (payload: unknown) => void): () => void;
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
 * Retarget from the actual displayed point, even on a late or irregular
 * response. A previous sample can be seconds old after an idle period.
 * Only public motion hints coast, for at most 1.5 s and never past scenery.
 * Private snapshots and old clients always settle on the reported point.
 */
export class RemoteTrack {
  private target: (Point & { t: number }) | null = null;
  private from: Point | null = null;
  private drift: Point | undefined;
  private coast = 0;
  private duration = 1;
  /** The turning floor they stand on. It carries them until we hear from them again. */
  private ride: Ride | null = null;
  private turning = true;

  constructor(private readonly maxBlend = 560) {}

  push(at: Point, receivedAt: number, drift?: Point, zone?: Zone) {
    const last = this.target;
    if (last && receivedAt <= last.t) return;
    const previous = this.sample(receivedAt);
    this.from = previous ?? at;
    this.target = { t: receivedAt, x: at.x, z: at.z };
    const distance = Math.hypot(at.x - this.from.x, at.z - this.from.z);
    this.duration = Math.min(this.maxBlend, Math.max(90, distance * 160));
    this.drift = drift;
    this.coast = 0;
    this.ride = zone ? rideAt(zone, at) : null;
    if (!drift) return;
    for (let ms = 50; ms <= 1500; ms += 50) {
      if (zone && !isFree(zone, { x: at.x + (drift.x * ms) / 1000, z: at.z + (drift.z * ms) / 1000 })) break;
      this.coast = ms;
    }
  }

  get latest() {
    return this.target;
  }

  /** Rides stand still for a viewer who asked for less motion: `turning` is false. */
  sample(now: number, turning = this.turning): Point | null {
    this.turning = turning;
    if (!this.target || !this.from) return null;
    const age = Math.max(0, now - this.target.t);
    const k = Math.min(1, age / this.duration);
    const seconds = Math.min(age, this.coast) / 1000;
    const at = {
      x: this.from.x + (this.target.x - this.from.x) * k + (this.drift?.x ?? 0) * seconds,
      z: this.from.z + (this.target.z - this.from.z) * k + (this.drift?.z ?? 0) * seconds,
    };
    return this.ride && turning ? carried(this.ride, at, age / 1000) : at;
  }

  velocity(now: number): Point {
    if (!this.target || !this.from) return { x: 0, z: 0 };
    const age = now - this.target.t;
    const rate = age < this.duration ? 1000 / this.duration : 0;
    const drift = age < this.coast ? this.drift : undefined;
    return {
      x: (this.target.x - this.from.x) * rate + (drift?.x ?? 0),
      z: (this.target.z - this.from.z) * rate + (drift?.z ?? 0),
    };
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
  const state: PresenceState = {
    x: message.x, z: message.z, seat: parsedSeat, held: isDrink(message.held) ? message.held : null,
  };
  const drift = message.drift as Record<string, unknown> | undefined;
  if (!parsedSeat && drift && typeof drift.x === 'number' && typeof drift.z === 'number' &&
      Math.hypot(drift.x, drift.z) <= MAX_SPEED) state.drift = { x: drift.x, z: drift.z };
  return state;
}
