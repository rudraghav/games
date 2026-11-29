import type { Action, Match, Room } from '@games/api-client';
export interface TableProps {
  match: Match;
  room: Room;
  selfId: string;
  onAction: (action: Action) => void;
  pending: boolean;
  imageLoader?: (path: string) => string;
  /**
   * The room's last refused move, while the room still shows it. Tables that
   * collect typed text use it to show the server's reason at the field.
   */
  moveError?: Error | null;
}
export function playerName(room: Room, id: string) {
  const member = room.members.find((item) => item.id === id);
  return member
    ? `${member.name}${member.isBot && !/^bot\b/i.test(member.name) ? ' (Bot)' : ''}`
    : 'Player';
}
