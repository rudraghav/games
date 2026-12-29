import { describe, expect, it } from 'vitest';
import { mapParty } from '@games/api-client/house-party';
import type { components } from '@games/api-client/wire';
import { destinations, partyPath, partyPlaces } from '@/shared/lounge-path';
import { isBackendRoute } from '@/lib/backend-routes';
import {
  byObject,
  goToObject,
  meet,
  partyWorld,
  tableSignal,
  position,
  Visit,
  words,
} from '@/features/lounge/world/model/party-visit';
import { places } from '@/features/lounge/world/model/destinations';
import { isFree } from '@/features/lounge/world/model/navigation';

type View = components['schemas']['PartyView'];
const id = 'b84b8427-86af-47c8-99ee-a9eaa3d79405';
const other = 'e791f921-b979-4abc-ad30-16c4528d6347';
const guest = {
  id,
  name: 'Mira',
  avatar: 1,
  frame: null,
  x: 2.2,
  z: 0.5,
  held: null,
  cue: null,
  cue_id: null,
  cue_for_you: false,
};
const host = { ...guest, id: other, name: 'Ravi', x: 1.9, z: 1.6 };
const snapshot: View = {
  zone: 'garden',
  owner_id: other,
  revision: 4,
  people: [guest, host],
  voice_available: false,
  runs_available: false,
  voice_peers: null,
};

describe('private party admission and rendering boundary', () => {
  it('admits only the expected party verbs in the proxy', () => {
    const route = 'v1/rooms/' + id + '/party';
    expect(partyPath(id)).toBe('/party/' + id);
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(isBackendRoute(route, method)).toBe(method === 'PUT');
      expect(isBackendRoute(route + '/pulse', method)).toBe(method === 'POST');
      expect(isBackendRoute(route + '/people', method)).toBe(false);
      expect(isBackendRoute('v1/rooms/personal/party/pulse', method)).toBe(false);
    }
  });
  it('drops extra fields, rejects duplicates and bounds coordinates', () => {
    const unexpected = { ...snapshot, extra: 1, people: [{ ...guest, extra: 3 }] };
    const result = mapParty(unexpected);
    expect(result).not.toHaveProperty('extra');
    expect(result.people[0]).not.toHaveProperty('extra');
    expect(() => mapParty({ ...snapshot, people: [guest, guest] })).toThrow();
    for (const x of [Infinity, NaN, -18.1, 19])
      expect(() => mapParty({ ...snapshot, people: [{ ...guest, x }] })).toThrow();
    expect(
      mapParty({ ...snapshot, people: [{ ...guest, cue: 'gather', cue_id: 'x' }] }).people[0].cue,
    ).toBe(null);
  });
  it('keeps the older directory and new private room controls on the same places', () => {
    expect(partyPlaces.map((p) => p.id)).toEqual([...destinations]);
    for (const p of partyPlaces) expect(places[p.id].name).toBe(p.name);
  });
  it.each(destinations)('arrives and gathers around a reachable object in %s', (zone) => {
    const starts = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const world = partyWorld(zone, guest, i);
      const start = position(world, zone, null);
      expect(isFree(world.zone, start)).toBe(true);
      if (i < 5) {
        expect(byObject(zone, world)).toBe(true);
        starts.add(start.x + ',' + start.z);
      }
      world.walkTo({ x: 15, z: 1 }, true);
      expect(byObject(zone, world)).toBe(false);
      goToObject(zone, world, true);
      expect(byObject(zone, world)).toBe(true);
      expect(words('landmark', zone)).toBe(places[zone].token);
    }
    expect(starts.size).toBe(5);
  });
  it('delivers an invitation once without moving the recipient and forgets departures', () => {
    const world = partyWorld('garden', guest, 0);
    const visit = new Visit(world, 'garden');
    const before = { ...world.position };
    const next = mapParty({
      ...snapshot,
      people: [guest, { ...host, cue: 'gather', cue_id: 'first', x: 13 }],
    });
    expect(visit.accept(next, 200)).toHaveLength(1);
    expect(visit.accept(next, 1700)).toHaveLength(0);
    expect(world.position).toEqual(before);
    expect(world.shown(other)).toBe(true);
    meet(world, next.people[1], true);
    expect(Math.hypot(world.position.x - 13, world.position.z - host.z)).toBeLessThan(1.6);
    visit.accept({ ...next, people: [next.people[0]] }, 2800);
    expect(world.shown(other)).toBe(false);
    expect(world.bubbles.has(other)).toBe(false);
    expect(world.server.size).toBe(0);
  });
  it('limits signals to the visit and retains no game data on a heartbeat', () => {
    const world = partyWorld('garden', guest, 0);
    const visit = new Visit(world, 'garden');
    const event = mapParty({
      ...snapshot,
      people: [guest, { ...host, cue: 'landmark', cue_id: '1' }],
    });
    expect(() => visit.accept({ ...event, zone: 'stars' }, 0)).toThrow();
    expect(() => visit.accept({ ...event, people: [event.people[1]] }, 0)).toThrow();
    expect(visit.accept(event, 100)[0].name).toBe('Ravi');
    expect(world.landmarkActive(100)).toBe(true);
    expect(visit.accept(event, 3200)).toHaveLength(0);
    expect(world.landmarkActive(6200)).toBe(false);
    expect(Object.keys(position(world, 'garden', 'wave')).sort()).toEqual([
      'cue',
      'held',
      'x',
      'z',
      'zone',
    ]);
  });
});

it('tells party guests when to return to the game without sending any hand data', () => {
  expect(tableSignal('lobby', null, false)).toBe('Your game');
  expect(tableSignal('finished', 2, false)).toBe('Starting soon');
  expect(tableSignal('playing', null, false)).toBe('Game in progress');
  expect(tableSignal('playing', null, true)).toBe('Your turn');
  expect(tableSignal('finished', null, false)).toBe('Round finished');
});
