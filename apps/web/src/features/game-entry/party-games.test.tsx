import { describe, expect, it } from 'vitest';
import { games, gameById } from '@games/api-client/catalog';
import { ADULTS_ONLY } from '@/shared/adults-only';
import { alternatives, editionNote, partyFits } from './party-games';

describe('Party game finder', () => {
  const uno = gameById('uno');
  const ids = (players: number, minutes = 0) =>
    alternatives(games, uno, players, minutes).map(({ id }) => id);

  it('fits the whole group with no spare people required and no private sessions', () => {
    for (const game of games) {
      for (let players = 1; players <= 21; players++) {
        expect(partyFits(game, players, 0), `${game.name} for ${players}`).toBe(
          players >= 2 &&
            game.playMode !== 'solo' &&
            players >= game.minPlayers &&
            players <= game.maxPlayers,
        );
      }
    }
    expect(ids(2)).toContain('blackjack');
    expect(ids(4)).toContain('twenty-nine');
    expect(ids(5)).not.toContain('twenty-nine');
    expect(ids(5)).toContain('word-agents');
    expect(ids(20)).toEqual(['quiz-night', 'housie']);
    expect(ids(2.5)).toEqual([]);
  });

  it('checks the upper end of the listed duration including the exact limit', () => {
    expect(ids(20, 15)).toEqual([]);
    expect(ids(20, 20)).toEqual(['quiz-night']);
    expect(partyFits(uno, 3, 15)).toBe(false);
    expect(partyFits(uno, 3, 20)).toBe(true);
    expect(partyFits({ ...uno, minutes: '15' }, 3, 15)).toBe(true);
    expect(partyFits({ ...uno, minutes: 'Unknown' }, 3, 30)).toBe(false);
  });

  it('avoids the current page and favours the same family before shorter games', () => {
    expect(ids(4)[0]).toBe('uno-no-mercy');
    expect(ids(4)).not.toContain('uno');
    expect(ids(4, 20)).not.toContain('uno-no-mercy');
    expect(new Set(ids(4)).size).toBe(ids(4).length);
  });

  it('labels optional adult rules and excludes titles with adult defaults', () => {
    const truth = gameById('truth-or-dare');
    expect(partyFits(truth, 16, 0)).toBe(true);
    expect(editionNote(truth)).toBe('Optional 18+ edition');
    expect(editionNote(uno)).toBe('');
    expect(
      partyFits(
        {
          ...truth,
          settings: truth.settings.map((option) =>
            option.key === ADULTS_ONLY ? { ...option, default: true } : option,
          ),
        },
        16,
        0,
      ),
    ).toBe(false);
  });
});
