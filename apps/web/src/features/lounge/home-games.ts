import { games, type Game } from '@games/api-client/catalog';

// Browser-only games belong in discovery, outside the room and session registry.
export const lastLocal = {
  id: 'last-local',
  name: 'Last Local',
  subtitle: 'Fight through waves of zombies in a twin-stick shooter',
  family: 'arcade',
  minPlayers: 1,
  maxPlayers: 1,
  minutes: '5–10',
  icon: 'crosshair',
  color: 'plum',
  botsSupported: false,
  playMode: 'solo',
  scoreLabel: 'Kills',
  scoreOrder: 'none',
  rulesVersion: 'local-1',
  settings: [],
  rules: [],
  href: '/games/last-local',
} satisfies Game & { href: string };

export const homeGames: readonly Game[] = [...games, lastLocal];
