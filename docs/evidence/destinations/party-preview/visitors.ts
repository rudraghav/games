// An offline cast. This adapter returns only the same minimal facts as a party pulse.
// The live app never imports it. The preview has no session, invite, game or account.
import type { Party, PartyPulse } from '@games/api-client';
import type { Destination } from '@/shared/lounge-path';
import { meet, partyWorld, byObject, type Guest, type Self, type Cue } from './model/party-visit';

export const you: Self = { id: 'you', name: 'You', avatar: 1, frame: null };
export const friends = [
  { id: 'mira', name: 'Mira', avatar: 2, frame: null, held: 'coffee' },
  { id: 'dev', name: 'Dev', avatar: 3, frame: null, held: 'chai' },
  { id: 'tara', name: 'Tara', avatar: 0, frame: null, held: 'soda' },
] as const;

function start(zone: Destination, index: number) {
  const guest = friends[index];
  const world = partyWorld(zone, guest, zone === 'salon' ? [1, 3, 4][index] : [2, 8, 5][index]);
  world.hold(guest.held);
  return { guest, world };
}

export const indexFor = (zone: Destination) => (zone === 'salon' ? 2 : 0);

export function admit(alreadyHere: boolean, locked: boolean) {
  if (alreadyHere) return { here: false, note: 'Tara stepped out of the party.' };
  if (locked) return { here: false, note: 'Tara couldn’t enter. Unlock the door and try again.' };
  return { here: true, note: 'Tara joined the party. You can wave to her on the map.' };
}

export class Visitors {
  private cast;
  private last = 0;
  private serial = 0;
  private next = 0;
  private extra = false;
  private waitUntil = 0;

  constructor(readonly zone: Destination) {
    this.cast = friends.map((_, i) => start(zone, i));
  }

  read(body: PartyPulse, now: number, asGuest: boolean, extra: boolean, reduced: boolean): Party {
    const ownerId = asGuest ? friends[0].id : you.id;
    const count = extra ? 3 : 2;
    const cues = new Map<number, Cue>();
    const delta = this.last ? Math.min(1800, Math.max(0, now - this.last)) : 0;
    if (extra && !this.extra) {
      this.cast[2] = start(this.zone, 2);
      cues.set(2, 'wave');
      this.waitUntil = now + 11000;
    }
    this.extra = extra;
    if (!this.last) {
      cues.set(0, asGuest ? 'gather' : 'wave');
      this.waitUntil = now + 14000;
    }
    this.last = now;
    if (body.cue === 'gather' && !asGuest) {
      for (const { world } of this.cast.slice(0, count)) meet(world, body, reduced);
      this.waitUntil = now + 11000;
      cues.clear();
    } else if (body.cue) {
      cues.set(1, body.cue === 'wave' ? 'wave' : 'cheer');
      this.waitUntil = now + 12000;
    } else if (now >= this.waitUntil) {
      const i = this.next++ % count;
      cues.set(
        i,
        i === 0 && asGuest
          ? 'gather'
          : byObject(this.zone, this.cast[i].world)
            ? 'landmark'
            : 'wave',
      );
      this.waitUntil = now + 17000;
    }
    const self: Guest = {
      ...you,
      x: body.x,
      z: body.z,
      held: body.held ?? null,
      cue: null,
      cueId: null,
      dance: body.dance ?? null,
    };
    const people: Guest[] = [self];
    for (let i = 0; i < count; i++) {
      const { guest, world } = this.cast[i];
      // Integrate in short collision-tested steps between heartbeats.
      for (let t = 0; t < delta; t += 40) {
        world.tick(now - delta + t, Math.min(40, delta - t) / 1000, reduced);
      }
      const cue = cues.get(i) ?? null;
      people.push({
        ...guest,
        ...world.position,
        cue,
        dance: null,
        cueId: cue ? 'demo-' + ++this.serial : null,
      });
    }
    return {
      zone: this.zone,
      ownerId,
      revision: 1,
      people,
      tables: [],
      // One room. The doors between rooms need the server.
      spaces: [],
      elsewhere: [],
      house: [],
      houseTable: null,
      // Teams for Last Local need the server and the relay.
      runs: [],
      runsAvailable: false,
      beatMs: null,
      circle: null,
      voiceAvailable: false,
      voicePeers: null,
    };
  }
}
