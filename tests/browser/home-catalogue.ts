import catalogue from '../../packages/api-client/src/generated/catalog.json' with { type: 'json' };

// The home library includes Last Local alongside every server game.
export const homeGameCount = catalogue.length + 1;
