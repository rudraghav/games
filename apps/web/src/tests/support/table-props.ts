import { mapRoom } from '@games/api-client/mappers';
import type { TableProps } from '@/games/types';

/** What a game table gets for one seat of a generated room. Each test picks its own fixture. */
export function tableProps(wire: Parameters<typeof mapRoom>[0], selfId: string): TableProps {
  const room = mapRoom(wire);
  return { room, match: room.game!, selfId, pending: false, onAction: () => undefined };
}
