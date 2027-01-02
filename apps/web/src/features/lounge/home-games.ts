import { games, type Game } from '@games/api-client/catalog';
import { browserGames } from '@/games/browser-games';

/** Everything the home page lists: the server's games and the browser-only ones. */
export const homeGames: readonly Game[] = [...games, ...browserGames];
