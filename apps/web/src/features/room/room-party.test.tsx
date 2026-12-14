import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mapRoom } from '@games/api-client/mappers';
import { ApiError } from '@games/api-client';
import { Lobby } from './Lobby';
import { LobbyScreen } from './screen/BigScreen';
import { joinLine } from './screen/screen-layout';
import { roomAccessLost } from './room-snapshot';
import { fixtures } from '@/stories/generated/rooms';
import { partyPath, partyPlaces } from '@/shared/lounge-path';
import { InvitePanel } from './InvitePanel';
import RoomParty from './RoomParty';
import { RoomTools } from './RoomTools';
import { closedTools } from './room-tools-state';

const room = mapRoom(fixtures.find((item) => item.room.game_id === 'uno')!.room);
const zones = partyPlaces.map(({ id, name }) => ({
  id,
  name,
  mayEnter: true,
  capacity: 50,
  people: 0,
  banned: false,
  bannedUntil: null,
  games: [],
  tables: [],
}));
const props = {
  room,
  zones,
  host: true,
  anonymous: false,
  options: false,
  disabled: false,
  configure: vi.fn(),
};

describe('private house party controls', () => {
  it('offers setup to a linked host without creating anything', () => {
    const view = renderToStaticMarkup(<RoomParty {...props} />);
    expect(view).toContain('Host a house party');
    expect(view).not.toContain('Go to party');
    expect(props.configure).not.toHaveBeenCalled();
    const anonymous = renderToStaticMarkup(<RoomParty {...props} anonymous />);
    expect(anonymous).toContain('Sign in to host a house party');
    expect(anonymous).not.toContain('aria-haspopup="dialog"');
  });

  it.each(partyPlaces)('uses the same room link for every member in $name', ({ id, name }) => {
    const active = { ...room, partyZone: id, partyLocked: true };
    for (const host of [false, true]) {
      const view = renderToStaticMarkup(<RoomParty {...props} room={active} host={host} />);
      expect(view).toContain(name);
      expect(view).toContain('Door locked');
      expect(view).toContain(`href="${partyPath(room.id)}"`);
      expect(view).not.toContain('/join/');
      expect(view).not.toContain('/r/');
      expect(view.includes('Party settings')).toBe(host);
    }
  });

  it('hides the link for an unavailable space while allowing its host to end the party', () => {
    const active = { ...room, partyZone: 'reef' as const };
    const available = zones.filter((zone) => zone.id !== active.partyZone);
    const view = renderToStaticMarkup(
      <RoomParty {...props} room={active} anonymous zones={available} />,
    );
    expect(view).toContain('Party settings');
    expect(view).toContain('Space unavailable');
    expect(view).not.toContain('Go to party');
  });

  it('hides invitation actions from a locked room, including the host', () => {
    const cache = new QueryClient();
    for (const host of [true, false]) {
      const view = renderToStaticMarkup(
        <QueryClientProvider client={cache}>
          <InvitePanel
            room={{ ...room, partyZone: 'garden', partyLocked: true }}
            openSeats={1}
            host={host}
          />
        </QueryClientProvider>,
      );
      expect(view).toContain('The door is locked');
      expect(view).not.toContain('Copy code');
      expect(view).not.toContain('Copy link');
      expect(view).not.toContain('Room code');
    }
    cache.clear();
  });

  it.each(['sheet', 'rail'] as const)(
    'uses a single party shortcut in the %s toolbar',
    (layout) => {
      const view = renderToStaticMarkup(
        <RoomTools
          tools={[]}
          state={closedTools}
          layout={layout}
          onChange={vi.fn()}
          lounge="/lounge"
          party={partyPath(room.id)}
        />,
      );
      expect(view).toContain('aria-label="Go to party"');
      expect(view).toContain(`href="${partyPath(room.id)}"`);
      expect(view).not.toContain('href="/lounge"');
    },
  );
});

describe('independent tables in one private gathering', () => {
  const parent = 'ccad2738-19ab-4d93-be03-267b97520f54';
  const table = {
    ...room,
    name: 'Table 2',
    code: '',
    parentPartyId: parent,
    partySlot: 1,
    capacity: 4,
    members: room.members.filter((m) => m.id === room.ownerId),
  };

  it.each([1, 2, 3])(
    'returns from side slot %i to the parent gathering for guests and hosts',
    (partySlot) => {
      for (const host of [true, false]) {
        for (const options of [true, false]) {
          const html = renderToStaticMarkup(
            <RoomParty
              {...props}
              host={host}
              anonymous
              zones={[]}
              room={{ ...table, partySlot }}
              options={options}
            />,
          );
          expect(html).toContain(`href="${partyPath(parent)}"`);
          expect(html).toContain(options ? 'See party tables' : 'Go to party');
          if (!options)
            expect(html).toContain(`Friends join Table ${partySlot + 1} from the party.`);
          expect(html).not.toContain('Party settings');
          expect(html).not.toContain('Host a house party');
          expect(html).not.toContain('/sign-in');
          expect(html).not.toContain(partyPath(table.id));
        }
      }
    },
  );

  it.each(['lobby', 'finished'] as const)(
    'retains host and bot tools in the %s without an independent invitation',
    (status) => {
      const active = { ...table, status };
      const html = renderToStaticMarkup(
        <Lobby
          room={active}
          selfId={room.ownerId}
          party={<RoomParty {...props} room={active} />}
          ready={vi.fn()}
          start={vi.fn()}
          configure={vi.fn()}
          pending={false}
          addBots={vi.fn()}
        />,
      );
      expect(html).toContain('Go to party');
      expect(html).toContain('Change game and settings');
      expect(html).toContain('Add bot');
      expect(html).not.toContain('Invite friends');
      expect(html).not.toContain('Copy code');
      expect(html).not.toContain('/r/');
      expect(html).not.toContain('/join/');
    },
  );

  it('never forms a public room link for a private table or its screen', () => {
    const cache = new QueryClient();
    const invite = renderToStaticMarkup(
      <QueryClientProvider client={cache}>
        <InvitePanel room={table} openSeats={2} host />
      </QueryClientProvider>,
    );
    cache.clear();
    expect(invite).toBe('');
    const join = joinLine('https://example.test', table.code, String);
    expect(join).toEqual({ link: '', code: '', url: '' });
    const html = renderToStaticMarkup(<LobbyScreen room={table} join={join} qr />);
    expect(html).toContain('Guests join this table from the private party.');
    expect(html).not.toContain('How to join');
    expect(html).not.toContain('Join on your phone');
    expect(html).not.toContain('/r/');
    expect(html).not.toContain('screen-join__qr');
  });

  it('distinguishes an unavailable table from a temporary network error', () => {
    for (const status of [401, 403, 404, 409, 410])
      expect(roomAccessLost(new ApiError(status, 'Unavailable'))).toBe(true);
    expect(roomAccessLost(new ApiError(503, 'Try later'))).toBe(false);
    expect(roomAccessLost(new Error('Network error'))).toBe(false);
    expect(roomAccessLost(null)).toBe(false);
  });
});
