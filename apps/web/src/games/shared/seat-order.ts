/**
 * The viewer first, then everyone in turn order, wrapping round the table. A spectator
 * sees the plain seat order.
 */
export function viewerFirst<T extends { id: string }>(players: readonly T[], selfId: string): T[] {
  const viewer = Math.max(
    0,
    players.findIndex((player) => player.id === selfId),
  );
  return [...players.slice(viewer), ...players.slice(0, viewer)];
}
