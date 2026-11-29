import { describe, expect, it } from 'vitest';
import { isBackendRoute, roomMemberRoute } from '@/lib/backend-routes';

const room = '0b1f5a8e-3c2d-4e6f-8a9b-0c1d2e3f4a5b';
const person = '1c2e6b9f-4d3e-4f70-9bac-1d2e3f4a5b6c';

describe('the web proxy forwards the lounge routes and nothing more', () => {
  it('allows each lounge route with its own method', () => {
    for (const [path, method] of [
      ['v1/lounge/zones', 'GET'],
      ['v1/lounge/zones/salon/enter', 'POST'],
      ['v1/lounge/zones/salon/renew', 'POST'],
      ['v1/lounge/zones/salon/leave', 'POST'],
      ['v1/lounge/zones/salon/say', 'POST'],
      ['v1/lounge/zones/salon/people', 'GET'],
      ['v1/lounge/zones/salon/tables', 'GET'],
      ['v1/lounge/zones/salon/kick', 'POST'],
      ['v1/lounge/zones/salon/bans', 'POST'],
      ['v1/lounge/zones/salon/bans', 'GET'],
      [`v1/lounge/zones/salon/bans/${person}`, 'DELETE'],
      ['v1/lounge/blocks', 'GET'],
      ['v1/lounge/blocks', 'POST'],
      [`v1/lounge/blocks/${person}`, 'DELETE'],
      ['v1/lounge/reports', 'POST'],
      ['v1/lounge/reports', 'GET'],
      [`v1/rooms/${room}/listing`, 'POST'],
      [`v1/rooms/${room}/bans`, 'GET'],
      [`v1/rooms/${room}/bans/${person}`, 'DELETE'],
      [`v1/rooms/${room}/members/${person}`, 'DELETE'],
    ] as const)
      expect(isBackendRoute(path, method), `${method} ${path}`).toBe(true);
  });

  it('refuses other methods, odd zone names and malformed ids', () => {
    for (const [path, method] of [
      ['v1/lounge/zones', 'POST'],
      ['v1/lounge/zones/salon/say', 'GET'],
      ['v1/lounge/zones/../enter', 'POST'],
      ['v1/lounge/zones/Salon1/enter', 'POST'],
      ['v1/lounge/reports', 'DELETE'],
      ['v1/lounge/zones/salon/bans/someone', 'DELETE'],
      [`v1/lounge/zones/salon/bans/${person}`, 'GET'],
      [`v1/rooms/${room}/bans`, 'POST'],
      [`v1/rooms/${room}/listing`, 'GET'],
    ] as const)
      expect(isBackendRoute(path, method), `${method} ${path}`).toBe(false);
    expect(roomMemberRoute.test(`v1/rooms/${room}/members/bot:${'a'.repeat(32)}`)).toBe(true);
  });
});
