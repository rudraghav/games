import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { mapFriends, mapPartyFriends, type Friends } from '@games/api-client/friends';
import { isBackendRoute } from '@/lib/backend-routes';
import { alertState, turnOffAlerts, turnOnAlerts } from '@/shared/alerts';
import { AddFriend, AlertSwitch, FriendList, FriendRequests } from '@/shared/Friends';
import { keys } from '@/shared/query-keys';
import { FriendAsk, InviteFriends } from '@/features/lounge/world/PartyFriends';
import { GameLibrary } from '@/features/lounge/GameLibrary';

const [maya, leo, sam] = [
  '1d702c49-39aa-40d3-81d6-443e6046126c',
  'e6d6adeb-b041-449d-81fc-63466ddf9762',
  '24f4747a-5da3-491e-aac5-c87827adc58e',
];
const person = (id: string, name: string) => ({ id, name, avatar: 1, frame: null, photo: null });
const KEY = 'B' + 'A'.repeat(86);
const known: Friends = {
  friends: [person(maya, 'Maya')],
  requests: [person(leo, 'Leo')],
  asked: [sam],
  alerts: { key: KEY, devices: 0 },
};

function show(node: ReactNode, friends: Friends | null = known, extra?: (c: QueryClient) => void) {
  const cache = new QueryClient();
  if (friends) cache.setQueryData(keys.friends, friends);
  extra?.(cache);
  return renderToStaticMarkup(<QueryClientProvider client={cache}>{node}</QueryClientProvider>);
}

describe('friends', () => {
  it('reaches the server only through the listed addresses', () => {
    for (const [path, methods] of [
      ['v1/friends', ['GET', 'POST']],
      ['v1/friends/' + maya, ['DELETE']],
      ['v1/alerts', ['PUT']],
      ['v1/alerts/off', ['POST']],
      ['v1/rooms/' + maya + '/party/friends', ['GET', 'POST']],
    ] as const)
      for (const method of ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'])
        expect(isBackendRoute(path, method), method + ' ' + path).toBe(
          (methods as readonly string[]).includes(method),
        );
  });
  it('refuses a malformed list and keeps nothing about where a friend is', () => {
    const wire = { ...known, friends: [{ ...known.friends[0], room_id: leo, online: true }] };
    expect(mapFriends(wire).friends[0]).toEqual(known.friends[0]);
    expect(() => mapFriends({ ...known, asked: ['someone'] })).toThrow();
    expect(() => mapFriends({ ...known, alerts: { key: 'short', devices: 0 } })).toThrow();
    expect(mapPartyFriends({ asked: [maya] })).toEqual([maya]);
  });
  it('says what each person beside you is to you', () => {
    expect(show(<AddFriend id={maya} name="Maya" />)).toContain('Friend</small>');
    expect(show(<AddFriend id={sam} name="Sam" />)).toContain('Asked</small>');
    expect(show(<AddFriend id={leo} name="Leo" />)).toContain('aria-label="Accept Leo"');
    const stranger = '1ee61c31-57ac-47fa-ad51-bf6c5be0741f';
    expect(show(<AddFriend id={stranger} name="Pat" />)).toContain('Add Pat as a friend');
    expect(show(<AddFriend id={stranger} name="Pat" />, null)).toBe('');
  });
  it('asks on the floor only about someone who is here', () => {
    expect(show(<FriendAsk here={[maya, leo]} />)).toContain('Leo wants to be friends');
    expect(show(<FriendAsk here={[maya]} />)).toBe('');
  });
  it('offers each friend an invitation, unless they are already here', () => {
    const room = 'room';
    const asked = (ids: string[]) => (c: QueryClient) =>
      c.setQueryData(['party-friends', room], ids);
    const view = (ids: string[], here: string[] = []) =>
      show(<InviteFriends roomId={room} here={here} />, known, asked(ids));
    expect(view([])).toContain('aria-label="Invite Maya"');
    expect(view([maya])).toContain('aria-label="Cancel invitation for Maya"');
    expect(view([], [maya])).toContain('Here</small>');
    expect(show(<InviteFriends roomId={room} here={[]} />, { ...known, friends: [] })).toContain(
      'Friends you add at a party appear here',
    );
  });
  it('lists requests and friends on the profile', () => {
    const page = show(<FriendList />);
    expect(page).toContain('Accept Leo');
    expect(page).toContain('Remove Maya from your friends');
    expect(show(<FriendRequests requests={[]} />)).toBe('');
  });
  it('shows alerts only where they can work', () => {
    const at = (state: string, offer = false, friends = known) =>
      show(<AlertSwitch playerId={maya} offer={offer} />, friends, (c) =>
        c.setQueryData(keys.alerts(maya), state),
      );
    expect(at('off')).toContain('Turn on alerts');
    expect(at('on')).toContain('Turn off alerts');
    expect(at('blocked')).toContain('blocked for Games');
    expect(at('install')).toContain('Home Screen');
    expect(at('unsupported')).toBe('');
    // An offer disappears once there is nothing to turn on.
    expect(at('off', true)).toContain('Turn on alerts');
    for (const state of ['on', 'blocked', 'install']) expect(at(state, true)).toBe('');
    expect(at('off', false, { ...known, alerts: { key: null, devices: 0 } })).toBe('');
  });
  it('leads the default library and With friends with the party card', () => {
    const lead = <p>the party card</p>;
    for (const occasion of ['all', 'friends'] as const)
      expect(show(<GameLibrary preset={occasion} lead={lead} />)).toContain('the party card');
    for (const occasion of ['solo', 'two-players', 'teams', 'quick-bots'] as const)
      expect(show(<GameLibrary preset={occasion} lead={lead} />)).not.toContain('the party card');
  });
});

describe('alerts in this browser', () => {
  afterEach(() => vi.unstubAllGlobals());
  function browser(permission: NotificationPermission = 'default', answer = permission) {
    const store = new Map<string, string>();
    const subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/one',
      unsubscribe: vi.fn(async () => {
        current = null;
        return true;
      }),
      toJSON: () => ({
        endpoint: 'https://fcm.googleapis.com/fcm/send/one',
        keys: { p256dh: KEY + '=', auth: 'A'.repeat(22) + '==' },
      }),
    };
    let current: typeof subscription | null = null;
    const worker = {
      pushManager: {
        getSubscription: async () => current,
        subscribe: vi.fn(async () => (current = subscription)),
      },
    };
    const register = vi.fn(async () => worker);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    vi.stubGlobal('window', { PushManager: class {}, Notification: class {} });
    vi.stubGlobal('Notification', {
      permission,
      requestPermission: async () => answer,
    });
    vi.stubGlobal('navigator', {
      userAgent: 'Chrome',
      maxTouchPoints: 0,
      serviceWorker: {
        register,
        ready: Promise.resolve(worker),
        getRegistration: async () => worker,
      },
    });
    return { register, subscription };
  }
  it('installs nothing until asked, and nothing when the browser says no', async () => {
    const { register } = browser('default', 'denied');
    expect(await alertState(maya)).toBe('off');
    expect(register).not.toHaveBeenCalled();
    const save = vi.fn();
    await expect(turnOnAlerts(KEY, maya, save)).rejects.toThrow('did not allow alerts');
    expect(register).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
  it('turns on for one player, and off for the next one to use this browser', async () => {
    const { subscription } = browser('granted');
    const save = vi.fn(async () => {});
    await turnOnAlerts(KEY, maya, save);
    expect(save).toHaveBeenCalledWith({
      endpoint: subscription.endpoint,
      p256dh: KEY,
      auth: 'A'.repeat(22),
    });
    expect(await alertState(maya)).toBe('on');
    expect(await alertState(leo)).toBe('off');
    expect(subscription.unsubscribe).toHaveBeenCalledOnce();
    expect(await alertState(maya)).toBe('off');
  });
  it('undoes the browser’s half when the server refuses', async () => {
    const { subscription } = browser('granted');
    await expect(
      turnOnAlerts(KEY, maya, async () => {
        throw new Error('No room');
      }),
    ).rejects.toThrow('No room');
    expect(subscription.unsubscribe).toHaveBeenCalledOnce();
    expect(await alertState(maya)).toBe('off');
  });
  it('stops the browser first when turned off, even if the server can’t be told', async () => {
    const { subscription } = browser('granted');
    await turnOnAlerts(KEY, maya, async () => {});
    await expect(
      turnOffAlerts(async () => {
        throw new Error('Offline');
      }),
    ).rejects.toThrow('Offline');
    expect(subscription.unsubscribe).toHaveBeenCalledOnce();
    expect(await alertState(maya)).toBe('off');
  });
});

describe('the alert worker', () => {
  function worker(pages: { url: string; focus: () => void }[] = []) {
    const handlers = new Map<string, (event: unknown) => void>();
    const showNotification = vi.fn(async () => {});
    const openWindow = vi.fn(async () => {});
    const self = {
      addEventListener: (name: string, run: (event: unknown) => void) => handlers.set(name, run),
      registration: { showNotification },
      clients: { matchAll: async () => pages, openWindow },
    };
    new Function('self', readFileSync('apps/web/public/alerts-worker.js', 'utf8'))(self);
    async function send(name: string, event: object) {
      let done: Promise<unknown> = Promise.resolve();
      handlers.get(name)!({ ...event, waitUntil: (work: Promise<unknown>) => (done = work) });
      await done;
    }
    return { handlers, showNotification, openWindow, send };
  }
  it('listens for alerts only, never for page requests', () => {
    expect([...worker().handlers.keys()]).toEqual(['push', 'notificationclick']);
  });
  it('shows the invitation, and a plain line when it can’t be read', async () => {
    const { send, showNotification } = worker();
    await send('push', { data: { json: () => ({ title: 'Maya invited you', body: 'Garden' }) } });
    expect(showNotification).toHaveBeenLastCalledWith(
      'Maya invited you',
      expect.objectContaining({ body: 'Garden' }),
    );
    await send('push', {
      data: {
        json: () => {
          throw new Error('broken');
        },
      },
    });
    expect(showNotification).toHaveBeenLastCalledWith(
      'You have a new invitation',
      expect.objectContaining({ body: 'Tap to see it in Games.' }),
    );
  });
  it('returns to an open home page, and leaves a game in progress alone', async () => {
    const notification = { close: vi.fn() };
    const focus = vi.fn();
    const home = worker([{ url: 'https://games.example/', focus }]);
    await home.send('notificationclick', { notification });
    expect(focus).toHaveBeenCalledOnce();
    expect(home.openWindow).not.toHaveBeenCalled();
    const game = worker([{ url: 'https://games.example/rooms/one', focus }]);
    await game.send('notificationclick', { notification });
    expect(focus).toHaveBeenCalledOnce();
    expect(game.openWindow).toHaveBeenCalledWith('/');
  });
});
