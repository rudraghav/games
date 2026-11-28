import { nearestTable, salon, type Point, type Zone } from './layout';
import { buildGrid, findPath, resolveMove, type NavGrid } from './navigation';
import {
  PEER_TIMEOUT_MS,
  RemoteTrack,
  cleanChat,
  withinEarshot,
  type PresenceChannel,
  type PresenceIdentity,
} from './presence';
import { SIM_STEP, createSimulation, seatedAt, stepSimulation, type Simulation } from './walkers';

/** The viewer's own walking pace, in world units a second (a little quicker than the crowd). */
export const SELF_SPEED = 3.2;
export const BUBBLE_MS = 5000;

export interface Person {
  id: string;
  name: string;
  avatar: number;
  picture: number | null;
  frame: string | null;
  x: number;
  z: number;
  kind: 'self' | 'simulated' | 'remote';
  sitting: boolean;
}

export interface Bubble {
  text: string;
  until: number;
}

interface Peer {
  who: PresenceIdentity;
  track: RemoteTrack;
  lastSeen: number;
}

export type Direction = 'up' | 'down' | 'left' | 'right';

/**
 * Everything the lounge preview knows, outside React and outside three.js: the zone, the
 * simulated crowd, the viewer, the people in other tabs, chat bubbles and the viewer's own
 * mute and block lists (local only). The scene and the list view both read it.
 */
export class LoungeWorld {
  readonly zone: Zone;
  readonly grid: NavGrid;
  readonly sim: Simulation;
  readonly self: Person;
  path: Point[] = [];
  readonly keys = new Set<Direction>();
  readonly peers = new Map<string, Peer>();
  readonly bubbles = new Map<string, Bubble>();
  readonly muted = new Set<string>();
  readonly blocked = new Set<string>();
  /** Bumped whenever something the list view shows has changed. */
  version = 0;
  private carry = 0;
  private readonly channel: PresenceChannel | null;
  private unsubscribe: (() => void) | null = null;

  constructor(
    options: { seed: number; crowd: number; identity: PresenceIdentity; channel?: PresenceChannel | null },
    zone: Zone = salon,
  ) {
    this.zone = zone;
    this.grid = buildGrid(zone);
    this.sim = createSimulation(zone, options.seed, options.crowd, this.grid);
    this.self = {
      ...options.identity,
      picture: null,
      x: zone.spawn.x,
      z: zone.spawn.z,
      kind: 'self',
      sitting: false,
    };
    this.channel = options.channel ?? null;
  }

  connect() {
    if (!this.channel || this.unsubscribe) return;
    this.channel.join(this.identity(), this.self);
    this.unsubscribe = this.channel.subscribe((event) => {
      const at = performance.now();
      if (event.kind === 'leave') {
        if (this.peers.delete(event.id)) this.version += 1;
        return;
      }
      if (event.kind === 'chat') {
        this.hear(event.id, event.text, event.at, at);
        return;
      }
      let peer = this.peers.get(event.who.id);
      if (!peer) {
        peer = { who: event.who, track: new RemoteTrack(), lastSeen: at };
        this.peers.set(event.who.id, peer);
        this.version += 1;
      }
      peer.who = event.who;
      peer.lastSeen = at;
      peer.track.push(event.at, at);
    });
  }

  disconnect() {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.channel?.leave();
  }

  identity(): PresenceIdentity {
    return { id: this.self.id, name: this.self.name, avatar: this.self.avatar, frame: this.self.frame };
  }

  /** Advance the world to `now` (milliseconds); `dt` is the real time since the last tick, in seconds. */
  tick(now: number, dt: number) {
    const step = Math.min(dt, 0.25);
    this.carry += step;
    let steps = 0;
    while (this.carry >= SIM_STEP && steps < 8) {
      this.carry -= SIM_STEP;
      steps += 1;
      for (const event of stepSimulation(this.sim)) {
        const walker = this.sim.walkers.find((entry) => entry.id === event.id);
        if (walker) this.hear(walker.id, event.text, walker, now);
      }
    }
    if (steps) this.version += 1;
    this.moveSelf(step);
    this.channel?.move(this.self, now);
    for (const [id, peer] of this.peers) {
      if (now - peer.lastSeen > PEER_TIMEOUT_MS) {
        this.peers.delete(id);
        this.version += 1;
      }
    }
    for (const [id, bubble] of this.bubbles) if (bubble.until < now) this.bubbles.delete(id);
  }

  private moveSelf(dt: number) {
    let dx = 0;
    let dz = 0;
    if (this.keys.has('left')) dx -= 1;
    if (this.keys.has('right')) dx += 1;
    if (this.keys.has('up')) dz -= 1;
    if (this.keys.has('down')) dz += 1;
    if (dx || dz) {
      this.path = [];
      const length = Math.hypot(dx, dz);
      const next = resolveMove(this.zone, {
        x: this.self.x + (dx / length) * SELF_SPEED * dt,
        z: this.self.z + (dz / length) * SELF_SPEED * dt,
      });
      this.self.x = next.x;
      this.self.z = next.z;
      return;
    }
    let budget = SELF_SPEED * dt;
    while (budget > 0 && this.path.length) {
      const target = this.path[0];
      const distance = Math.hypot(target.x - this.self.x, target.z - this.self.z);
      if (distance <= budget) {
        this.self.x = target.x;
        this.self.z = target.z;
        this.path.shift();
        budget -= distance;
      } else {
        this.self.x += ((target.x - this.self.x) / distance) * budget;
        this.self.z += ((target.z - this.self.z) / distance) * budget;
        budget = 0;
      }
    }
  }

  /** Walk to a point around the furniture; with `instant`, arrive at once (reduced motion). */
  walkTo(point: Point, instant = false) {
    const path = findPath(this.grid, this.self, point);
    if (!path.length) return false;
    if (instant) {
      const end = path[path.length - 1];
      this.self.x = end.x;
      this.self.z = end.z;
      this.path = [];
    } else {
      this.path = path;
    }
    return true;
  }

  /** Walk up to a table: to the free side of the rug nearest to you. */
  approach(tableId: string, instant = false) {
    const table = this.zone.tables.find((entry) => entry.id === tableId);
    if (!table) return false;
    const angle = Math.atan2(this.self.z - table.z, this.self.x - table.x);
    return this.walkTo({ x: table.x + Math.cos(angle) * 2.9, z: table.z + Math.sin(angle) * 2.9 }, instant);
  }

  say(text: string, now: number) {
    const clean = cleanChat(text);
    if (!clean) return false;
    this.bubbles.set(this.self.id, { text: clean, until: now + BUBBLE_MS });
    this.channel?.say(clean, this.self);
    return true;
  }

  /** A message reached this browser: show it only if you are within earshot of where it was said. */
  hear(id: string, text: string, from: Point, now: number) {
    if (this.muted.has(id) || this.blocked.has(id)) return false;
    if (!withinEarshot(this.self, from)) return false;
    this.bubbles.set(id, { text, until: now + BUBBLE_MS });
    return true;
  }

  mute(id: string, on: boolean) {
    if (on) {
      this.muted.add(id);
      this.bubbles.delete(id);
    } else this.muted.delete(id);
    this.version += 1;
  }

  block(id: string, on: boolean) {
    if (on) {
      this.blocked.add(id);
      this.bubbles.delete(id);
    } else this.blocked.delete(id);
    this.version += 1;
  }

  /** Everyone in the room this frame, you first. Remote people are drawn at their interpolated position. */
  people(now: number): Person[] {
    const list: Person[] = [this.self];
    for (const walker of this.sim.walkers) {
      list.push({
        id: walker.id,
        name: walker.name,
        avatar: walker.avatar,
        picture: walker.picture,
        frame: walker.frame,
        x: walker.x,
        z: walker.z,
        kind: 'simulated',
        sitting: walker.state === 'sitting',
      });
    }
    for (const [id, peer] of this.peers) {
      const at = peer.track.sample(now) ?? peer.track.latest;
      if (!at) continue;
      list.push({ ...peer.who, id, picture: null, x: at.x, z: at.z, kind: 'remote', sitting: false });
    }
    return list;
  }

  tables() {
    return this.zone.tables.map((table) => ({
      table,
      seated: seatedAt(this.sim, table.id),
    }));
  }

  /** The table within reach of you, if any: shown as a prompt and opened with Enter. */
  nearbyTable() {
    return nearestTable(this.zone, this.self, 4.2);
  }

  /** Which table a person is at or near, for the list view and the person panel. */
  placeOf(person: Pick<Person, 'x' | 'z' | 'sitting'>) {
    const table = nearestTable(this.zone, person, 3.4);
    return { tableId: table?.id ?? null, sitting: Boolean(person.sitting && table) };
  }
}
