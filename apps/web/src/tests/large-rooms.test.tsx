import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { mapRoom } from '@games/api-client/mappers';
import { gameById, games } from '@games/api-client/catalog';
import { fixtures } from '@/stories/generated/rooms';
import { MAX_BOTS, ROOM_SEATS, defaultBotNames, emptyBotRows } from '@/shared/bot-seats';
import { createRoomInput, setupBotCount } from '@/shared/room-setup';
import { PlayerStrip } from '@/games/shared/PlayerStrip';
import { tableRegistry } from '@/games/registry';

describe('rooms up to 20 seats', () => {
  it('seats up to 19 bots, each with its own default name', () => {
    expect(ROOM_SEATS).toBe(20);
    expect(MAX_BOTS).toBe(19);
    expect(emptyBotRows()).toHaveLength(19);
    const names = defaultBotNames(19);
    expect(new Set(names).size).toBe(19);
    expect(names.every((name) => /^Bot [A-Z][a-z]+$/.test(name))).toBe(true);
    // A host called like a bot still leaves enough names for every other seat.
    expect(new Set(defaultBotNames(18, 'Bot Ada')).size).toBe(18);
  });

  it('fills every other seat with bots up to each game’s own limit', () => {
    const quiz = gameById('quiz-night');
    expect(setupBotCount({ game: quiz, playWith: 'bots', capacity: 20, friendBots: 0 })).toBe(19);
    const input = createRoomInput({
      game: quiz,
      playWith: 'bots',
      capacity: 20,
      friendBots: 0,
      name: 'Host',
      avatar: 0,
      roomName: '',
      settings: {},
      botRows: emptyBotRows(),
    });
    expect(input.bots).toBe(19);
    expect(input.botSeats).toHaveLength(19);
  });

  it('keeps every game within the room ceiling, with the raised games at their new size', () => {
    for (const game of games) expect(game.maxPlayers).toBeLessThanOrEqual(ROOM_SEATS);
    const sizes = Object.fromEntries(games.map((game) => [game.id, game.maxPlayers]));
    expect(sizes).toMatchObject({
      'quiz-night': 20,
      housie: 20,
      'most-likely': 16,
      'hot-seat': 16,
      'spill-or-chill': 16,
      'truth-or-dare': 16,
    });
  });

  it('renders every raised game at its largest table with a named seat for each player', () => {
    for (const id of [
      'quiz-night',
      'housie',
      'most-likely',
      'hot-seat',
      'spill-or-chill',
      'truth-or-dare',
    ]) {
      const fixture = fixtures.find(
        (item) => item.room.game_id === id && item.label.endsWith('maximum seats'),
      )!;
      const room = mapRoom(fixture.room);
      const Table = tableRegistry[id];
      const props = {
        room,
        match: room.game!,
        selfId: fixture.selfId,
        pending: false,
        onAction: () => undefined,
      };
      const html = renderToStaticMarkup(<Table {...props} />);
      expect(html.match(/class="player-strip-seat"/g), id).toHaveLength(room.capacity);
      expect(renderToStaticMarkup(<PlayerStrip {...props} />)).toContain(
        `data-count="${room.capacity}"`,
      );
    }
  });
});
