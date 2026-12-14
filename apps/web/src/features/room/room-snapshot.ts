import { replaceEqualDeep } from '@tanstack/react-query';
import { ApiError, type Room } from '@games/api-client';

/** Room revisions also span rematches. Equal revisions may refresh presence. */
export function acceptRoomSnapshot(current: Room | undefined, incoming: Room): Room {
  if (current?.id === incoming.id && current.revision > incoming.revision) return current;
  return replaceEqualDeep(current, incoming);
}

/** A membership refusal must hide cached table data. An offline read can keep the last snapshot. */
export function roomAccessLost(error: unknown) {
  return error instanceof ApiError && [401, 403, 404, 409, 410].includes(error.status);
}
