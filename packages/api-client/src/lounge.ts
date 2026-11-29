import { z } from 'zod';
import type { components } from './generated/schema';
import { cosmeticId } from './progress';

type Wire = components['schemas'];

/**
 * Strict parsers for the live lounge (`/v1/lounge`, room listing and room bans). Wire types
 * are generated from the backend; anything that does not match is refused at this boundary,
 * so the lounge never draws a name, topic or id it did not expect.
 */
const userId = z.string().uuid();
const zoneId = z.string().regex(/^[a-z]{1,32}$/);
const topic = z.string().regex(/^lounge:[a-z]{1,32}:\d{1,6}$/);
const inbox = z.string().regex(/^lounge:[a-z]{1,32}:\d{1,6}:to:[\da-f-]{36}$/);
const person = z.object({
  id: userId,
  name: z.string().min(1).max(40),
  avatar: z.number().int().min(0),
  frame: cosmeticId,
});

export type LoungePerson = { id: string; name: string; avatar: number; frame: string | null };

function mapPerson(wire: z.infer<typeof person>): LoungePerson {
  return { id: wire.id, name: wire.name, avatar: wire.avatar, frame: wire.frame ?? null };
}

const zone = z.object({
  id: zoneId,
  name: z.string().min(1),
  capacity: z.number().int().positive(),
  people: z.number().int().nonnegative(),
  may_enter: z.boolean(),
});

export function mapZones(wire: Wire['ZoneList']) {
  return z
    .object({ zones: z.array(zone) })
    .parse(wire)
    .zones.map((entry) => ({
      id: entry.id,
      name: entry.name,
      capacity: entry.capacity,
      people: entry.people,
      mayEnter: entry.may_enter,
    }));
}
export type LoungeZone = ReturnType<typeof mapZones>[number];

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
    .blocks.map((block) => ({ userId: block.user_id, name: block.name }));
}

export function mapRoomBans(wire: Wire['RoomBanList']) {
  return z
    .object({
      bans: z.array(
        z.object({
          user_id: userId,
          name: z.string(),
          avatar: z.number().int().min(0),
          created_at: z.number(),
        }),
      ),
    })
    .parse(wire)
    .bans.map((ban) => ({
      userId: ban.user_id,
      name: ban.name,
      avatar: ban.avatar,
      createdAt: ban.created_at,
    }));
}
export type RoomBan = ReturnType<typeof mapRoomBans>[number];

export function mapListing(wire: Wire['ListingView']) {
  const listing = z
    .object({ room_id: z.string().uuid(), listed: z.boolean(), zone: zoneId.nullish() })
    .parse(wire);
  return { roomId: listing.room_id, listed: listing.listed, zone: listing.zone ?? null };
}

export const reportReasons = ['harassment', 'hate', 'sexual', 'spam', 'cheating', 'other'] as const;
export type ReportReason = (typeof reportReasons)[number];
export interface ReportInput {
  userId: string;
  zone?: string;
  roomId?: string;
  reason: ReportReason;
  note: string;
  messages?: { userId: string; body: string; sentAt: number }[];
}
