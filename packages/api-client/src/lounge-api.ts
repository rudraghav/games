import { z } from 'zod';
import createClient from 'openapi-fetch';
import type { components, paths } from './generated/schema';
import { unwrap } from './index';
import { mapRoom, mapScreen } from './mappers';
import { inbox, mapPerson, person, reportReasons, topic, userId, zoneId, type ReportInput } from './lounge';
import { cosmeticId } from './progress';

type Wire = components['schemas'];

/** The six cheers someone watching can send a table: the room's own reactions. */
export type Cheer = Wire['CheerInput']['emoji'];
export const CHEERS: readonly Cheer[] = ['👏', '🔥', '🎉', '😮', '😂', '❤️'];

/**
 * The live lounge's own API client: tickets, who is here, listed tables, chat, blocks,
 * reports and zone moderation. A separate entry (`@games/api-client/lounge`) so only
 * `/lounge` loads these parsers; the shared client keeps the few calls other pages make
 * (whether the lounge is open, listing a room, room bans).
 */
export function mapTicket(wire: Wire['TicketView']) {
  const ticket = z
    .object({
      zone: zoneId,
      instance: z.number().int().positive(),
      topic,
      inbox,
      expires_at: z.number().finite(),
      renew_after: z.number().int().positive(),
      profile: person,
    })
    .parse(wire);
  return {
    zone: ticket.zone,
    instance: ticket.instance,
    topic: ticket.topic,
    inbox: ticket.inbox,
    expiresAt: ticket.expires_at,
    renewAfter: ticket.renew_after,
    profile: mapPerson(ticket.profile),
  };
}
export type LoungeTicket = ReturnType<typeof mapTicket>;

export function mapPeople(wire: Wire['PeopleList']) {
  const list = z
    .object({
      zone: zoneId,
      instance: z.number().int().positive(),
      moderator: z.boolean(),
      people: z.array(person).max(60),
    })
    .parse(wire);
  return {
    zone: list.zone,
    instance: list.instance,
    moderator: list.moderator,
    people: list.people.map(mapPerson),
  };
}
export type LoungePeople = ReturnType<typeof mapPeople>;

export function mapTables(wire: Wire['TableList']) {
  return z
    .object({
      zone: zoneId,
      tables: z.array(
        z.object({
          code: z.string().regex(/^\d{6}$/),
          name: z.string().min(1),
          game_id: z.string().min(1),
          seats_taken: z.number().int().nonnegative(),
          seats_total: z.number().int().positive(),
          status: z.enum(['open', 'playing']),
          host_name: z.string(),
          listed_at: z.number().finite(),
          spot: z.string().regex(/^t\d{1,2}$/).nullish(),
          watchable: z.boolean().optional(),
          result: z.object({ winners: z.array(z.string().min(1)).max(4) }).nullish(),
        }),
      ),
    })
    .parse(wire)
    .tables.map((table) => ({
      code: table.code,
      name: table.name,
      gameId: table.game_id,
      seatsTaken: Math.min(table.seats_taken, table.seats_total),
      seatsTotal: table.seats_total,
      status: table.status,
      hostName: table.host_name,
      listedAt: table.listed_at,
      spot: table.spot ?? null,
      watchable: table.watchable ?? true,
      // The match this table just finished (winners' names), until the next round starts.
      result: table.result ? { winners: table.result.winners } : null,
    }));
}
export type LoungeTable = ReturnType<typeof mapTables>[number];

const message = z.object({
  id: z.string().uuid(),
  zone: zoneId,
  instance: z.number().int().positive(),
  user_id: userId,
  body: z.string().min(1).max(140),
  sent_at: z.number().finite(),
});

export function mapSay(wire: Wire['SayView']) {
  const said = z
    .object({ message, relay_to: z.array(userId).max(60).nullish() })
    .parse(wire);
  return {
    message: {
      id: said.message.id,
      userId: said.message.user_id,
      body: said.message.body,
      sentAt: said.message.sent_at,
    },
    relayTo: said.relay_to ?? null,
  };
}
export type LoungeMessage = ReturnType<typeof mapSay>['message'];

/** A bubble as it arrives on someone's inbox (`say` broadcast). */
export const inboxMessage = z.object({
  id: z.string().uuid(),
  userId,
  body: z.string().min(1).max(140),
  sentAt: z.number().finite(),
});

export function mapBlocks(wire: Wire['BlockList']) {
  return z
    .object({
      blocks: z.array(
        z.object({
          user_id: userId,
          name: z.string(),
          avatar: z.number().int(),
          created_at: z.number(),
        }),
      ),
    })
    .parse(wire)
    .blocks.map((block) => ({ userId: block.user_id, name: block.name, avatar: block.avatar }));
}

/** Moderators only: the bans in force for a zone, newest first. */
export function mapZoneBans(wire: Wire['ZoneBanList']) {
  return z
    .object({
      zone: zoneId,
      bans: z.array(
        z.object({
          user_id: userId,
          name: z.string(),
          avatar: z.number().int().min(0),
          reason: z.string().nullable(),
          created_at: z.number(),
          expires_at: z.number().nullable(),
        }),
      ),
    })
    .parse(wire)
    .bans.map((ban) => ({
      userId: ban.user_id,
      name: ban.name,
      avatar: ban.avatar,
      reason: ban.reason,
      createdAt: ban.created_at,
      expiresAt: ban.expires_at,
    }));
}
export type ZoneBan = ReturnType<typeof mapZoneBans>[number];

/** Moderators only: the newest reports, with the names as they are now. */
export function mapReports(wire: Wire['ReportList']) {
  return z
    .object({
      reports: z.array(
        z.object({
          id: z.string(),
          reporter_id: userId,
          target_id: userId,
          reporter_name: z.string().nullable().optional(),
          target_name: z.string().nullable().optional(),
          zone: zoneId.nullable(),
          room_id: z.string().nullable(),
          reason: z.enum(reportReasons),
          note: z.string(),
          context: z.array(z.object({ user_id: z.string(), body: z.string(), sent_at: z.number() })),
          created_at: z.number(),
        }),
      ),
    })
    .parse(wire)
    .reports.map((report) => ({
      id: report.id,
      reporterId: report.reporter_id,
      targetId: report.target_id,
      reporterName: report.reporter_name ?? null,
      targetName: report.target_name ?? null,
      place: report.zone ? ('zone' as const) : ('room' as const),
      reason: report.reason,
      note: report.note,
      context: report.context.map((message) => ({ userId: message.user_id, body: message.body, sentAt: message.sent_at })),
      createdAt: report.created_at,
    }));
}
export type LoungeReport = ReturnType<typeof mapReports>[number];


/** A calendar day as the API writes it, `YYYY-MM-DD`. */
const calendarDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const guestbookLine = z.object({
  id: z.string().uuid(),
  user_id: userId,
  name: z.string().min(1).max(40),
  avatar: z.number().int().min(0),
  frame: cosmeticId,
  body: z.string().min(1).max(80),
  day: calendarDay,
  mine: z.boolean(),
});

/** One signed line in the guestbook, with its signer as the lounge shows people. */
export function mapGuestbookLine(wire: Wire['GuestbookEntryView']) {
  const line = guestbookLine.parse(wire);
  return {
    id: line.id,
    person: mapPerson({ id: line.user_id, name: line.name, avatar: line.avatar, frame: line.frame }),
    body: line.body,
    day: line.day,
    mine: line.mine,
  };
}
export type GuestbookLine = ReturnType<typeof mapGuestbookLine>;

/**
 * The salon's guestbook (house-party B8): how many people came on each of the last seven days,
 * today first (counts only), the newest lines, the reader's own line for today and whether the
 * reader may remove anyone's line.
 */
export function mapGuestbook(wire: Wire['GuestbookView']) {
  const book = z
    .object({
      zone: zoneId,
      days: z.array(z.object({ day: calendarDay, visitors: z.number().int().nonnegative() })).length(7),
      entries: z.array(guestbookLine).max(20),
      own: guestbookLine.nullish(),
      moderator: z.boolean(),
    })
    .parse(wire);
  return {
    days: book.days.map((each) => ({ day: each.day, visitors: each.visitors })),
    entries: book.entries.map(mapGuestbookLine),
    own: book.own ? mapGuestbookLine(book.own) : null,
    moderator: book.moderator,
  };
}
export type Guestbook = ReturnType<typeof mapGuestbook>;

export {
  reportReasons,
  type LoungePerson,
  type LoungeZone,
  type ReportReason,
  type ReportInput,
} from './lounge';

export function createLoungeApi(accessToken?: () => Promise<string | null>) {
  const client = createClient<paths>({ baseUrl: '/api/backend', credentials: 'same-origin' });
  client.use({
    async onRequest({ request }) {
      const token = await accessToken?.();
      if (token) request.headers.set('Authorization', `Bearer ${token}`);
      return request;
    },
  });
  const zone = (name: string) => ({ params: { path: { zone: name } } });
  return {
    /** `day` is the visitor's own date (`YYYY-MM-DD`): the guestbook counts the visit on it. */
    async enterZone(name: string, day?: string) {
      return mapTicket(
        unwrap(await client.POST('/v1/lounge/zones/{zone}/enter', { ...zone(name), body: day ? { day } : undefined })),
      );
    },
    async renewZone(name: string) {
      return mapTicket(unwrap(await client.POST('/v1/lounge/zones/{zone}/renew', zone(name))));
    },
    async leaveZone(name: string) {
      await client.POST('/v1/lounge/zones/{zone}/leave', zone(name));
    },
    async zonePeople(name: string) {
      return mapPeople(unwrap(await client.GET('/v1/lounge/zones/{zone}/people', zone(name))));
    },
    async zoneTables(name: string) {
      return mapTables(unwrap(await client.GET('/v1/lounge/zones/{zone}/tables', zone(name))));
    },
    /** Start a game at a free table: the room is created and listed there (Google-linked). */
    async startTable(
      name: string,
      table: string,
      input: { gameId: string; capacity: number; name: string; avatar: number; roomName?: string },
    ) {
      const started = unwrap(
        await client.POST('/v1/lounge/zones/{zone}/tables/{table}/start', {
          params: { path: { zone: name, table } },
          body: {
            game_id: input.gameId,
            capacity: input.capacity,
            name: input.name,
            avatar: input.avatar,
            room_name: input.roomName ?? 'Game night',
            bots: 0,
          },
        }),
      );
      return { zone: started.zone, spot: started.spot, room: mapRoom(started.room) };
    },
    /** The public view of the room at a table (no hands, no controls), while watching is allowed. */
    /** Cheer from the rail: the players at the table see the emoji rise for a moment. */
    async cheer(name: string, table: string, emoji: Cheer) {
      const { error, response } = await client.POST(
        '/v1/lounge/zones/{zone}/tables/{table}/cheers',
        { params: { path: { zone: name, table } }, body: { emoji } },
      );
      // 204 has no body: `data: null` lets success through and still raises the API's message.
      unwrap({ data: null, error, response });
    },
    async tableScreen(name: string, table: string) {
      return mapScreen(
        unwrap(
          await client.GET('/v1/lounge/zones/{zone}/tables/{table}/screen', {
            params: { path: { zone: name, table } },
          }),
        ),
      );
    },
    async say(name: string, body: string) {
      return mapSay(
        unwrap(await client.POST('/v1/lounge/zones/{zone}/say', { ...zone(name), body: { body } })),
      );
    },
    /** The guestbook as of `today`, the reader's own date (`YYYY-MM-DD`). */
    async guestbook(name: string, today: string) {
      return mapGuestbook(
        unwrap(
          await client.GET('/v1/lounge/zones/{zone}/guestbook', {
            params: { path: { zone: name }, query: { today } },
          }),
        ),
      );
    },
    /** Sign for your own `day`; signing again that day replaces your line. */
    async sign(name: string, body: string, day: string) {
      return mapGuestbookLine(
        unwrap(await client.PUT('/v1/lounge/zones/{zone}/guestbook', { ...zone(name), body: { body, day } })),
      );
    },
    /** Remove your own line, or any line as a lounge moderator. */
    async unsign(name: string, id: string) {
      const { error, response } = await client.DELETE('/v1/lounge/zones/{zone}/guestbook/{entry_id}', {
        params: { path: { zone: name, entry_id: id } },
      });
      // 204 has no body: `data: null` lets success through and still raises the API's message.
      unwrap({ data: null, error, response });
    },
    async blocks() {
      return mapBlocks(unwrap(await client.GET('/v1/lounge/blocks')));
    },
    async block(user: string) {
      return mapBlocks(unwrap(await client.POST('/v1/lounge/blocks', { body: { user_id: user } })));
    },
    async unblock(user: string) {
      return mapBlocks(
        unwrap(
          await client.DELETE('/v1/lounge/blocks/{user_id}', { params: { path: { user_id: user } } }),
        ),
      );
    },
    async report(input: ReportInput) {
      return unwrap(
        await client.POST('/v1/lounge/reports', {
          body: {
            user_id: input.userId,
            ...(input.zone ? { zone: input.zone } : {}),
            ...(input.roomId ? { room_id: input.roomId } : {}),
            reason: input.reason,
            note: input.note,
            messages: (input.messages ?? []).slice(-20).map((message) => ({
              user_id: message.userId,
              body: message.body.slice(0, 300),
              sent_at: message.sentAt,
            })),
          },
        }),
      );
    },
    /** Moderators only: remove someone from the zone (they may come back). */
    async kickFromZone(name: string, user: string) {
      return unwrap(
        await client.POST('/v1/lounge/zones/{zone}/kick', { ...zone(name), body: { user_id: user } }),
      );
    },
    /** Moderators only: the bans in force for the zone. */
    async zoneBans(name: string) {
      return mapZoneBans(unwrap(await client.GET('/v1/lounge/zones/{zone}/bans', zone(name))));
    },
    /** Moderators only: lift someone's ban from the zone. */
    async liftZoneBan(name: string, user: string) {
      const { error, response } = await client.DELETE('/v1/lounge/zones/{zone}/bans/{user_id}', {
        params: { path: { zone: name, user_id: user } },
      });
      // 204 has no body: `data: null` lets success through and still raises the API's message.
      unwrap({ data: null, error, response });
    },
    /** Moderators only: the newest reports. */
    async reports() {
      return mapReports(unwrap(await client.GET('/v1/lounge/reports')));
    },
    /** Moderators only: ban someone from the zone, for `minutes` or until lifted. */
    async banFromZone(name: string, user: string, minutes: number | null, reason?: string) {
      return unwrap(
        await client.POST('/v1/lounge/zones/{zone}/bans', {
          ...zone(name),
          body: { user_id: user, ...(minutes ? { minutes } : {}), ...(reason ? { reason } : {}) },
        }),
      );
    },
  };
}
export type LoungeApi = ReturnType<typeof createLoungeApi>;
