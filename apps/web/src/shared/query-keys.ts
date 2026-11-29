export const keys = {
  me: ['player'] as const,
  account: ['account'] as const,
  /** The player's own level, streak, badges and rewards. */
  progress: ['progress'] as const,
  /** Whether the player holds the fast Tarot pass, and slots used in 7 days. */
  fastReadings: ['fast-readings'] as const,
  room: (id: string) => ['room', id] as const,
  /** A room's shared-screen read: public state only, cached apart from the player's own room. */
  screen: (id: string) => ['room-screen', id] as const,
};
