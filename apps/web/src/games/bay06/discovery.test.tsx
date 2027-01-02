import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { games } from '@games/api-client/catalog';
import { homeGames } from '@/features/lounge/home-games';
import { browseGames } from '@/features/lounge/occasions';
import { browserGame } from '../browser-games';

it('lists the garage once in All and Solo and keeps it out of server matches', () => {
  const garage = browserGame('bay06');
  expect(garage).toMatchObject({ name: 'Bay 06', href: '/games/bay06', playMode: 'solo' });
  expect(existsSync(`apps/web/public${garage?.cover}`)).toBe(true);
  expect(games.some((game) => game.id === 'bay06')).toBe(false);
  for (const occasion of ['all', 'solo'] as const) {
    for (const term of [
      '',
      'Bay 06',
      'Bay06',
      'bay 6',
      'car customisation',
      'customization',
      'garage',
      'wheels',
      'decals',
    ]) {
      const results = browseGames(homeGames, term, occasion);
      expect(
        results.filter((game) => game.id === 'bay06'),
        term,
      ).toEqual([garage]);
    }
  }
  for (const occasion of ['quick-bots', 'friends', 'two-players', 'teams'] as const) {
    expect(browseGames(homeGames, '', occasion)).not.toContain(garage);
  }
  expect(browseGames(homeGames, 'bots', 'all')).not.toContain(garage);
});
