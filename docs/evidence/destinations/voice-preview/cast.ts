// The app never imports this module. Use the same local visitors and collision
// model as the private-party preview, but put Dev beyond Mira's earshot.
import type { PartyPulse } from '@games/api-client';
import type { Destination } from '@/shared/lounge-path';
import { Visitors, friends } from 'local:visitors';
import { meet, partyWorld } from './model/party-visit';
import { withinEarshot } from './model/presence';
import { joined } from 'local:relay';

export class Rehearsal {
  private visitors;
  private dev;
  private previous = 0;

  constructor(zone: Destination) {
    this.visitors = new Visitors(zone);
    this.dev = partyWorld(zone, friends[1], 8);
    this.dev.walkTo({ x: -8.5, z: -1.2 }, true);
  }

  read(body: PartyPulse, now: number, reduced: boolean) {
    const result = this.visitors.read(body, now, false, false, reduced);
    if (body.cue === 'gather') meet(this.dev, body, reduced);
    for (let t = Math.max(this.previous, now - 1800); t < now; t += 40)
      this.dev.tick(t, Math.min(40, now - t) / 1000, reduced);
    this.previous = now;
    const people = result.people.map((p) =>
      p.id === friends[1].id ? { ...p, ...this.dev.position } : p,
    );
    const voicePeers = joined(body.voice_id)
      ? people
          .slice(1)
          .filter((p) => withinEarshot(body, p))
          .map((p) => ({ userId: p.id, voiceId: 'tone-' + p.id }))
      : null;
    return { ...result, people, voiceAvailable: true, voicePeers };
  }
}
