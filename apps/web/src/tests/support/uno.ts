import { mapRoom } from '@games/api-client/mappers';
import type { Action, Card } from '@games/api-client';
import { fixtures } from '@/stories/generated/rooms';
import type { UnoEvent } from '@/games/shared/uno-view';
import { actionOption } from './actions';

/** An opening Uno table: the smallest room, or one with opponents to spare. */
export function table(game: 'uno' | 'uno-no-mercy', seats: 'min' | 'max' = 'max') {
  const fixture = fixtures.find(
    (item) =>
      item.room.game_id === game &&
      (seats === 'max' ? item.room.capacity > 2 : item.room.capacity === 2),
  )!;
  const room = mapRoom(fixture.room);
  const match = room.game!;
  const name = (id: string) => room.members.find((member) => member.id === id)!.name;
  const others = match.players.filter((player) => player.id !== fixture.selfId);
  return { room, match, selfId: fixture.selfId, name, others };
}
export const option = (value: Partial<Action>, label: string) =>
  actionOption(label, { type: 'play', ...value });
export const event = (value: Partial<UnoEvent>): UnoEvent => ({
  type: 'play',
  actor: null,
  kind: null,
  color: null,
  from_color: null,
  target: null,
  outcome: null,
  discarded: 0,
  skipped: [],
  drew: {},
  eliminated: [],
  missed: [],
  ...value,
});
export const card = (id: string, color: string, value: string, label?: string): Card => ({
  id,
  label: label ?? `${color[0].toUpperCase()}${color.slice(1)} ${value}`,
  value,
  color,
  subtitle: 'UNO',
  suit: '',
  colors: [],
  effect: '',
  setName: null,
  setSize: null,
  rentLadder: [],
});
