import { z } from 'zod';
import type { components } from './generated/schema';
import createClient from 'openapi-fetch';
import type { paths } from './generated/schema';
import { unwrap } from './index';
import { photoId } from './photos';
import { cosmeticId } from './progress';

type Wire = components['schemas'];

/**
 * Strict parsers for the live lounge (`/v1/lounge`, room listing and room bans). Wire types
 * are generated from the backend; anything that does not match is refused at this boundary,
 * so the lounge never draws a name, topic or id it did not expect.
 */
export const userId = z.string().uuid();
export const zoneId = z.string().regex(/^[a-z]{1,32}$/);
export const topic = z.string().regex(/^lounge:[a-z]{1,32}:\d{1,6}$/);
export const inbox = z.string().regex(/^lounge:[a-z]{1,32}:\d{1,6}:to:[\da-f-]{36}$/);
export const person = z.object({
  id: userId,
  name: z.string().min(1).max(40),
  avatar: z.number().int().min(0),
  frame: cosmeticId,
  photo: photoId,
});

export type LoungePerson = {
  id: string;
  name: string;
  avatar: number;
  frame: string | null;
  photo?: string | null;
};

export function mapPerson(wire: z.infer<typeof person>): LoungePerson {
  return {
    id: wire.id,
    name: wire.name,
    avatar: wire.avatar,
    frame: wire.frame ?? null,
    photo: wire.photo ?? null,
  };
}

const zone = z.object({
  id: zoneId,
  name: z.string().min(1),
  capacity: z.number().int().positive(),
  people: z.number().int().nonnegative(),
  may_enter: z.boolean(),
  banned: z.boolean().optional(),
  banned_until: z.number().nullable().optional(),
  tables: z
    .array(
      z.object({ id: z.string().regex(/^t\d{1,2}$/), cushions: z.number().int().min(1).max(12) }),
    )
    .optional(),
  games: z.array(z.string().min(1)).optional(),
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
      // The caller's own ban, if one holds; `bannedUntil` null means until lifted.
      banned: entry.banned ?? false,
      bannedUntil: entry.banned_until ?? null,
      // The zone's tables (in the order rooms take them) and the games played there.
      tables: entry.tables ?? [],
      games: entry.games ?? [],
    }));
}
export type LoungeZone = ReturnType<typeof mapZones>[number];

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
    .object({
      room_id: z.string().uuid(),
      listed: z.boolean(),
      zone: zoneId.nullish(),
      watchable: z.boolean().optional(),
    })
    .parse(wire);
  return {
    roomId: listing.room_id,
    listed: listing.listed,
    zone: listing.zone ?? null,
    watchable: listing.watchable ?? true,
  };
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

/**
 * The few lounge calls other pages make: whether the lounge is open to this player (the
 * entry links), and a host's listing and room bans. Its own entry
 * (`@games/api-client/lounge-access`), so pages without a lounge link load none of it.
 */
export function createLoungeAccessApi(accessToken?: () => Promise<string | null>) {
  const client = createClient<paths>({ baseUrl: '/api/backend', credentials: 'same-origin' });
  client.use({
    async onRequest({ request }) {
      const token = await accessToken?.();
      if (token) request.headers.set('Authorization', `Bearer ${token}`);
      return request;
    },
  });
  const room = (id: string) => ({ params: { path: { room_id: id } } });
  return {
    /** Whether the live lounge is open to this player (the server's flag and zone bans). */
    async loungeZones() {
      return mapZones(unwrap(await client.GET('/v1/lounge/zones')));
    },
    /** List or unlist a room in the lounge's table directory (host, Google-linked). */
    async setListing(id: string, listed: boolean) {
      return mapListing(
        unwrap(await client.POST('/v1/rooms/{room_id}/listing', { ...room(id), body: { listed } })),
      );
    },
    /** The host's list of people banned from this room. */
    /** The host's "Allow watching": may people in the lounge watch this table? */
    async setWatching(id: string, allowed: boolean) {
      return mapListing(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/watching', { ...room(id), body: { allowed } }),
        ),
      );
    },
    async roomBans(id: string) {
      return mapRoomBans(unwrap(await client.GET('/v1/rooms/{room_id}/bans', room(id))));
    },
    async unbanFromRoom(id: string, userId: string) {
      return mapRoomBans(
        unwrap(
          await client.DELETE('/v1/rooms/{room_id}/bans/{user_id}', {
            params: { path: { room_id: id, user_id: userId } },
          }),
        ),
      );
    },
  };
}
