import type { Room } from '@games/api-client';

export type Member = Room['members'][number];

export const memberOf = (room: Room, id: string | null | undefined): Member | undefined =>
  room.members.find((member) => member.id === id);

/**
 * What a `Seat` shows of the person in it, to spread before the table's own props. Not for
 * the lobby's open seats: those pass no name, which is what makes a seat say "Invite a friend".
 */
export const memberSeat = (member: Member | undefined) => ({
  name: member?.name || 'Player',
  avatar: member?.avatar,
  frame: member?.frame,
  photo: member?.photo,
  bot: member?.isBot,
  connected: member?.connected ?? false,
});
