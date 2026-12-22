'use client';
import type { Relay } from './arcade-relay';
import { BroadcastMotion } from './model/broadcast-motion';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { inboxMessage } from '@games/api-client/lounge';
import {
  PresenceThrottle,
  parseState,
  type ChatEvent,
  type PresenceChannel,
  type PresenceEvent,
  type PresenceState,
} from './model/presence';

/**
 * The two `PresenceChannel` transports and the choice between them.
 *
 * - Hosted (`RealtimePresence`): the zone instance's private Supabase Realtime channel from
 *   the enter response, keyed by the server-confirmed user id, plus the person's own private
 *   inbox for chat bubbles, which only the server (via `realtime.send`) writes to.
 * - Local and tests (`BroadcastPresence`): a BroadcastChannel named after the topic, because
 *   local development has no Realtime. Chat comes from the `say` response's `relay_to`.
 *
 * `NEXT_PUBLIC_LOUNGE_TRANSPORT=broadcast|realtime` overrides the default (Realtime when a
 * Supabase client is configured, BroadcastChannel otherwise).
 */

class Listeners {
  private readonly set = new Set<(event: PresenceEvent) => void>();
  add(listener: (event: PresenceEvent) => void) {
    this.set.add(listener);
    return () => {
      this.set.delete(listener);
    };
  }
  emit(event: PresenceEvent) {
    for (const listener of this.set) listener(event);
  }
}

type LocalWire =
  | { type: 'hello' | 'state'; from: string; state: PresenceState }
  | { type: 'leave'; from: string }
  | { type: 'arcade'; payload: Relay }
  | { type: 'chat'; to: string[]; message: ChatEvent };

/** Presence between tabs (and, in tests, bridged browser contexts) of one machine. */
export class BroadcastPresence implements PresenceChannel {
  private channel: BroadcastChannel | null = null;
  private self = '';
  private state: PresenceState = { x: 0, z: 0, seat: null, held: null };
  // Local delivery is free: keep a heartbeat so a crashed tab still times out.
  private readonly throttle = new PresenceThrottle(undefined, 2000);
  private readonly listeners = new Listeners();
  private readonly viewers = new Set<(payload: unknown) => void>();
  observeRadar(receive: (payload: unknown) => void) {
    this.viewers.add(receive);
    return () => { this.viewers.delete(receive); };
  }
  private readonly keys = new Set<string>();

  constructor(private readonly topic: string) {}

  async join(self: string, state: PresenceState) {
    if (typeof BroadcastChannel === 'undefined') return;
    this.self = self;
    this.state = state;
    this.channel = new BroadcastChannel(this.topic);
    this.channel.onmessage = (message) => this.receive(message.data);
    this.post({ type: 'hello', from: self, state });
    this.listeners.emit({ kind: 'status', status: 'live' });
  }

  move(state: PresenceState, now: number) {
    this.state = state;
    const send = this.throttle.offer(state, now);
    if (send) this.post({ type: 'state', from: this.self, state: send });
  }

  relay(message: ChatEvent, to: readonly string[]) {
    this.post({ type: 'chat', to: [...to], message });
  }

  subscribe(listener: (event: PresenceEvent) => void) {
    return this.listeners.add(listener);
  }

  async leave() {
    if (this.self) this.post({ type: 'leave', from: this.self });
    this.channel?.close();
    this.channel = null;
    this.listeners.emit({ kind: 'status', status: 'closed' });
  }

  radar(payload: Relay) {
    this.post({ type: 'arcade', payload });
  }

  private post(message: LocalWire) {
    this.channel?.postMessage(message);
  }

  private receive(data: unknown) {
    if (!data || typeof data !== 'object') return;
    const message = data as Record<string, unknown>;
    const from = typeof message.from === 'string' ? message.from : null;
    if (message.type === 'arcade') {
      for (const view of this.viewers) view(message.payload);
      return;
    }
    if (message.type === 'chat') {
      const to = Array.isArray(message.to) ? message.to : [];
      const chat = inboxMessage.safeParse(message.message);
      if (chat.success && to.includes(this.self)) this.listeners.emit({ kind: 'chat', message: chat.data });
      return;
    }
    if (!from || from === this.self) return;
    if (message.type === 'leave') {
      this.keys.delete(from);
      this.listeners.emit({ kind: 'keys', userIds: [...this.keys] });
      return;
    }
    const state = parseState(message.state);
    if (!state || (message.type !== 'state' && message.type !== 'hello')) return;
    if (!this.keys.has(from)) {
      this.keys.add(from);
      this.listeners.emit({ kind: 'keys', userIds: [...this.keys] });
    }
    // A newcomer says hello; answer so they see us before our next heartbeat.
    if (message.type === 'hello') this.post({ type: 'state', from: this.self, state: this.state });
    this.listeners.emit({ kind: 'state', userId: from, state });
  }
}

/** The hosted transport: Supabase Realtime private channels from the enter response. */
export class RealtimePresence implements PresenceChannel {
  private zone: RealtimeChannel | null = null;
  private inbox: RealtimeChannel | null = null;
  private self = '';
  private readonly throttle = new BroadcastMotion();
  private latest: PresenceState | null = null;
  private readonly listeners = new Listeners();
  private readonly viewers = new Set<(payload: unknown) => void>();
  observeRadar(receive: (payload: unknown) => void) {
    this.viewers.add(receive);
    return () => { this.viewers.delete(receive); };
  }

  constructor(
    private readonly client: SupabaseClient,
    private readonly ticket: { topic: string; inbox: string },
    private readonly accessToken: () => Promise<string | null>,
  ) {}

  async join(self: string, state: PresenceState) {
    this.self = self;
    const token = await this.accessToken();
    if (token) await this.client.realtime.setAuth(token);
    this.listeners.emit({ kind: 'status', status: 'connecting' });
    const zone = this.client.channel(this.ticket.topic, {
      config: { private: true, presence: { key: self }, broadcast: { self: false, ack: false } },
    });
    zone.on('presence', { event: 'sync' }, () => {
      if (this.zone !== zone) return;
      const roster = zone.presenceState();
      this.throttle.sync(Object.values(roster).reduce((n, entries) => n + entries.length, 0));
      this.listeners.emit({ kind: 'keys', userIds: Object.keys(roster) });
    });
    // No heartbeat on this transport (every send costs a message per receiver): when someone
    // arrives, send where you are once, so they see you standing still.
    zone.on('presence', { event: 'join' }, ({ key }) => {
      if (key !== self) this.throttle.force();
    });
    zone.on('broadcast', { event: 'arcade' }, ({ payload }) => {
      if (this.zone === zone) for (const view of this.viewers) view(payload);
    });
    zone.on('broadcast', { event: 'pos' }, ({ payload }) => {
      const from = payload && typeof payload.from === 'string' ? payload.from : null;
      const parsed = parseState(payload);
      // The claimed sender is only a hint: the world draws it only for a presence key the
      // server's people list confirms.
      if (from && from !== self && parsed) this.listeners.emit({ kind: 'state', userId: from, state: parsed });
    });
    zone.on('broadcast', { event: 'member_removed' }, ({ payload }) => {
      if (payload && typeof payload.userId === 'string')
        this.listeners.emit({ kind: 'removed', userId: payload.userId });
    });
    const inbox = this.client.channel(this.ticket.inbox, { config: { private: true } });
    inbox.on('broadcast', { event: 'say' }, ({ payload }) => {
      const message = inboxMessage.safeParse(payload);
      if (message.success) this.listeners.emit({ kind: 'chat', message: message.data });
    });
    this.zone = zone;
    this.inbox = inbox;
    await Promise.all([
      new Promise<void>((resolve, reject) => {
        zone.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            void zone.track({ at: Date.now() });
            this.listeners.emit({ kind: 'status', status: 'live' });
            this.throttle.force();
            this.move(this.latest ?? state, performance.now());
            resolve();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            this.listeners.emit({ kind: 'status', status: 'reconnecting' });
            reject(new Error(status));
          } else if (status === 'CLOSED') this.listeners.emit({ kind: 'status', status: 'closed' });
        });
      }),
      new Promise<void>((resolve, reject) => {
        inbox.subscribe((status) => {
          if (status === 'SUBSCRIBED') resolve();
          else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(new Error(status));
        });
      }),
    ]);
  }

  move(state: PresenceState, now: number) {
    this.latest = state;
    const send = this.throttle.offer(state, now);
    if (send && this.zone)
      void this.zone.send({ type: 'broadcast', event: 'pos', payload: { from: this.self, ...send } });
  }

  radar(payload: Relay) {
    if (this.zone?.state === 'joined')
      void this.zone.send({ type: 'broadcast', event: 'arcade', payload }).catch(() => {});
  }

  relay() {
    // Realtime delivers bubbles itself, to each recipient's inbox.
  }

  subscribe(listener: (event: PresenceEvent) => void) {
    return this.listeners.add(listener);
  }

  async leave() {
    const channels = [this.zone, this.inbox].filter((channel): channel is RealtimeChannel => Boolean(channel));
    this.zone = this.inbox = null;
    await Promise.all(channels.map((channel) => this.client.removeChannel(channel)));
  }
}

export type TransportKind = 'broadcast' | 'realtime';

export function transportKind(configured: string | undefined, hasSupabase: boolean): TransportKind {
  if (configured === 'broadcast' || configured === 'realtime') return configured;
  return hasSupabase ? 'realtime' : 'broadcast';
}

export function createPresence(
  ticket: { topic: string; inbox: string },
  supabase: SupabaseClient | null,
  accessToken: () => Promise<string | null>,
): PresenceChannel {
  const kind = transportKind(process.env.NEXT_PUBLIC_LOUNGE_TRANSPORT, Boolean(supabase));
  return kind === 'realtime' && supabase
    ? new RealtimePresence(supabase, ticket, accessToken)
    : new BroadcastPresence(ticket.topic);
}
