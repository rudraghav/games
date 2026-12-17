import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '@games/api-client';
import { CHEERS, createWatchApi } from '@games/api-client/watch';
import { fixtures } from '@/stories/generated/rooms';

const loaded = vi.hoisted(() => ({ party: false, readings: false, lounge: false }));
vi.mock('@games/api-client/house-party', async (original) => {
  loaded.party = true;
  return original();
});
vi.mock('@games/api-client/readings', async (original) => {
  loaded.readings = true;
  return original();
});
vi.mock('@games/api-client/lounge', async (original) => {
  loaded.lounge = true;
  return original();
});

describe('client loading and spectator access', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'Request',
      class extends Request {
        constructor(input: RequestInfo | URL, init?: RequestInit) {
          super(typeof input === 'string' ? new URL(input, 'https://games.test') : input, init);
        }
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('watches and cheers with the current session before loading any private party or reading', async () => {
    const { room } = fixtures.find((item) => item.room.game_id === 'uno')!;
    const requests: Request[] = [];
    vi.stubGlobal('fetch', async (request: Request) => {
      requests.push(request);
      if (request.url.endsWith('/cheers')) return new Response(null, { status: 204 });
      if (request.url.endsWith('/pulse'))
        return Response.json({ zone: 'garden', owner_id: room.id, revision: 1, people: [] });
      if (request.url.endsWith('/reading')) return Response.json({ reading_style: 'fun' });
      return Response.json({ ...room, party_zone: 'garden' });
    });
    const token = vi.fn().mockResolvedValueOnce('first').mockResolvedValueOnce('second');
    const watch = createWatchApi(token);
    const api = createApi();
    const view = await watch.tableScreen('garden', 'one');
    expect(view).toMatchObject({ partyZone: 'garden', messages: [], inviteToken: null });
    await watch.cheer('garden', 'one', CHEERS[0]!);
    expect(
      requests.map((r) => [r.method, new URL(r.url).pathname, r.headers.get('Authorization')]),
    ).toEqual([
      ['GET', '/api/backend/v1/lounge/zones/garden/tables/one/screen', 'Bearer first'],
      ['POST', '/api/backend/v1/lounge/zones/garden/tables/one/cheers', 'Bearer second'],
    ]);
    expect(await requests[1]!.json()).toEqual({ emoji: CHEERS[0] });
    expect(loaded).toEqual({ party: false, readings: false, lounge: false });
    await expect(api.pulseParty(room.id, { zone: 'garden', x: 1, z: 0 })).resolves.toMatchObject({
      ownerId: room.id,
      zone: 'garden',
    });
    expect(loaded).toEqual({ party: true, readings: false, lounge: false });
    await expect(api.reading(room.id)).resolves.toMatchObject({ reading_style: 'fun' });
    expect(loaded).toEqual({ party: true, readings: true, lounge: false });
  });

  it('preserves a server refusal so watching stops immediately', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ detail: 'Watching ended' }, { status: 403 }),
    );
    await expect(createWatchApi().tableScreen('garden', 'one')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      message: 'Watching ended',
    });
  });
});
