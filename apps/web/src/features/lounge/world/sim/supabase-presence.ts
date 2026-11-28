/**
 * SKETCH ONLY, not wired and not imported anywhere: how `PresenceChannel` would run on
 * Supabase Realtime for the MVP. Kept as a typed stub so the shape is reviewed with the code.
 *
 * Channels and sharding
 * - One Realtime channel per zone instance: `lounge:{zoneId}:{instance}` with
 *   `config: { private: true, presence: { key: playerId }, broadcast: { self: false, ack: false } }`.
 * - An instance holds about 50 people. A server endpoint (`POST /v1/lounge/zones/{zone}/enter`,
 *   FastAPI, Router → Service → Repository) picks the fullest instance under the cap that has
 *   the caller's friends, or opens a new one, and returns `{ instance, channelToken }`.
 *   Occupancy is counted from Realtime presence (or a short-TTL counter), never from stored
 *   positions. Hosts and friends can ask for "the instance my friend is in".
 * - Private channels with RLS on `realtime.messages`: a member may join only the instance the
 *   server assigned (claim in the channel token), and may not join while banned from the zone.
 *
 * What goes where
 * - Presence (`channel.track`): identity only (id, name, avatar, frame, seated table). It changes
 *   rarely, so presence diffs stay small. Join/leave come from presence `join`/`leave` events.
 * - Broadcast `pos` at ≤10 Hz through the same `PresenceThrottle` as the BroadcastChannel
 *   transport: `{ id, x, z }` rounded to 2 decimals (about 30 bytes). 50 people × 10 Hz is 500
 *   messages a second in, 25,000 fan-out a second per instance: check the plan's message quota;
 *   drop to 5 Hz when the instance is busy, and send nothing while standing still apart from
 *   a 2 s heartbeat.
 * - Broadcast `chat`: `{ id, text, x, z }`. Receivers apply `withinEarshot`. The MVP should move
 *   chat through a server endpoint instead (rate limit, length limit, word filter, report
 *   evidence, mute/block enforced server-side), which then broadcasts to the instance.
 * - Positions are never stored. Chat is not stored either, except a short report buffer (the
 *   last few messages a reporter saw, attached to the report) with a fixed retention.
 *
 * Moderation hooks the server will need (none exist yet)
 * - Zone kick: remove a member from the instance channel now (revoke the channel token, push a
 *   `kicked` broadcast the client obeys, refuse re-entry for N minutes).
 * - Zone ban: stored per zone (and per hosted space), checked by the enter endpoint and by RLS.
 * - Room kick + ban at a table: today a host can only remove someone in the lobby and they can
 *   rejoin with the same code. A table in the world is an ordinary room, so it needs a room ban
 *   list checked on join (and by invite token), plus kick during play.
 */

import type { PresenceChannel, PresenceEvent, PresenceIdentity, PresencePosition } from './presence';

export class SupabasePresenceSketch implements PresenceChannel {
  constructor(
    readonly zoneId: string,
    readonly instance: string,
  ) {}

  join(self: PresenceIdentity, at: PresencePosition): void {
    void self;
    void at;
    throw new Error('Sketch only: Supabase presence is not wired in the prototype.');
  }

  move(at: PresencePosition, now: number): void {
    void at;
    void now;
  }

  say(text: string, at: PresencePosition): void {
    void text;
    void at;
  }

  subscribe(listener: (event: PresenceEvent) => void): () => void {
    void listener;
    return () => undefined;
  }

  leave(): void {}
}
