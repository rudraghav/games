export const keys = {
  me: ['player'] as const,
  account: ['account'] as const,
  /** The player's own level, streak, badges and rewards. */
  progress: ['progress'] as const,
  room: (id: string) => ['room', id] as const,
  /** A room's shared-screen read: public state only, cached apart from the player's own room. */
  screen: (id: string) => ['room-screen', id] as const,
  /** Whether the live lounge is open to this player (`GET /v1/lounge/zones`). */
  loungeZones: ['lounge-zones'] as const,
  /** A room's ban list, for its host. */
  roomBans: (id: string) => ['room-bans', id] as const,
};
