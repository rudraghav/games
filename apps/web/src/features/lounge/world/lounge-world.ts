import type { LoungePerson } from '@games/api-client/lounge-access';
import { EMOTE_MS, emoteOf, type Emote } from './model/emotes';
import { TOY_MS, toyOf, toyText, type Toy } from './model/toys';
import type { DanceStep } from './model/party-dance';
import type { Drink } from './model/drinks';
import { PhotoBook, photoAction, photoOf } from './model/photo';
import { anchorAt, PERSON_DIAMETER, salon, type Point, type Zone } from './model/layout';
import { buildGrid, findPath, resolveMove, type NavGrid } from './model/navigation';
import {
  admitPosition,
  PEER_TIMEOUT_MS,
  RemoteTrack,
  type ChatEvent,
  type PresenceState,
} from './model/presence';
import { canHear } from './model/hearing';
import { lookAhead, repulsion, step, still, type Motion } from './model/motion';
import { bump, carried, gripAt, rideAt, surfaceAt } from './model/surfaces';
import { screenToWorld } from './model/camera';
import { claims, freeMagnet, giveWay, magnetStep, passPull, type Claim, type MagnetState } from './model/magnet';
import { arrivalsBetween, type Arrival } from './model/arrivals';
import { quickSeat } from './model/quick-seat';
import { assignRooms, type ListedRoom } from './model/scene-spec';
import { createSimulation, SIM_STEP, stepSimulation, type Simulation } from './model/walkers';

import { destinationOf } from '@/shared/lounge-path';
import { nearLandmark, places } from './model/destinations';

export const BUBBLE_MS = 6000;

/** A bubble for these words; an emote shows its action for a shorter time. */
interface Bubble {
  text: string;
  until: number;
  at: number;
  /** The emote it carries, or null for words. */
  emote: Emote['id'] | null;
  landmark?: boolean;
  /** The toy result it carries (a roll, a flip, a card), or null. */
  toy: Toy | null;
}

function bubbleOf(body: string, now: number): Bubble {
  const emote = emoteOf(body);
  if (emote) return { text: emote.action, until: now + EMOTE_MS + 1200, at: now, emote: emote.id, toy: null };
  // Getting in (or stepping out of) a group photo reads as an action too (B9).
  const photo = photoOf(body);
  if (photo && photo.kind !== 'call')
    return { text: photoAction(photo.kind), until: now + EMOTE_MS + 1200, at: now, emote: 'photo', toy: null };
  // A toy's result stays up long enough to read, and to draw against.
  const toy = toyOf(body);
  if (toy) return { text: toyText(toy), until: now + TOY_MS, at: now, emote: null, toy };
  return { text: body, until: now + BUBBLE_MS, at: now, emote: null, toy: null };
}
const HEARD = 20;

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Person {
  id: string;
  name: string;
  avatar: number;
  picture: number | null;
  frame: string | null;
  photo?: string | null;
  x: number;
  z: number;
  velocity: Point;
  seated: boolean;
  /** What they hold from the tray (B7), if anything. */
  held: Drink | null;
  kind: 'self' | 'remote' | 'demo';
}

interface Peer {
  track: RemoteTrack;
  seat: PresenceState['seat'];
  held: Drink | null;
  lastSeen: number;
  accepted: { x: number; z: number; at: number } | null;
  /** The list of who is connected has had them. Until then, being missing from it means nothing. */
  listed: boolean;
  /** Their last message, believed or not. */
  said: PresenceState;
  /** Put back from that message: their next position counts as a first one. */
  recalled: boolean;
}

export type WorldEvent = 'snap' | 'release' | 'chip';

/**
 * Everything the lounge knows, outside React and outside three.js: the zone, you (position,
 * walking feel, the seat magnet), the people the server confirmed and where their presence
 * puts them, chat bubbles within earshot, mute and block, and the listed rooms. The scene
 * descriptor, the list view and the session all read it.
 */
/** How long a cushion you just walked to is watched for someone else's late claim. */
const ARRIVAL_WATCH_MS = 1500;

/** How often someone on a ride says where it has taken them. */
const RIDE_NOTE_MS = 4000;

/** The way each person steps when they stand on exactly the same point as someone else. */
export const wayOut = (id: string) =>
  // The golden angle keeps even neighbouring ids far apart.
  ([...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 99991, 7) * 2.399963) % (Math.PI * 2);

export class LoungeWorld {
  readonly zone: Zone;
  readonly grid: NavGrid;
  selfId = '';
  profile: LoungePerson = { id: '', name: 'You', avatar: 0, frame: null };
  position: Point;
  /** Where you were on a ride a moment ago. Others are told this, and carry you round themselves.
   * It is noted again now and then, so who hears you is worked out from about where you are. */
  private stopped: (Point & { at: number }) | null = null;
  /** Rides stand still with reduced motion. */
  private turning = true;
  motion: Motion = still();
  magnet: MagnetState = freeMagnet;
  path: Point[] = [];
  /** Where a tap-to-walk is heading, for the dotted preview. */
  pathGoal: Point | null = null;
  /** Distinguish a new walk command from movement along an existing path. */
  walkRevision = 0;
  /** The cushion a walk is heading for, if any: if someone else takes it, walk to the next. */
  pathAnchor: string | null = null;
  /** When the walk to `pathAnchor` ended: its claim is watched a moment longer (arrival races). */
  private pathDoneAt: number | null = null;
  readonly keys = new Set<Direction>();
  joystick: Point = { x: 0, z: 0 };
  readonly peers = new Map<string, Peer>();
  /** People the list dropped moments ago, in case it has them again. */
  private readonly left = new Map<string, Peer>();
  /** The server's people list: who may be drawn, with their verified names. */
  server = new Map<string, LoungePerson>();
  presenceKeys = new Set<string>();
  moderator = false;
  readonly blocked = new Set<string>();
  readonly muted = new Set<string>();
  private dancers = new Map<string, DanceStep>();
  private beat: ((now: number) => number) | null = null;
  /** Bubbles over people: words as said, or an emote's action ("waves") with when it began. */
  readonly bubbles = new Map<string, Bubble>();
  /** The last bubbles you heard, oldest first: the report dialog's fallback context. */
  readonly heard: ChatEvent[] = [];
  /** Group photo calls and answers heard (B9): who is in each picture. */
  readonly photos = new PhotoBook();
  /** When the last of them arrived (this device's clock), so the countdown reads a fresh time. */
  photoClock = 0;
  rooms: ListedRoom[] = [];
  look: Point = { x: 0, z: 0 };
  yaw = 0;
  demo: Simulation | null = null;
  /** Bumped whenever something the list view or panels show has changed. */
  version = 0;
  /** What you hold from the tray (B7), sent with your presence. */
  held: Drink | null = null;
  private carry = 0;
  private chipSpot: string | null = null;
  private readonly listeners = new Set<(event: WorldEvent, key: string) => void>();

  constructor(zone: Zone = salon, options: { demo?: number } = {}) {
    this.zone = zone;
    this.grid = buildGrid(zone);
    this.position = { ...zone.spawn };
    if (options.demo) this.demo = createSimulation(zone, 1129, options.demo, this.grid);
  }

  on(listener: (event: WorldEvent, key: string) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: WorldEvent, key: string) {
    for (const listener of this.listeners) listener(event, key);
  }

  // Fast local changes bypass React and the networking timers. Keep the
  // last point so the end of a short drag also reaches the mixer.
  private readonly spatial = new Set<() => void>();
  private lastMix: Point | null = null;
  private mixedAt = -Infinity;
  onSpatialChange(listener: () => void) {
    this.spatial.add(listener);
    return () => { this.spatial.delete(listener); };
  }

  private moved(now: number, immediate = false) {
    if (!this.spatial.size) return;
    if (!immediate && (now - this.mixedAt < 32 ||
      (this.position.x === this.lastMix?.x && this.position.z === this.lastMix.z))) return;
    this.mixedAt = now;
    this.lastMix = { ...this.position };
    for (const listener of this.spatial) listener();
  }

  /** The view's turn around the vertical (a quarter on portrait phones), for screen input. */
  setYaw(yaw: number) {
    if (this.yaw === yaw) return;
    this.yaw = yaw;
    this.moved(performance.now(), true);
  }

  press(direction: Direction, down: boolean) {
    if (down) this.keys.add(direction);
    else this.keys.delete(direction);
  }

  releaseKeys() {
    this.keys.clear();
  }

  /** Park the avatar when the player switches to a game in the party. */
  park() {
    this.releaseKeys();
    this.joystick = { x: 0, z: 0 };
    this.path = [];
    this.pathGoal = null;
    this.pathAnchor = null;
    this.pathDoneAt = null;
    this.motion = { ...still(), heading: this.motion.heading };
  }

  setRooms(rooms: ListedRoom[]) {
    this.rooms = rooms;
    this.version += 1;
  }

  setBlocked(ids: Iterable<string>) {
    this.blocked.clear();
    for (const id of ids) {
      this.blocked.add(id);
      this.bubbles.delete(id);
    }
    this.version += 1;
  }

  /** Back to the default framing: no look-ahead. */
  resetLook() {
    this.look = { x: 0, z: 0 };
  }

  setProfile(profile: LoungePerson) {
    this.selfId = profile.id;
    this.profile = profile;
    this.version += 1;
  }

  /** The server's list replaces who may be drawn. */
  /** People who came in since the last reading, for the arrival card; taken by the interface. */
  arrivals: Arrival[] = [];
  /** How many people have come in since you did: the doorway's curtains stir for each. */
  arrived = 0;
  private everyone: Set<string> | null = null;

  setPeople(people: readonly LoungePerson[], moderator: boolean) {
    const hidden = new Set([...this.muted, ...this.blocked]);
    const came = arrivalsBetween(this.everyone, people, this.selfId, hidden);
    this.arrived += came.length;
    this.arrivals.push(...came);
    this.arrivals = this.arrivals.slice(-3);
    this.everyone = new Set(people.map((person) => person.id));
    this.server = new Map(people.filter((person) => person.id !== this.selfId).map((person) => [person.id, person]));
    this.moderator = moderator;
    for (const id of this.dancers.keys()) if (id !== this.selfId && !this.server.has(id)) this.dancers.delete(id);
    this.version += 1;
  }

  /**
   * Who is connected now. This list and people's positions arrive separately, so someone who
   * has just come in can say where they are before a list made without them lands. Only a
   * person the list has had leaves by being missing; the rest time out in `tick`.
   *
   * Someone who refreshes the page speaks first. Then the list ends their old visit, and can
   * take a second or more to have the new one. They are put back where they said they are:
   * nobody asks them again. An empty list clears the room.
   */
  setPresenceKeys(ids: readonly string[]) {
    this.presenceKeys = new Set(ids);
    for (const id of this.dancers.keys()) if (id !== this.selfId && !this.presenceKeys.has(id)) this.dancers.delete(id);
    for (const [id, peer] of this.peers) {
      if (this.presenceKeys.has(id)) peer.listed = true;
      else if (peer.listed) {
        this.peers.delete(id);
        this.left.set(id, peer);
      }
    }
    if (!ids.length) this.left.clear();
    for (const [id, peer] of this.left) {
      if (!this.presenceKeys.has(id)) continue;
      if (!this.peers.has(id)) {
        this.receive(id, peer.said, peer.lastSeen);
        this.peers.get(id)!.recalled = true;
      }
      this.left.delete(id);
    }
    this.version += 1;
  }

  /** A position update from someone's presence, accepted only if believable. */
  receive(userId: string, state: PresenceState, now: number) {
    if (userId === this.selfId) return;
    let peer = this.peers.get(userId);
    if (!peer) {
      const listed = this.presenceKeys.has(userId);
      peer = { track: new RemoteTrack(), seat: null, held: null, lastSeen: now, accepted: null, listed, said: state, recalled: false };
      this.peers.set(userId, peer);
      this.version += 1;
    }
    peer.lastSeen = now;
    peer.said = state;
    // What they hold changes with or without a believable position.
    if (peer.held !== state.held) {
      peer.held = state.held;
      this.version += 1;
    }
    // Someone still on a ride says the same place again and again. The first time counts: the
    // ride has carried them round since then.
    const same = peer.accepted?.x === state.x && peer.accepted.z === state.z;
    if (same && !state.seat && !peer.seat && rideAt(this.zone, state)) return;
    const at = admitPosition(this.zone.bounds, peer.recalled ? null : peer.accepted, state, now);
    if (!at) return;
    peer.recalled = false;
    peer.accepted = { ...at, at: now };
    peer.track.push(at, now, state.drift, this.zone);
    if (peer.seat?.anchor !== state.seat?.anchor) this.version += 1;
    peer.seat = state.seat;
  }

  /** Replace the private snapshot in one step. The scene samples one clock per frame. */
  setDancers(steps: ReadonlyMap<string, DanceStep>, beat: (now: number) => number) {
    this.dancers = new Map(steps);
    this.beat = steps.size ? beat : null;
  }

  danceBeat(now: number) {
    return this.beat?.(now) ?? 0;
  }

  danceStep(id: string) {
    if (!this.dancers.size || this.muted.has(id) || (id !== this.selfId && !this.shown(id))) return;
    return this.dancers.get(id);
  }

  /** A moderator removed someone (confirmed by the server's list or a refused renewal). */
  forget(userId: string) {
    this.peers.delete(userId);
    this.left.delete(userId);
    this.server.delete(userId);
    this.dancers.delete(userId);
    this.bubbles.delete(userId);
    this.version += 1;
  }

  /** Is this person shown at all: confirmed by the server, present, not blocked. */
  shown(id: string) {
    return this.server.has(id) && this.peers.has(id) && !this.blocked.has(id);
  }

  /** May this person be in your pictures (B9): you, or someone shown and not muted. */
  readonly inPictures = (id: string) => id === this.selfId || (this.shown(id) && !this.muted.has(id));

  /** Where others are told you are. On a ride it stays put while you do, so riding sends nothing. */
  get standing(): Point {
    const { x, z } = this.stopped ?? this.position;
    return { x, z };
  }

  presenceState(): PresenceState {
    const anchor = this.magnet.mode === 'seated' ? this.magnet.anchor : null;
    return {
      ...this.standing,
      seat: anchor ? { anchor, since: this.magnet.since } : null,
      held: this.held,
      ...(anchor ? {} : { drift: this.motion.velocity }),
    };
  }

  /** Pick something up from the tray, or put it down (null). Others see it with your presence. */
  hold(drink: Drink | null) {
    if (this.held === drink) return;
    this.held = drink;
    this.version += 1;
  }

  /** Claims on anchors: other people's (shown ones only) and yours, the race decided. */
  claims(): Map<string, Claim> {
    const list: Claim[] = [];
    for (const [id, peer] of this.peers) if (peer.seat && this.shown(id)) list.push({ id, ...peer.seat });
    if (this.magnet.mode === 'seated' && this.magnet.anchor)
      list.push({ id: this.selfId, anchor: this.magnet.anchor, since: this.magnet.since });
    return claims(list);
  }

  private othersClaims() {
    const all = this.claims();
    for (const [anchor, claim] of all) if (claim.id === this.selfId) all.delete(anchor);
    return all;
  }

  private input(): Point {
    let x = this.joystick.x;
    let z = this.joystick.z;
    if (this.keys.has('left')) x -= 1;
    if (this.keys.has('right')) x += 1;
    if (this.keys.has('up')) z -= 1;
    if (this.keys.has('down')) z += 1;
    const length = Math.hypot(x, z);
    if (length > 1) {
      x /= length;
      z /= length;
    }
    if (length > 0.05) {
      this.path = [];
      this.pathGoal = null;
      this.pathAnchor = null;
      // Keys and the joystick are screen directions; the view may be turned a quarter.
      return screenToWorld({ x, z }, this.yaw);
    }
    const next = this.path[0];
    if (!next) return { x: 0, z: 0 };
    const dx = next.x - this.position.x;
    const dz = next.z - this.position.z;
    const gap = Math.hypot(dx, dz);
    // The floor of a ride moves on under your goal, so close is there.
    const riding = this.path.length === 1 && rideAt(this.zone, this.position) && rideAt(this.zone, next);
    if (gap < (riding ? 0.9 : 0.12)) {
      this.path.shift();
      if (!this.path.length) this.pathGoal = null;
      return this.input();
    }
    // Ease into the last waypoint instead of overshooting it.
    const strength = this.path.length === 1 ? Math.min(1, gap / 1.2) : 1;
    return { x: (dx / gap) * strength, z: (dz / gap) * strength };
  }

  /** Where someone is now: a ride has gone on turning since they told us. */
  private whereabouts(told: Point & { at: number }, now: number): Point {
    const ride = this.turning ? rideAt(this.zone, told) : null;
    return ride ? carried(ride, told, (now - told.at) / 1000) : told;
  }

  /** Advance to `now` (ms); `dt` is the real time since the last tick, in seconds. */
  tick(now: number, dt: number, reducedMotion: boolean, wallClock = Date.now()) {
    const step_ = Math.min(dt, 0.1);
    if (this.demo) {
      this.carry += step_;
      let steps = 0;
      while (this.carry >= SIM_STEP && steps < 6) {
        this.carry -= SIM_STEP;
        steps += 1;
        stepSimulation(this.demo);
      }
    }
    const taken = this.othersClaims();
    // Someone took the cushion you are walking to (or just reached): go to the nearest free
    // one at that table. Watched for a moment after arriving, since claims arrive late.
    if (this.pathAnchor && !this.path.length) {
      this.pathDoneAt ??= wallClock;
      if (wallClock - this.pathDoneAt > ARRIVAL_WATCH_MS) this.pathAnchor = null;
    }
    if (this.pathAnchor && this.magnet.mode === 'free') {
      const other = giveWay(this.pathAnchor, this.zone.anchors, taken);
      if (other) this.walkTo({ x: other.x, z: other.z }, false);
      else if (taken.has(this.pathAnchor)) this.pathAnchor = null;
    }
    const wanted = this.input();
    // A visual prediction cannot push the local avatar. Avoid composing all
    // the names, pictures and velocities a second time on every render.
    const others: Point[] = [];
    for (const [id, peer] of this.peers) {
      if (!peer.accepted || !this.shown(id)) continue;
      others.push(this.whereabouts(peer.accepted, now));
    }
    if (this.demo) for (const person of this.demo.walkers) others.push(person);
    const speed = Math.hypot(this.motion.velocity.x, this.motion.velocity.z);
    const seats = this.zone.anchors.filter((anchor) => anchor.kind === 'seat' && this.listedSpot(anchor.spot));
    const bias = this.magnet.mode === 'free' && !this.path.length ? passPull(this.position, speed, seats, taken, this.magnet.cooldown) : { x: 0, z: 0 };
    this.turning = !reducedMotion;
    const floor = this.magnet.mode === 'free' ? surfaceAt(this.zone, this.position) : null;
    // Riders share a floor, and drivers bounce. Neither is nudged aside like people who walk.
    const push = this.magnet.mode === 'free' && !floor ? repulsion(this.position, others, undefined, wayOut(this.selfId)) : { x: 0, z: 0 };
    const steer = { x: wanted.x + bias.x + push.x * 0.5, z: wanted.z + bias.z + push.z * 0.5 };
    this.motion = step(this.motion, steer, step_, undefined, floor ? gripAt(this.zone, this.position, this.path.length > 0) : 1);
    if (floor?.kind === 'rink') {
      const hit = bump(this.position, others.filter((other) => surfaceAt(this.zone, other) === floor));
      if (hit) this.motion = { ...this.motion, velocity: hit };
    }
    const before = this.position;
    if (this.magnet.mode !== 'seated') {
      const next = resolveMove(this.zone, {
        x: this.position.x + this.motion.velocity.x * step_,
        z: this.position.z + this.motion.velocity.z * step_,
      });
      this.position = next;
    }
    if (floor?.kind === 'ride' && this.turning) {
      const walking = Math.hypot(this.motion.velocity.x, this.motion.velocity.z) > 0.05;
      if (walking) this.stopped = null;
      else if (!this.stopped || now - this.stopped.at >= RIDE_NOTE_MS) this.stopped = { ...before, at: now };
      this.position = carried(floor, this.position, step_);
    } else this.stopped = null;
    const magnet = magnetStep(this.magnet, {
      position: this.position,
      speed: Math.hypot(this.motion.velocity.x, this.motion.velocity.z),
      input: wanted,
      anchors: this.zone.anchors,
      taken,
      self: this.selfId,
      // Under reduced motion the pull lands at once.
      dt: reducedMotion && this.magnet.mode !== 'seated' ? 5 : step_,
      now: wallClock,
    });
    this.magnet = magnet.state;
    this.position = magnet.position;
    // Settling on any cushion ends the watch.
    if (this.magnet.mode !== 'free') this.pathAnchor = null;
    // You gave way to an earlier claim: walk to the free cushion it found.
    if (magnet.moveTo) {
      const other = this.zone.anchors.find((anchor) => anchor.id === magnet.moveTo);
      if (other) this.walkTo({ x: other.x, z: other.z }, false);
    }
    if (magnet.facing !== null) {
      this.motion = { ...this.motion, velocity: { x: 0, z: 0 }, heading: magnet.facing, lean: 0, phase: 0 };
    }
    for (const event of magnet.events) {
      this.emit(event, this.magnet.anchor ?? this.magnet.cooldown ?? '');
      this.version += 1;
    }
    // "Join this table" appears when you settle at a listed table's seat.
    const spot = this.seatedSpot();
    if (spot !== this.chipSpot) {
      this.chipSpot = spot;
      if (spot) this.emit('chip', spot);
      this.version += 1;
    }
    this.look = lookAhead(this.look, this.motion.velocity, step_, reducedMotion);
    for (const [id, peer] of this.left) if (now - peer.lastSeen > PEER_TIMEOUT_MS) this.left.delete(id);
    for (const [id, peer] of this.peers) {
      // Quiet is not gone: a still person sends nothing, but stays while present.
      if (now - peer.lastSeen > PEER_TIMEOUT_MS && !this.presenceKeys.has(id)) {
        this.peers.delete(id);
        this.dancers.delete(id);
        this.version += 1;
      }
    }
    for (const [id, bubble] of this.bubbles) if (bubble.until < now) this.bubbles.delete(id);
    this.photos.prune(now);
    this.moved(now);
  }

  private listedSpot(spot: string | null) {
    if (!spot) return false;
    const index = this.zone.spots.findIndex((entry) => entry.id === spot);
    return index >= 0 && index < this.rooms.length;
  }

  /** The listed room at a table spot, if one is there. */
  roomAt(spot: string | null) {
    if (!spot) return null;
    return assignRooms(this.zone.spots, this.rooms).find((entry) => entry.spot.id === spot)?.room ?? null;
  }

  /** The arrivals not shown yet, oldest first; each is handed out once. */
  takeArrivals() {
    const taken = this.arrivals;
    this.arrivals = [];
    return taken;
  }

  /** The best table to sit down and join now ("Quick seat"), never the one whose code is given. */
  quickSeat(exclude: string | null = null) {
    return quickSeat(assignRooms(this.zone.spots, this.rooms), this.position, exclude);
  }

  /** The table a listed room is drawn at, if it has one. */
  spotOf(code: string) {
    return assignRooms(this.zone.spots, this.rooms).find((entry) => entry.room?.code === code)?.spot.id ?? null;
  }

  /** The table spot you are seated at, when a listed room is there. */
  seatedSpot() {
    if (this.magnet.mode !== 'seated') return null;
    const anchor = this.zone.anchors.find((entry) => entry.id === this.magnet.anchor);
    return anchor?.spot && this.listedSpot(anchor.spot) ? anchor.spot : null;
  }

  /** The table you are seated at, with or without a game there (a sofa is not a table). */
  seatedTable() {
    if (this.magnet.mode !== 'seated') return null;
    return this.zone.anchors.find((entry) => entry.id === this.magnet.anchor)?.spot ?? null;
  }

  /** Stand up: leave the anchor as if you had pushed away. */
  standUp() {
    if (this.magnet.mode === 'free') return;
    const left = this.magnet.anchor;
    if (this.magnet.mode === 'seated') this.emit('release', left ?? '');
    this.magnet = { ...freeMagnet, cooldown: left };
    const anchor = this.zone.anchors.find((entry) => entry.id === left);
    if (anchor) {
      // Step back from the table so the magnet does not take you straight back.
      const back = resolveMove(this.zone, {
        x: anchor.x - Math.cos(anchor.facing) * 1.0,
        z: anchor.z - Math.sin(anchor.facing) * 1.0,
      });
      this.walkTo(back, false);
    }
    this.version += 1;
  }

  /** Walk to a point around the furniture. Under reduced motion the walk is instant. */
  walkTo(point: Point, instant: boolean) {
    if (this.magnet.mode !== 'free') this.magnet = { ...freeMagnet, cooldown: this.magnet.anchor };
    const anchor = anchorAt(this.zone, point, 0.75);
    const goal = anchor ?? point;
    const path = findPath(this.grid, this.position, goal);
    if (!path.length) return false;
    this.walkRevision += 1;
    if (anchor) path[path.length - 1] = { x: anchor.x, z: anchor.z };
    if (instant) {
      const end = path[path.length - 1];
      this.position = anchor ? { x: anchor.x, z: anchor.z } : resolveMove(this.zone, end);
      this.path = [];
      this.pathGoal = null;
      this.pathAnchor = null;
      this.motion = { ...this.motion, velocity: { x: 0, z: 0 } };
      this.moved(performance.now(), true);
    } else {
      this.path = path;
      this.pathGoal = goal;
      this.pathAnchor = anchor?.id ?? null;
      this.pathDoneAt = null;
    }
    this.version += 1;
    return true;
  }

  /** Walk up to a table spot: its nearest free cushion, or the rug's edge. */
  approach(spot: string, instant: boolean) {
    const table = this.zone.spots.find((entry) => entry.id === spot);
    if (!table) return false;
    const taken = this.othersClaims();
    const free = this.zone.anchors
      .filter((anchor) => anchor.spot === spot && !taken.has(anchor.id))
      .sort((a, b) => Math.hypot(a.x - this.position.x, a.z - this.position.z) - Math.hypot(b.x - this.position.x, b.z - this.position.z))[0];
    if (free) return this.walkTo(free, instant);
    const angle = Math.atan2(this.position.z - table.z, this.position.x - table.x);
    return this.walkTo({ x: table.x + Math.cos(angle) * 3.3, z: table.z + Math.sin(angle) * 3.3 }, instant);
  }

  /** Your own photo call or answer, as the server stamped it (B9). */
  photoSent(message: ChatEvent, now: number) {
    if (this.notePhoto(message, this.selfId, now, true)) this.version += 1;
  }

  private notePhoto(message: ChatEvent, from: string, now: number, near: boolean) {
    const photo = photoOf(message.body);
    if (!photo) return false;
    this.photoClock = Math.max(this.photoClock, now);
    if (photo.kind === 'call') this.photos.hearCall({ id: message.id, host: from, sentAt: message.sentAt, heardAt: now, near });
    else this.photos.hearAnswer({ call: photo.call, user: from, kind: photo.kind, sentAt: message.sentAt, heardAt: now });
    return true;
  }

  // The animation only reacts to accepted bubbles, after earshot and moderation filters.
  // It is a visual reply, with no score, reward or trusted position attached.
  landmarkAt = -Infinity;
  private landmarkUser = '';
  get landmarkLine() {
    const actor = this.landmarkUser === this.selfId ? this.profile : this.server.get(this.landmarkUser);
    return actor ? actor.name + ' ' + places[destinationOf(this.zone.id)].result : '';
  }
  landmarkActive(now: number) {
    return now - this.landmarkAt < BUBBLE_MS &&
      !this.muted.has(this.landmarkUser) && !this.blocked.has(this.landmarkUser) &&
      (this.landmarkUser === this.selfId || this.shown(this.landmarkUser));
  }
  private showBubble(user: string, body: string, now: number, position: Point) {
    const id = destinationOf(this.zone.id);
    const place = places[id];
    if (id !== 'salon' && body === place.token && nearLandmark(position)) {
      this.landmarkAt = now;
      this.landmarkUser = user;
      this.moved(now, true);
      this.bubbles.set(user, { text: place.result, until: now + BUBBLE_MS, at: now, emote: null, toy: null, landmark: true });
    } else this.bubbles.set(user, bubbleOf(body, now));
  }

  /** You said something; it shows over your circle at once. */
  said(text: string, now: number) {
    this.showBubble(this.selfId, text, now, this.position);
    this.version += 1;
  }

  /**
   * Your toy is in the air: its "rolls a die…" shows at once, until the server's result
   * arrives (`said`) or the send fails (`unsay`).
   */
  pending(text: string, now: number) {
    this.bubbles.set(this.selfId, { text, until: now + TOY_MS, at: now, emote: null, toy: null });
    this.version += 1;
  }

  /** Take back what `said` or `pending` showed over you: the send failed. */
  unsay() {
    if (this.bubbles.delete(this.selfId)) this.version += 1;
  }

  /** A bubble arrived: shown only within earshot, never from someone muted or blocked. */
  hear(message: ChatEvent, now: number) {
    if (message.userId === this.selfId || this.muted.has(message.userId) || this.blocked.has(message.userId)) return false;
    const told = this.peers.get(message.userId)?.accepted;
    const speaker = told && this.whereabouts(told, now);
    const near = Boolean(speaker && canHear(this.zone.id, this.position, speaker));
    // A group photo's call and answers count wherever the speaker stands (the picture is of
    // everyone in it), even from someone who arrived a moment ago and is not on the people list
    // yet: who may be in a picture is decided when it is drawn (B9). Only a call heard within
    // earshot is offered.
    const photo = this.notePhoto(message, message.userId, now, near);
    if (!this.server.has(message.userId) || !near) {
      if (photo) this.version += 1;
      return false;
    }
    this.showBubble(message.userId, message.body, now, speaker!);
    this.heard.push(message);
    if (this.heard.length > HEARD) this.heard.shift();
    this.version += 1;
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

  /** Everyone drawn this frame, you first. Remote people at their interpolated position. */
  people(now: number): Person[] {
    const list: Person[] = [
      {
        id: this.selfId || 'self',
        name: this.profile.name,
        avatar: this.profile.avatar,
        picture: null,
        frame: this.profile.frame,
        photo: this.profile.photo,
        x: this.position.x,
        z: this.position.z,
        velocity: this.motion.velocity,
        seated: this.magnet.mode === 'seated',
        held: this.held,
        kind: 'self',
      },
    ];
    for (const [id, peer] of this.peers) {
      const known = this.server.get(id);
      if (!known || this.blocked.has(id)) continue;
      const at = peer.track.sample(now, this.turning) ?? peer.track.latest;
      if (!at) continue;
      list.push({
        ...known,
        picture: null,
        x: at.x,
        z: at.z,
        velocity: peer.track.velocity(now),
        seated: Boolean(peer.seat),
        held: peer.held,
        kind: 'remote',
      });
    }
    if (this.demo) {
      for (const walker of this.demo.walkers) {
        list.push({
          id: walker.id,
          name: walker.name,
          avatar: walker.avatar,
          picture: walker.picture,
          frame: walker.frame,
          x: walker.x,
          z: walker.z,
          velocity: { x: 0, z: 0 },
          seated: walker.state === 'sitting',
          held: null,
          kind: 'demo',
        });
      }
    }
    return list;
  }

  /** The person nearest to you within `reach`, for the contextual chips. */
  nearestPerson(now: number, reach = PERSON_DIAMETER * 2.2) {
    let best: Person | null = null;
    let bestDistance = reach;
    for (const person of this.people(now)) {
      if (person.kind === 'self') continue;
      const distance = Math.hypot(person.x - this.position.x, person.z - this.position.z);
      if (distance < bestDistance) {
        best = person;
        bestDistance = distance;
      }
    }
    return best;
  }
}
