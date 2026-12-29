import { describe, expect, it } from 'vitest';
import { mapRoom } from '@games/api-client/mappers';
import { mapParty } from '@games/api-client/house-party';
import type { components } from '@games/api-client/wire';
import { isBackendRoute } from '@/lib/backend-routes';
import {
  chooseTable,
  defaultGame,
  seatOptions,
  selectionChanged,
  tableDecision,
  tableGames,
  tableSummary,
} from '@/features/lounge/world/model/party-tables';

type Schema = components['schemas'];
type Table = Schema['PartyTableView'];
const parent = 'bc1cc790-21a9-4879-9b4f-ac7cea170e37';
const child = '8c54f3ef-ba8a-48f6-9801-28cdd04505ef';
const owner = '3aadf5a8-064a-4016-a8cb-46579a262f34';
const main: Table = {
  id: parent,
  slot: 0,
  game_id: 'uno',
  capacity: 4,
  seated: 2,
  status: 'lobby',
  joined: true,
  my_seat: true,
  can_close: false,
};
const side: Table = {
  id: child,
  slot: 2,
  game_id: 'housie',
  capacity: 12,
  seated: 7,
  status: 'playing',
  joined: false,
  my_seat: false,
  can_close: false,
};
function read(tables: Table[]) {
  return mapParty({
    zone: 'reef',
    owner_id: owner,
    revision: 3,
    people: [],
    voice_available: false,
    runs_available: false,
    voice_peers: null,
    tables,
  }).tables;
}
const room: Schema['RoomView'] = {
  id: child,
  game_id: 'housie',
  owner_id: owner,
  name: 'Table 3',
  capacity: 12,
  status: 'lobby',
  code: '',
  members: [],
  settings: {},
  messages: [],
  revision: 1,
  match_id: null,
  match_version: null,
  paused: false,
  bot_pending: false,
  missing_players: [],
  game: null,
  parent_party_id: parent,
  party_slot: 2,
};

describe('Private table navigation', () => {
  it('allows only explicit POST routes in the member proxy', () => {
    const start = 'v1/rooms/' + parent + '/party/tables';
    for (const route of [start, start + '/' + child + '/join', start + '/' + child + '/close']) {
      for (const verb of ['GET', 'POST', 'PATCH', 'DELETE', 'PUT'])
        expect(isBackendRoute(route, verb)).toBe(verb === 'POST');
    }
    for (const suffix of [
      '/',
      '/tables',
      '/abc/join',
      '/' + child,
      '/' + child + '/invite',
      '/' + child + '/join/next',
    ])
      expect(isBackendRoute(start + suffix, 'POST')).toBe(false);
  });
  it('maps only the table summary and rejects a missing or ambiguous current table', () => {
    const extra = {
      ...side,
      game: { hand: ['private'] },
      invite_token: 'hidden',
      messages: ['x'],
      owner_id: owner,
    };
    const [one, three] = read([extra, main]);
    expect(one.slot).toBe(0);
    expect(three).toEqual({
      id: child,
      slot: 2,
      gameId: 'housie',
      capacity: 12,
      seated: 7,
      status: 'playing',
      joined: false,
      mySeat: false,
      canClose: false,
    });
    for (const rows of [
      [side],
      [main, { ...side, id: parent }],
      [main, { ...side, slot: 0 }],
      [main, { ...side, joined: true }],
      [main, { ...side, can_close: true }],
      [main, { ...side, seated: 13 }],
      [main, { ...side, my_seat: true }],
      [main, { ...side, game_id: 'tarot' }],
      [main, { ...side, game_id: 'unknown' }],
      [{ ...main, joined: false, my_seat: false }],
    ]) {
      expect(() => read(rows)).toThrow();
    }
    expect(read([])).toEqual([]);
  });
  it('allows only paired child references with an independent, unlisted room', () => {
    expect(mapRoom(room)).toMatchObject({ parentPartyId: parent, partySlot: 2, code: '' });
    for (const bad of [
      { parent_party_id: child },
      { parent_party_id: null },
      { party_slot: null },
      { party_slot: 0 },
      { listed: true },
      { invite_token: 'should-be-hidden' },
      { code: '123456' },
      { party_zone: 'reef' as const },
    ]) {
      expect(() => mapRoom({ ...room, ...bad })).toThrow();
    }
  });
  it('prevents stale confirmation on slot reuse or a changed game, but keeps it during a seat count update', () => {
    const tables = read([main, side]);
    const pick = chooseTable(tables, 2);
    expect(selectionChanged(pick, read([main, { ...side, seated: 8 }]))).toBe(false);
    expect(selectionChanged(pick, read([main]))).toBe(true);
    expect(selectionChanged(pick, read([main, { ...side, id: owner }]))).toBe(true);
    expect(selectionChanged(pick, read([main, { ...side, game_id: 'quiz-night' }]))).toBe(true);
    expect(selectionChanged(chooseTable(read([main]), 2), tables)).toBe(true);
  });
  it('warns about lobby seat loss, protects live play, and still lets a spectator move', () => {
    const [a, b] = read([main, side]);
    expect(tableDecision(a, b)).toMatchObject({ label: 'Visit table', blocked: false });
    expect(tableDecision(a, b).note).toContain('give up your seat');
    expect(tableDecision(a, undefined).label).toBe('Open table');
    expect(tableDecision({ ...a, status: 'playing' }, b).blocked).toBe(true);
    expect(tableDecision({ ...a, status: 'playing', mySeat: false }, b).blocked).toBe(false);
    expect(tableDecision(a, a).label).toBe('Go to game');
    expect(tableDecision(a, { ...b, status: 'lobby', seated: 0 }).label).toBe('Host this table');
    expect(tableDecision(a, { ...b, status: 'lobby', seated: 2 }).label).toBe('Join table');
    expect(tableSummary({ ...a, seated: 4 })).toContain('Full');
  });
  it('offers only registered multiplayer games and valid group sizes', () => {
    expect(tableGames.length).toBeGreaterThanOrEqual(30);
    for (const g of tableGames) {
      expect(g.playMode).not.toBe('solo');
      const seats = seatOptions(g);
      expect(seats[0]).toBe(Math.max(2, g.minPlayers));
      expect(seats.at(-1)).toBe(g.maxPlayers);
    }
    expect(defaultGame(read([main, side])).id).not.toBe('housie');
  });
});
