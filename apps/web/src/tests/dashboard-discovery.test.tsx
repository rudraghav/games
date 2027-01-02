import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameTile } from '@games/ui';
import { gameById, games } from '@games/api-client/catalog';
import { roomInvite } from '@/shared/room-invite';
import { GameArt } from '@/shared/GameArt';
import { findGames } from '@/features/lounge/catalogue-search';
import { homeGames } from '@/features/lounge/home-games';
import { browserGame, browserGames } from '@/games/browser-games';
import { browseGames } from '@/features/lounge/occasions';
import { RoomShortcut } from '@/features/lounge/RoomShortcut';
import { GameLibrary } from '@/features/lounge/GameLibrary';

describe('Dashboard discovery and private room entry', () => {
  it('features Pop Tarot first, then the whole catalogue once in discovery order', () => {
    const html = renderToStaticMarkup(<GameLibrary includeSoloArcade />);
    const choices = [...html.matchAll(/aria-label="Open ([^"]+)"/g)].map((match) =>
      match[1].replaceAll('&amp;', '&'),
    );
    expect(choices).toHaveLength(homeGames.length);
    expect(new Set(choices).size).toBe(homeGames.length);
    // One featured card leads; it is Pop Tarot's only appearance.
    expect(choices[0]).toBe('Pop Tarot');
    expect(html.match(/data-variant="featured"/g)).toHaveLength(1);
    expect(html.match(/aria-label="Open Pop Tarot"/g)).toHaveLength(1);
    expect(html).toContain('href="/games/tarot"');
    expect(html).toContain('game-featured-label');
    expect(html).toContain('Start reading');
    expect(html).toContain('Choose three cards for a personal reading');
    expect(html).toContain('The Magician');
    expect(html).toContain('The High Priestess');
    expect(html).toContain('The Fool');
    // The first four discovery slots follow it, and the rest keep their order.
    expect(choices.slice(1, 5)).toEqual(['The Gang', 'Shithead', 'Sea Salt & Paper', 'boop.']);
    expect(choices.slice(5, 8)).toEqual(['Last Local', 'Cinder Cross', 'Tanker Yard']);
    expect(choices.slice(1)).toEqual(
      findGames(homeGames, '', 0, 'all')
        .map((game) => game.name)
        .filter((name) => name !== 'Pop Tarot'),
    );
    for (const game of homeGames) expect(html).toContain(`href="/games/${game.id}"`);
  });
  it.each([
    ['last-local', ['Last Local', 'lastlocal', 'twin stick', 'horde', 'last locl']],
    ['cinder-cross', ['Cinder Cross', 'cindercross', 'first person', 'fps', 'cinder cros']],
    ['tanker-yard', ['Tanker Yard', 'tankeryard', 'first person', 'dhaba', 'tanker yrd']],
  ])('keeps %s discoverable for solo play and out of server game flows', (id, queries) => {
    const game = browserGame(id);
    expect(game).toBeDefined();
    expect(games.some((other) => other.id === id)).toBe(false);
    for (const query of [...queries, 'zombie', 'shooter']) {
      expect(browseGames(homeGames, query, 'all')).toContain(game);
    }
    expect(browseGames(homeGames, 'solo', 'solo')).toContain(game);
    expect(browseGames(homeGames, 'bots', 'all')).not.toContain(game);
    for (const occasion of ['quick-bots', 'friends', 'two-players', 'teams'] as const) {
      expect(browseGames(homeGames, '', occasion)).not.toContain(game);
    }
    const html = renderToStaticMarkup(<GameLibrary includeSoloArcade preset="solo" />);
    expect(html).toContain(`aria-label="Open ${game?.name}" href="/games/${id}"`);
    expect(html).toContain(`/game-art/${id}.webp`);
    expect(existsSync(`apps/web/public/game-art/${id}.webp`)).toBe(true);
  });
  it('keeps the lounge Quick join grid on the original server catalogue', () => {
    const html = renderToStaticMarkup(<GameLibrary />);
    expect(html.match(/aria-label="Open /g)).toHaveLength(games.length);
    for (const game of browserGames) expect(html).not.toContain(game.id);
    for (const game of games) expect(html).toContain(`href="/games/${game.id}"`);
  });
  it('accepts raw codes and shared invite links without following the URL', () => {
    const token = 'A_private_invite_token_1234567890';
    expect(roomInvite('  ABCD1234  ')).toBe('ABCD1234');
    expect(roomInvite(token)).toBe(token);
    expect(roomInvite(`https://games-seven-black.vercel.app/join/${token}?from=friend#room`)).toBe(
      token,
    );
    expect(roomInvite(`/join/${token}/`)).toBe(token);
    for (const input of ['javascript:alert(1)', 'https://example.com/not-a-room', '/join/bad%ZZ'])
      expect(() => roomInvite(input)).toThrow('Enter a room code or invite link.');
  });
  it('labels solo matches truthfully without replacing the original player limits', () => {
    const solo = renderToStaticMarkup(
      <GameTile
        name="Uno"
        minPlayers={2}
        maxPlayers={10}
        minutes="15–30"
        tone="sage"
        artwork={null}
        soloMode
        onChoose={() => undefined}
      />,
    );
    const friends = renderToStaticMarkup(
      <GameTile
        name="Uno"
        minPlayers={2}
        maxPlayers={10}
        minutes="15–30"
        tone="sage"
        artwork={null}
        onChoose={() => undefined}
      />,
    );
    expect(solo).toContain('You + bots');
    expect(friends).toContain('2–10 players');
  });
  it('uses real action art and original pieces in the catalogue covers', () => {
    const classic = renderToStaticMarkup(<GameArt game={gameById('uno')} />);
    expect(classic).toContain('Reverse');
    expect(classic).not.toContain('↻');
    const rent = renderToStaticMarkup(<GameArt game={gameById('deal')} />);
    expect(rent).toContain('data-effect="rent"');
    expect(rent).toContain('data-property-color="green"');
    expect(rent).toContain('data-property-color="blue"');
    expect(rent).not.toContain('legacy-action');
    const mercy = renderToStaticMarkup(<GameArt game={gameById('deal-no-mercy')} />);
    expect(mercy).toContain('data-effect="yoink"');
    expect(renderToStaticMarkup(<GameArt game={gameById('azul')} />)).toContain(
      'ceramic-tiles-v1.webp',
    );
    expect(renderToStaticMarkup(<GameArt game={gameById('checkers')} />)).toContain(
      'board-tokens-v1.webp',
    );
    expect(renderToStaticMarkup(<GameArt game={gameById('blackjack')} />)).toContain(
      'casino-cover-chips',
    );
  });
  it('discovers Shithead through its familiar names and still intersects category filters', () => {
    const game = gameById('shithead');
    expect(findGames([game], 'palace', 2, 'cards')).toEqual([game]);
    expect(findGames([game], 'shit head', 2, 'cards')).toEqual([game]);
    expect(findGames([game], 'palace', 2, 'boards')).toEqual([]);
    const art = renderToStaticMarkup(<GameArt game={game} />);
    expect(art).toContain('palace-cover-row--backs');
    expect(art).toContain('/playing-cards/web/10_of_diamonds.webp');
  });
  it('gives returning members a readable room shortcut without exposing an invite', () => {
    const html = renderToStaticMarkup(
      <RoomShortcut
        room={{
          id: 'private-room-id',
          name: 'Friday table',
          gameId: 'uno',
          status: 'playing',
          players: 3,
        }}
      />,
    );
    expect(html).toContain('/games/uno/rooms/private-room-id');
    expect(html).toContain('Open Friday table, Uno');
    expect(html).toContain('In progress');
    expect(html).toContain('3 in room');
    expect(html).not.toContain('/join/');
  });
});
