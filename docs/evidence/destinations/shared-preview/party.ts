// Same-device rehearsal only. The app uses FastAPI for these decisions.
import type { Party, PartyPulse, CircleCommand } from '@games/api-client';
import type { Destination } from '@/shared/lounge-path';
import { partyWorld, position, type Guest } from './model/party-visit';
import { SharedTables } from 'local:shared-tables';
import { SharedCircles } from 'local:shared-circles';

export const guests = ['Mira', 'Ravi', 'Nila', 'Dev'].map((name, index) => ({
  id: name.toLowerCase(),
  name,
  avatar: index + 1,
  frame: null,
}));
export const names = Object.fromEntries(guests.map((g) => [g.id, g.name]));
const ids = guests.map((g) => g.id);
export const indexFor = (id: string, zone: Destination) =>
  ids.indexOf(id) * (zone === 'salon' ? 1 : 2);
const empty = () => new Map<string, { guest: Guest; until: number }>();

export class PartyHouse {
  transit = 0;
  readonly tables = new SharedTables(ids);
  private circles = new SharedCircles(ids);
  private poses = empty();
  private grants = new Map<string, { scope: string | null; voiceId: string }>();
  private serial = 0;
  private listeners = new Set<() => void>();
  private floorListeners = new Map<string, () => void>();
  listen(id: string, callback: () => void) {
    this.floorListeners.set(id, callback);
    return () => {
      if (this.floorListeners.get(id) === callback) this.floorListeners.delete(id);
    };
  }
  private generation = 0;
  private playing = new Set<string>();
  zone: Destination = 'garden';

  constructor(private clock = () => performance.now()) {
    this.move(this.zone);
  }
  snapshot = () => this.generation;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  move(zone: Destination) {
    this.zone = zone;
    this.circles = new SharedCircles(ids);
    this.grants.clear();
    this.poses = empty();
    this.playing.clear();
    for (const person of guests) {
      const body = position(partyWorld(zone, person, indexFor(person.id, zone)), zone, null);
      this.poses.set(person.id, {
        guest: { ...person, x: body.x, z: body.z, held: null, cue: null, cueId: null, dance: null },
        until: 0,
      });
    }
    this.generation++;
    for (const listener of this.listeners) listener();
  }
  private requireFloor(id: string) {
    if (!this.poses.has(id) || this.playing.has(id)) throw new Error('Return to the floor first.');
  }
  atGame(id: string, playing: boolean) {
    if (playing) {
      this.requireFloor(id);
      this.grants.delete(id);
      this.circles.depart(id);
      this.playing.add(id);
      const row = this.poses.get(id)!;
      row.guest = { ...row.guest, dance: null, cue: null, cueId: null };
      this.prune();
    } else this.playing.delete(id);
  }
  private prune() {
    for (const [id, grant] of this.grants) {
      if (this.circles.view(id, this.clock()).id !== grant.scope) this.grants.delete(id);
    }
  }
  act(id: string, cmd: CircleCommand, expected: string | null) {
    this.requireFloor(id);
    if (cmd.action === 'invite') this.requireFloor(cmd.targetId);
    const value = this.circles.change(id, cmd, expected, this.clock());
    this.prune();
    return value;
  }
  joinVoice(id: string, scope: string | null) {
    this.requireFloor(id);
    const circle = this.circles.view(id, this.clock());
    if (scope !== circle.id || (scope && circle.memberIds.length < 2))
      throw new Error('Check your audience.');
    const voiceId = 'tone-' + ++this.serial;
    this.grants.set(id, { scope, voiceId });
    return voiceId;
  }
  leaveVoice(id: string, token: string) {
    if (this.grants.get(id)?.voiceId === token) this.grants.delete(id);
  }
  private audible(id: string, other: string) {
    const a = this.grants.get(id),
      b = this.grants.get(other);
    if (!a || !b || id === other || a.scope !== b.scope) return false;
    const p = this.poses.get(id)!.guest,
      q = this.poses.get(other)!.guest;
    return Boolean(a.scope) || Math.hypot(p.x - q.x, p.z - q.z) < 7;
  }
  canHear(id: string, token: string, other: string, otherToken: string) {
    return (
      this.grants.get(id)?.voiceId === token &&
      this.grants.get(other)?.voiceId === otherToken &&
      this.audible(id, other)
    );
  }
  pulse(id: string, body: PartyPulse): Party {
    this.requireFloor(id);
    if (body.zone !== this.zone) throw new Error('The party moved.');
    const now = this.clock();
    const pose = this.poses.get(id)!;
    const old = pose.guest;
    const changed =
      old.x !== body.x ||
      old.z !== body.z ||
      old.held !== (body.held ?? null) ||
      old.dance !== (body.dance ?? null) ||
      Boolean(body.cue);
    if (body.cue && (body.cue !== 'gather' || id === ids[0])) {
      pose.guest.cue = body.cue;
      pose.guest.cueId = 'cue-' + ++this.serial;
      pose.until = now + 5000;
    }
    pose.guest = {
      ...pose.guest,
      x: body.x,
      z: body.z,
      held: body.held ?? null,
      dance: body.dance ?? null,
    };
    // Simulate only the empty signal. Every recipient still has to read its own view.
    if (changed)
      for (const [peer, wake] of this.floorListeners) {
        if (peer !== id && !this.playing.has(peer)) queueMicrotask(wake);
      }
    const people = [...this.poses.values()]
      .filter(({ guest }) => !this.playing.has(guest.id))
      .map(({ guest, until }) => ({
        ...guest,
        ...(now >= until ? { cue: null, cueId: null } : {}),
      }));
    const voicePeers =
      body.voice_id && this.grants.get(id)?.voiceId === body.voice_id
        ? [...this.grants]
            .filter(([other]) => this.audible(id, other))
            .map(([userId, g]) => ({ userId, voiceId: g.voiceId }))
        : null;
    return {
      zone: this.zone,
      ownerId: ids[0],
      revision: this.generation,
      // One room. The doors between rooms need the server.
      spaces: [],
      elsewhere: [],
      house: [],
      houseTable: null,
      // Teams for Last Local need the server and the relay.
      runs: [],
      runsAvailable: false,
      beatMs: Math.floor(now % 8000),
      people,
      voiceAvailable: true,
      voicePeers,
      circle: this.circles.view(id, now),
      tables: this.tables.view(id),
    };
  }
}
