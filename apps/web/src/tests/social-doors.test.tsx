import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '@games/api-client';
import type { components } from '@games/api-client/wire';
import { mapMe, mapRoom, mapRoomLookup, mapScreen } from '@games/api-client/mappers';
import { mapParty } from '@games/api-client/house-party';
import { isBackendRoute } from '@/lib/backend-routes';

type Schema = components['schemas'];
const owner = '1d702c49-39aa-40d3-81d6-443e6046126c';
const roomId = 'e6d6adeb-b041-449d-81fc-63466ddf9762';
const secondId = '24f4747a-5da3-491e-aac5-c87827adc58e';
const visitor = { id: '1ee61c31-57ac-47fa-ad51-bf6c5be0741f', name: 'Pat', avatar: 3 };
const room: Schema['RoomView'] = {
  id: roomId,
  name: 'Sunday supper',
  game_id: 'uno',
  owner_id: owner,
  capacity: 4,
  settings: {},
  status: 'lobby',
  revision: 7,
  code: '',
  members: [],
  messages: [],
  paused: false,
  missing_players: [],
  game: null,
  match_id: null,
  match_version: null,
  bot_pending: false,
  party_zone: 'garden',
  party_hangout: true,
  party_limit: 8,
  party_access: 'approval',
  party_requests: [visitor],
  invite_token: 'fixture',
};
const floor: Schema['PartyView'] = {
  owner_id: owner,
  zone: 'garden',
  revision: 7,
  party_hangout: true,
  tables: [],
  voice_available: false,
  runs_available: false,
  voice_peers: null,
  people: [],
};
const side: Schema['PartyTableView'] = {
  id: secondId,
  game_id: 'checkers',
  capacity: 2,
  slot: 2,
  status: 'lobby',
  seated: 1,
  joined: false,
  my_seat: false,
  can_close: true,
};
describe('Social party doors', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('limits entry requests to two authenticated POST routes', () => {
    for (const method of ['POST', 'PUT', 'GET', 'DELETE', 'PATCH']) {
      for (const path of ['v1/rooms/party/requests', 'v1/rooms/' + roomId + '/party/requests']) {
        expect(isBackendRoute(path, method)).toBe(method === 'POST');
        expect(isBackendRoute(path + '/approval', method)).toBe(false);
      }
      expect(isBackendRoute('v1/rooms/code/party/requests', method)).toBe(false);
    }
  });
  it('rejects malformed limits, queued guests outside approval and repeated identities', () => {
    expect(mapRoom(room)).toMatchObject({
      partyHangout: true,
      partyLimit: 8,
      partyAccess: 'approval',
      partyRequests: [visitor],
    });
    for (const override of [
      { party_zone: null },
      { party_access: 'link' as const },
      { party_limit: 31 },
      { party_limit: 1 },
      { party_requests: [visitor, visitor] },
      { invite_token: null },
      { status: 'playing' },
    ])
      expect(() => mapRoom({ ...room, ...override })).toThrow();
    expect(mapScreen(room)).not.toHaveProperty('partyRequests');
    expect(mapParty({ ...floor, ...{ party_requests: [visitor] } })).not.toHaveProperty(
      'partyRequests',
    );
  });
  it('accepts empty or side-only hangout directories, while preserving strict table checks', () => {
    expect(mapParty(floor)).toMatchObject({ tables: [], partyHangout: true });
    expect(mapParty({ ...floor, tables: [side] }).tables[0].joined).toBe(false);
    expect(() =>
      mapParty({ ...floor, tables: [{ ...side, slot: 0, can_close: false }] }),
    ).toThrow();
    expect(() => mapParty({ ...floor, party_hangout: false, tables: [side] })).toThrow();
    expect(() =>
      mapParty({
        ...floor,
        tables: [
          { ...side, joined: true },
          { ...side, id: roomId, slot: 1, joined: true },
        ],
      }),
    ).toThrow();
  });
  it('marks invitations, recent gatherings and short links as hangouts', () => {
    const me = mapMe({
      anonymous: false,
      profile: null,
      history: [],
      rooms: [{ ...room, players: 2 }],
      invitations: [
        {
          room_id: roomId,
          room_name: room.name,
          from_name: 'Host',
          from_avatar: 0,
          game_id: 'uno',
          players: 1,
          capacity: 8,
          created_at: 1,
          party_hangout: true,
        },
      ],
    });
    expect(me.rooms[0].partyHangout).toBe(true);
    expect(me.invitations[0].partyHangout).toBe(true);
    expect(mapRoomLookup(room).partyHangout).toBe(true);
  });
  it('sends door preferences, requests and approvals in the request body only', async () => {
    vi.stubGlobal(
      'Request',
      class extends Request {
        constructor(input: RequestInfo | URL, init?: RequestInit) {
          super(typeof input === 'string' ? new URL(input, 'https://games.test') : input, init);
        }
      },
    );
    const requests: Request[] = [];
    vi.stubGlobal('fetch', async (request: Request) => {
      requests.push(request);
      return requests.length === 2 ? new Response(null, { status: 204 }) : Response.json(room);
    });
    const api = createApi();
    await api.create({
      name: 'Host',
      avatar: 0,
      gameId: 'uno',
      roomName: room.name,
      capacity: 4,
      settings: {},
      partyZone: 'garden',
      partyHangout: true,
      partyLimit: 8,
      partyAccess: 'approval',
    });
    await api.requestPartyEntry('fixture', visitor.name, visitor.avatar);
    await api.reviewPartyEntry(roomId, visitor.id, true);
    await api.configureParty(roomId, 'garden', false, { partyLimit: 6, partyAccess: 'named' });
    expect(requests.map((r) => new URL(r.url).pathname)).toEqual([
      '/api/backend/v1/rooms',
      '/api/backend/v1/rooms/party/requests',
      '/api/backend/v1/rooms/' + roomId + '/party/requests',
      '/api/backend/v1/rooms/' + roomId + '/party',
    ]);
    const created = await requests[0].json();
    expect(created).not.toHaveProperty('game_id');
    expect(created).toMatchObject({
      party_zone: 'garden',
      party_limit: 8,
      party_access: 'approval',
      party_hangout: true,
    });
    expect(await requests[1].json()).toEqual({
      invite: 'fixture',
      name: visitor.name,
      avatar: visitor.avatar,
    });
    expect(await requests[2].json()).toEqual({ user_id: visitor.id, approve: true });
    expect(await requests[3].json()).toEqual({
      zone: 'garden',
      locked: false,
      party_limit: 6,
      party_access: 'named',
    });
  });
});
