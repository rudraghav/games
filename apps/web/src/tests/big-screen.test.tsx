import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QRCodeSVG } from 'qrcode.react';
import { mapScreen } from '@games/api-client/mappers';
import type { Room } from '@games/api-client';
import type { components } from '@games/api-client/wire';
import { games } from '@games/api-client/catalog';
import { fixtures } from '@/stories/generated/rooms';
import { screens } from '@/stories/generated/screens';
import { ScreenBody } from '@/features/room/screen/BigScreen';
import { JoinQr } from '@/features/room/screen/JoinQr';
import {
  familyOf,
  joinLine,
  screenLayout,
  showsReadOnlyTable,
} from '@/features/room/screen/screen-layout';
import { screenPath } from '@/shared/game-paths';
import { isBackendRoute } from '@/lib/backend-routes';
import { groupRoomCode } from '@/shared/room-invite';

type Wire = components['schemas']['RoomView'];
const join = { link: 'games.example/r/482913', code: '482 913', url: 'https://games.example/r/482913' };

/**
 * A fixture as the screen endpoint sends it: the room without chat, invite or
 * bot schedule, and a table with no hand, actions or personal detail. (The
 * server's watcher projection is proven private in backend/tests/test_screen.py;
 * here the point is that every layout draws such a table without failing.)
 */
function asScreen(wire: Wire, change: Record<string, unknown> = {}): Room {
  const game = wire.game
    ? {
        ...wire.game,
        hand: [],
        actions: [],
        detail: {
          ...wire.game.detail,
          ...(wire.game.game_id === 'housie' ? { ticket: [], marked: [], claimable: [] } : {}),
          ...(wire.game.game_id === 'quiz-night' ? { my_answer: null } : {}),
          ...('own_choice' in (wire.game.detail ?? {}) ? { own_choice: null } : {}),
          ...change,
        },
      }
    : null;
  return mapScreen({
    id: wire.id,
    name: wire.name,
    code: wire.code,
    game_id: wire.game_id,
    owner_id: wire.owner_id,
    capacity: wire.capacity,
    settings: wire.settings,
    status: wire.status,
    revision: wire.revision,
    match_id: wire.match_id,
    match_version: wire.match_version,
    members: wire.members,
    game,
    paused: wire.paused,
    missing_players: wire.missing_players,
  });
}

const fixture = (label: string) => fixtures.find((item) => item.label === label)!.room;

describe('big screen: route and layout choice', () => {
  it('opens under the room path and passes the proxy as a read', () => {
    const path = screenPath({ id: '6f1d3c1e-1c1a-4b4e-9d6b-2f7f6a7b8c9d', gameId: 'quiz-night' });
    expect(path).toBe('/games/quiz-night/rooms/6f1d3c1e-1c1a-4b4e-9d6b-2f7f6a7b8c9d/screen');
    expect(isBackendRoute('v1/rooms/6f1d3c1e-1c1a-4b4e-9d6b-2f7f6a7b8c9d/screen', 'GET')).toBe(
      true,
    );
    expect(isBackendRoute('v1/rooms/6f1d3c1e-1c1a-4b4e-9d6b-2f7f6a7b8c9d/screen', 'POST')).toBe(
      false,
    );
  });

  it('picks a dedicated layout for the TV games and the generic one for the rest', () => {
    const room = asScreen(fixture('Quiz night · minimum seats'));
    expect(screenLayout({ ...room, game: null, status: 'lobby' })).toBe('lobby');
    expect(screenLayout(room)).toBe('quiz');
    expect(screenLayout(asScreen(fixture('Housie · minimum seats')))).toBe('housie');
    for (const name of ['Most Likely', 'Hot Seat', 'Spill or Chill'])
      expect(screenLayout(asScreen(fixture(`${name} · minimum seats`)))).toBe('party');
    expect(screenLayout(asScreen(fixture('Truth or Dare · minimum seats')))).toBe('truth-or-dare');
    expect(screenLayout(asScreen(fixture('Uno · minimum seats')))).toBe('generic');
  });

  it('never throws on a game or family this build does not know', () => {
    const room = asScreen(fixture('Uno · minimum seats'));
    const unknown = { ...room, gameId: 'space-chess', game: { ...room.game!, id: 'space-chess' } };
    expect(familyOf('space-chess')).toBeNull();
    expect(screenLayout(unknown)).toBe('generic');
    expect(showsReadOnlyTable('space-chess')).toBe(false);
    const html = renderToStaticMarkup(<ScreenBody room={unknown} join={join} />);
    expect(html).toContain('screen-generic');
    expect(html).not.toContain('screen-table');
  });

  it('keeps private and personal tables off the screen', () => {
    expect(showsReadOnlyTable('tarot')).toBe(false);
    expect(showsReadOnlyTable('secret-santa')).toBe(false);
    expect(showsReadOnlyTable('uno')).toBe(true);
  });

  it('maps the screen payload to a room with no chat, invite token or bot schedule', () => {
    const room = asScreen(fixture('Uno · minimum seats'));
    expect(room.messages).toEqual([]);
    expect(room.inviteToken).toBeNull();
    expect(room.pendingInvites).toEqual([]);
    expect(room.botPending).toBe(false);
    expect(room.game!.hand).toEqual([]);
  });

  it('writes the join line with the grouped code and no scheme', () => {
    expect(joinLine('https://games.example', '482913', groupRoomCode)).toEqual(join);
    // Before the page knows its own address there is no whole link to put in a QR code.
    expect(joinLine('', '482913', groupRoomCode).url).toBe('');
  });
});

describe('big screen: every game draws its real watcher projection', () => {
  // `screens` comes from scripts/export_screen_fixtures.py: each game a few legal
  // moves in, projected exactly as the screen endpoint projects it.
  it('covers every game at both seat limits', () => {
    expect(screens).toHaveLength(games.length * 2);
  });
  for (const { label, screen } of screens)
    it(label, () => {
      // The generated file `satisfies` the wire type; widen the literal union here.
      const room = mapScreen(screen as components['schemas']['ScreenView']);
      expect(room.game!.hand).toEqual([]);
      expect(room.game!.actions).toEqual([]);
      const html = renderToStaticMarkup(<ScreenBody room={room} join={join} />);
      // Every seated player is named on the screen.
      for (const player of room.game!.players) {
        const member = room.members.find((item) => item.id === player.id)!;
        expect(html).toContain(member.name.replace(/^Bot\s+/, '').replace(/&/g, '&amp;'));
      }
      // Dedicated layouts carry no controls at all.
      if (screenLayout(room) !== 'generic') expect(html).not.toContain('<button');
    });
});

describe('big screen: layouts', () => {
  const quiz = fixture('Quiz night · maximum seats');
  const ids = quiz.members.map((member) => member.id);

  it('counts quiz answers with a tick per seat and never shows a pick', () => {
    const room = asScreen(quiz, { answered: ids.slice(0, 2) });
    const html = renderToStaticMarkup(<ScreenBody room={room} join={join} />);
    expect(html).toContain(`2 of ${ids.length} answered`);
    expect(html.match(/aria-label="Answered"/g)).toHaveLength(2);
    expect(html).not.toContain('Your answer');
    expect(html).not.toContain('Right answer');
    expect(html).not.toContain('Leaderboard');
  });

  it('reveals the right answer in words with tallies and a leaderboard', () => {
    const question = (quiz.game!.detail as { question: { number: number; id: string } }).question;
    const picks = Object.fromEntries(ids.map((id, index) => [id, index % 2 ? 1 : 2]));
    const reveal = {
      number: question.number,
      id: question.id,
      correct: 2,
      picks,
      answered: ids,
      first_correct: ids[0],
      points: Object.fromEntries(ids.map((id, index) => [id, index % 2 ? 0 : 100])),
      double: false,
    };
    const room = asScreen(quiz, { answered: ids, reveal });
    const html = renderToStaticMarkup(<ScreenBody room={room} join={join} />);
    expect(html).toContain('The answer is C:');
    expect(html).toContain('Right answer');
    expect(html).toContain(`${ids.length / 2} picks`);
    expect(html).toContain('Leaderboard');
  });

  it('shows the last Housie number large, the 1–90 board and the prizes', () => {
    const room = asScreen(fixture('Housie · maximum seats'), {
      called: [7, 42],
      last_called: 42,
    });
    const html = renderToStaticMarkup(<ScreenBody room={room} join={join} />);
    expect(html).toContain('<span class="screen-ball">42</span>');
    expect(html.match(/<li[^>]*aria-label="\d+(, called)?"/g)).toHaveLength(90);
    expect(html).toContain('aria-label="42, called"');
    expect(html).toContain('Still open');
  });

  it('puts the lobby join line very large with every seat', () => {
    const room = asScreen(fixture('Quiz night · maximum seats'));
    const lobby = { ...room, status: 'lobby', game: null };
    const html = renderToStaticMarkup(<ScreenBody room={lobby} join={join} />);
    expect(html).toContain('screen-join__link');
    expect(html).toContain('482 913');
    expect(html.match(/class="screen-seat"/g)?.length).toBe(room.members.length);
  });

  it('draws the short link as a QR code on the big screen, and only there', () => {
    // The code: the library's own drawing of exactly the short link (never a secret /join/
    // link), so a phone that scans the screen opens the room's short link.
    const drawn = renderToStaticMarkup(<JoinQr url={join.url} link={join.link} />);
    expect(drawn).toContain('aria-label="QR code for games.example/r/482913"');
    const expected = renderToStaticMarkup(
      <QRCodeSVG value="https://games.example/r/482913" level="M" marginSize={4} size={256} />,
    );
    const modules = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]);
    expect(modules(drawn)).toEqual(modules(expected));
    // The lobby holds its place (the library loads on demand) on the big screen only: a watch
    // page is on the viewer's own device, and a page that does not know its address yet waits.
    const room = asScreen(fixture('Quiz night · maximum seats'));
    const lobby = { ...room, status: 'lobby', game: null };
    const slot = (markup: string) => markup.includes('class="screen-join__qr"');
    expect(slot(renderToStaticMarkup(<ScreenBody room={lobby} join={join} qr />))).toBe(true);
    expect(slot(renderToStaticMarkup(<ScreenBody room={lobby} join={join} />))).toBe(false);
    expect(slot(renderToStaticMarkup(<ScreenBody room={lobby} join={{ ...join, url: '' }} qr />))).toBe(false);
  });
});
