import catalogue from '../../packages/api-client/src/generated/catalog.json' with { type: 'json' };
import { browserGames } from '../../apps/web/src/games/browser-games';

// The home library lists every server game and every browser-only one.
export const homeGameCount = catalogue.length + browserGames.length;
