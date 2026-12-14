'use client';
import { ApiError } from '@games/api-client';
import type { LoungePeople, LoungeTable, LoungeTicket } from '@games/api-client/lounge';
import { loungeApi } from './lounge-api';
import { supabase } from '@/lib/session';
import { loungeAccess } from '@/shared/lounge-access';
import { localDay } from './model/guestbook';
import { banNotice } from './model/moderation';
import type { PresenceChannel, PresenceEvent, PresenceState } from './model/presence';
import {
  PEOPLE_DEBOUNCE_MS,
  PEOPLE_INTERVAL_MS,
  TABLES_INTERVAL_MS,
  backoff,
  classifyRefusal,
  needsPeopleRefresh,
  renewDelay,
} from './model/session-rules';
import { createPresence } from './transport';

/** The API's words when a zone refuses someone (a ban, most often). */
const ZONE_REFUSED = "You can't enter this zone.";

export type SessionStatus = 'entering' | 'live' | 'reconnecting' | 'ended';

export interface SessionHandlers {
  ticket(ticket: LoungeTicket): void;
  people(people: LoungePeople): void;
  tables(tables: LoungeTable[]): void;
  presence(event: PresenceEvent): void;
  status(status: SessionStatus): void;
  /** The session ended: kicked, banned, the lounge closed, or the zone is gone. */
  ended(message: string): void;
  /** Where to start (and rejoin) a channel from. */
  state(): PresenceState;
}

const accessToken = async () =>
  supabase ? ((await supabase.auth.getSession()).data.session?.access_token ?? null) : null;

/**
 * One stay in a zone: enter for a ticket, join its channels, renew every `renew_after`
 * seconds, refresh who is here and the listed tables, reconnect with backoff after a network
 * drop, and leave cleanly on a kick, a ban or the lounge closing. Positions never touch the
 * server; chat goes through `say` so the server can verify the sender and honour blocks.
 */
export class LoungeSession {
  ticket: LoungeTicket | null = null;
  presence: PresenceChannel | null = null;
  private stopped = false;
  private renewTimer = 0;
  private peopleTimer = 0;
  private tablesTimer = 0;
  private retryTimer = 0;
  private attempt = 0;
  private unsubscribe: (() => void) | null = null;
  private peopleIds: { id: string }[] = [];
  private lastPeopleAt = 0;
  private presenceKeys: string[] = [];
  private removed = false;

  constructor(
    readonly zone: string,
    private readonly handlers: SessionHandlers,
  ) {}

  async start() {
    this.stopped = false;
    window.addEventListener('online', this.onOnline);
    await this.enter();
    if (this.stopped) return;
    this.tablesTimer = window.setInterval(() => void this.refreshTables(), TABLES_INTERVAL_MS);
    this.peopleTimer = window.setInterval(() => void this.refreshPeople(true), PEOPLE_INTERVAL_MS);
  }

  async stop() {
    if (this.stopped) return;
    this.stopped = true;
    this.clearTimers();
    window.removeEventListener('online', this.onOnline);
    await this.closeChannel();
    // Best effort; the ticket expires on its own within five minutes anyway.
    await loungeApi.leaveZone(this.zone).catch(() => undefined);
  }

  /** The page is closing: tell the server without waiting (the pass also lapses by itself). */
  leaveQuietly() {
    void loungeApi.leaveZone(this.zone).catch(() => undefined);
  }

  async say(body: string) {
    const said = await loungeApi.say(this.zone, body);
    if (said.relayTo) this.presence?.relay(said.message, said.relayTo);
    return said.message;
  }

  /** Someone was reported removed: confirm with the server before believing it. */
  async confirmRemoval(userId: string, selfId: string) {
    if (userId === selfId) {
      // The server's word decides: a refused renewal ends the visit with a clear message.
      this.removed = true;
      await this.renew();
      return;
    }
    await this.refreshPeople(true);
  }

  async refreshTables() {
    if (this.stopped) return;
    try {
      this.handlers.tables(await loungeApi.zoneTables(this.zone));
    } catch {
      // The next interval tries again; the map keeps the last known seats.
    }
  }

  async refreshPeople(force = false) {
    if (this.stopped || !this.ticket) return;
    const now = Date.now();
    if (!force && now - this.lastPeopleAt < PEOPLE_DEBOUNCE_MS) {
      window.setTimeout(() => void this.refreshPeople(), PEOPLE_DEBOUNCE_MS);
      return;
    }
    this.lastPeopleAt = now;
    try {
      const people = await loungeApi.zonePeople(this.zone);
      this.peopleIds = people.people;
      this.handlers.people(people);
    } catch (error) {
      this.handleRefusal(error);
    }
  }

  private onOnline = () => {
    if (!this.stopped) void this.enter();
  };

  private clearTimers() {
    window.clearTimeout(this.renewTimer);
    window.clearTimeout(this.retryTimer);
    window.clearInterval(this.peopleTimer);
    window.clearInterval(this.tablesTimer);
  }

  private async closeChannel() {
    this.unsubscribe?.();
    this.unsubscribe = null;
    const channel = this.presence;
    this.presence = null;
    await channel?.leave().catch(() => undefined);
  }

  private async enter() {
    if (this.stopped) return;
    window.clearTimeout(this.retryTimer);
    this.handlers.status(this.ticket ? 'reconnecting' : 'entering');
    let ticket: LoungeTicket;
    try {
      // The guestbook counts this visit once today, on this device's own calendar day.
      ticket = await loungeApi.enterZone(this.zone, localDay());
    } catch (error) {
      if (!this.stopped) this.handleRefusal(error, true);
      return;
    }
    // Left while the request was in flight (the page closed, or React remounted it).
    if (this.stopped) return;
    const changed = ticket.topic !== this.ticket?.topic || !this.presence;
    this.ticket = ticket;
    this.handlers.ticket(ticket);
    if (changed) {
      await this.closeChannel();
      if (this.stopped) return;
      const presence = createPresence(ticket, supabase, accessToken);
      this.unsubscribe = presence.subscribe((event) => this.onPresence(event));
      this.presence = presence;
      try {
        await presence.join(ticket.profile.id, this.handlers.state());
      } catch {
        this.scheduleRetry();
        return;
      }
    }
    if (this.stopped) return;
    this.attempt = 0;
    this.handlers.status('live');
    this.scheduleRenew();
    void this.refreshPeople(true);
    void this.refreshTables();
  }

  private onPresence(event: PresenceEvent) {
    if (event.kind === 'keys') {
      this.presenceKeys = event.userIds;
      if (this.ticket && needsPeopleRefresh(event.userIds, this.peopleIds as never, this.ticket.profile.id))
        void this.refreshPeople();
    }
    if (event.kind === 'status' && event.status === 'reconnecting') this.scheduleRetry();
    this.handlers.presence(event);
  }

  private scheduleRenew() {
    window.clearTimeout(this.renewTimer);
    if (this.stopped || !this.ticket) return;
    const delay = renewDelay(this.ticket.renewAfter, this.ticket.expiresAt, Date.now() / 1000);
    this.renewTimer = window.setTimeout(() => void this.renew(), delay);
  }

  private async renew() {
    if (this.stopped) return;
    try {
      const ticket = await loungeApi.renewZone(this.zone);
      this.ticket = ticket;
      this.handlers.ticket(ticket);
      this.scheduleRenew();
    } catch (error) {
      this.handleRefusal(error);
    }
  }

  private handleRefusal(error: unknown, entering = false) {
    if (this.stopped) return;
    const status = error instanceof ApiError ? error.status : null;
    const kind = classifyRefusal(status);
    if (kind === 'leave') {
      this.stopped = true;
      window.removeEventListener('online', this.onOnline);
      this.clearTimers();
      void this.closeChannel();
      this.handlers.status('ended');
      if (error instanceof ApiError && status === 403 && error.message === ZONE_REFUSED) {
        // Most often a ban: ask the server, so the person reads the ban and when it ends.
        void this.refusalMessage('You can’t be in this part of the lounge right now.').then((message) =>
          this.handlers.ended(message),
        );
        return;
      }
      this.handlers.ended(
        error instanceof ApiError && status === 403 ? error.message : 'The lounge isn’t available right now.',
      );
      return;
    }
    if (kind === 'reenter' && this.removed) {
      this.stopped = true;
      window.removeEventListener('online', this.onOnline);
      this.clearTimers();
      void this.closeChannel();
      this.handlers.status('ended');
      // Removed, perhaps banned too: the zone list says which (only to this person).
      void this.refusalMessage(this.zone === 'salon' ? 'A moderator removed you from the salon. You can come back later.' : 'A moderator removed you from this space. You can come back later.').then(
        (message) => this.handlers.ended(message),
      );
      return;
    }
    if (kind === 'reenter' && !entering) {
      // Removed by a moderator or the pass lapsed: entering again decides (a ban refuses).
      void this.closeChannel().then(() => this.enter());
      return;
    }
    if (kind === 'reenter' && entering) {
      this.stopped = true;
      window.removeEventListener('online', this.onOnline);
      this.clearTimers();
      this.handlers.status('ended');
      this.handlers.ended(error instanceof ApiError ? error.message : 'The lounge isn’t available right now.');
      return;
    }
    this.scheduleRetry();
  }

  /** The ban and when it ends, if one holds for this zone; otherwise `fallback`. */
  private async refusalMessage(fallback: string) {
    try {
      const zone = (await (await loungeAccess()).loungeZones()).find((entry) => entry.id === this.zone);
      if (zone?.banned) return banNotice(zone.bannedUntil, undefined, undefined, this.zone);
    } catch {
      // Unreachable for now: say what is known.
    }
    return fallback;
  }

  private scheduleRetry() {
    if (this.stopped) return;
    this.handlers.status('reconnecting');
    window.clearTimeout(this.retryTimer);
    this.retryTimer = window.setTimeout(() => void this.enter(), backoff(this.attempt));
    this.attempt += 1;
  }

  get keys() {
    return this.presenceKeys;
  }
}
