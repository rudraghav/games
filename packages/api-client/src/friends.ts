import { z } from 'zod';
import type { components } from './generated/schema';
import { photoId } from './photos';
import { cosmeticId } from './progress';

type Wire = components['schemas'];

const friend = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(30),
  avatar: z.number().int().nonnegative(),
  frame: cosmeticId,
  photo: photoId,
});
const friends = z.object({
  friends: z.array(friend).max(200),
  requests: z.array(friend).max(50),
  asked: z.array(z.string().uuid()).max(50),
  alerts: z.object({
    // An uncompressed P-256 point: what the browser's push service asks for.
    key: z
      .string()
      .regex(/^[A-Za-z0-9_-]{87}$/)
      .nullable(),
    devices: z.number().int().nonnegative(),
  }),
});
export type Friends = z.output<typeof friends>;
export type Friend = Friends['friends'][number];
export type AlertDevice = Wire['DeviceInput'];

export const mapFriends = (wire: Wire['FriendList']) => friends.parse(wire);
/** The friends with an invitation to this party waiting. */
export const mapPartyFriends = (wire: Wire['PartyFriendsView']) =>
  z.array(z.string().uuid()).max(20).parse(wire.asked);
