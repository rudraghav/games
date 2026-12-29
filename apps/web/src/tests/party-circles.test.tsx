import { describe, expect, it, vi } from 'vitest';
import { mapPartyCircle, mapParty } from '@games/api-client/house-party';
import type { components } from '@games/api-client/wire';
import { isBackendRoute } from '@/lib/backend-routes';
import { CircleSession } from '@/features/lounge/world/model/party-circles';

const self = 'b84b8427-86af-47c8-99ee-a9eaa3d79405';
const peer = 'e791f921-b979-4abc-ad30-16c4528d6347';
const third = '926ebe68-c995-4b0b-a154-663551987070';
const group = '26b186f1-f546-4976-93e0-98c433cc7425';
const event = '7e9358f6-19f9-4424-b8a3-c4b1c7fbe759';
const note = { id: event, user_id: peer, text: 'Meet in the garden?' };
const empty = {
  id: null,
  host_id: null,
  member_ids: [],
  offer: null,
  notes: [],
  pending_id: null,
  open: false,
};
const active = { ...empty, id: group, host_id: self, member_ids: [self, peer], notes: [note] };
const offer = { ...empty, offer: { id: event, host_id: peer, member_ids: [peer] } };
const roster = mapPartyCircle(active);
const floor: components['schemas']['PartyView'] = {
  zone: 'garden',
  owner_id: self,
  revision: 1,
  voice_available: false,
  runs_available: false,
  voice_peers: null,
  people: [self, peer, third].map((id) => ({
    id,
    name: id.slice(0, 4),
    avatar: 1,
    frame: null,
    x: 0,
    z: 0,
    held: null,
    cue: null,
    cue_id: null,
    cue_for_you: false,
  })),
};

describe('Conversation boundaries', () => {
  it('only admits POST to the exact private endpoint', () => {
    const route = 'v1/rooms/' + group + '/party/circle';
    expect(isBackendRoute(route, 'POST')).toBe(true);
    for (const verb of ['PUT', 'GET', 'PATCH', 'DELETE'])
      expect(isBackendRoute(route, verb)).toBe(false);
    for (const suffix of ['/', '/' + self, '/notes'])
      expect(isBackendRoute(route + suffix, 'POST')).toBe(false);
  });
  it('removes unexpected keys, tolerates a previous server and rejects unrelated senders', () => {
    expect(mapParty(floor).circle).toBeNull();
    const input = { ...active, grant: 'extra', notes: [{ ...note, extra: true }] };
    expect(mapParty({ ...floor, circle: input }).circle).toEqual(roster);
    for (const bad of [
      { ...empty, notes: [note] },
      { ...active, notes: [{ ...note, user_id: third }] },
      { ...active, member_ids: [peer, self] },
      { ...active, member_ids: [self, peer, peer] },
      { ...active, notes: [note, note] },
      { ...active, pending_id: peer },
      { ...active, offer: offer.offer },
      { ...empty, offer: { ...offer.offer, member_ids: [] } },
    ])
      expect(() => mapPartyCircle(bad)).toThrow('Invalid');
    expect(() => mapParty({ ...floor, people: [floor.people[0]], circle: active })).toThrow();
    expect(() =>
      mapParty({
        ...floor,
        circle: active,
        voice_available: true,
        voice_peers: [{ user_id: third, voice_id: event }],
      }),
    ).toThrow();
  });
  it('keeps your voice when an open circle gains a member, and stops it when the door shuts', () => {
    const stop = vi.fn();
    const store = new CircleSession(self, async () => roster, stop);
    const open = { ...roster, open: true };
    store.accept(open, store.ticket, 10, 20);
    expect(stop).not.toHaveBeenCalled();
    store.accept({ ...open, memberIds: [self, peer, third], id: third }, store.ticket, 30, 40);
    expect(stop).not.toHaveBeenCalled();
    store.accept({ ...open, open: false, id: event }, store.ticket, 50, 60);
    expect(stop).toHaveBeenCalledOnce();
  });
  it('does not echo personal content when message validation fails', () => {
    const secret = 'not for logs';
    expect(() =>
      mapPartyCircle({ ...active, notes: [{ ...note, text: secret.repeat(20) }] }),
    ).toThrow(/^Invalid conversation\.$/);
  });
  it('drops messages from an older audience and requires explicit acceptance', async () => {
    const api = vi.fn(async () => roster);
    const stop = vi.fn();
    const state = new CircleSession(self, api, stop);
    const invite = mapPartyCircle(offer);
    const before = state.ticket;
    const at = performance.now();
    state.accept(invite, before, at, at);
    expect(stop).not.toHaveBeenCalled();
    expect(api).not.toHaveBeenCalled();
    await state.act({ action: 'accept', offerId: event }, invite);
    expect(stop).toHaveBeenCalled();
    expect(state.snapshot().circle).toEqual(roster);
    state.accept(invite, before, at, at + 100);
    expect(state.snapshot().circle?.id).toBe(group);
    expect(state.snapshot().unread).toBe(true);
    state.read();
    state.accept(roster, state.ticket, at + 101, at + 105);
    expect(state.snapshot().unread).toBe(false);
    state.accept({ ...roster, id: third, notes: [] }, state.ticket, at + 111, at + 125);
    expect(state.snapshot().circle?.notes).toEqual([]);
    await expect(state.act({ action: 'send', text: 'Older audience' }, roster)).rejects.toThrow();
    expect(api).toHaveBeenCalledOnce();
  });
  it('prevents stale writes and clears private content on hiding even during a send', async () => {
    const pending = Promise.withResolvers<typeof roster>();
    const api = vi.fn(() => pending.promise);
    const stop = vi.fn();
    const store = new CircleSession(self, api, stop);
    const at = performance.now();
    store.accept(roster, store.ticket, at, at);
    const task = store.act({ action: 'send', text: 'One message' }, roster);
    await expect(store.act({ action: 'send', text: 'Second' }, roster)).rejects.toThrow();
    const ticket = store.ticket;
    store.clear();
    pending.resolve(roster);
    await expect(task).rejects.toThrow();
    store.accept(roster, ticket, at, at + 20);
    expect(store.snapshot()).toEqual({ circle: null, unread: false });
    expect(stop).toHaveBeenCalledOnce();
  });
  it('refuses a foreign thread, treats silence as expiry and never opts back into audio', () => {
    const stop = vi.fn();
    const store = new CircleSession(self, async () => roster, stop);
    store.accept({ ...roster, memberIds: [peer, third] }, store.ticket, 10, 20);
    expect(store.snapshot().circle).toBeNull();
    store.accept(roster, store.ticket, 10, 20);
    store.expire(5510);
    expect(store.snapshot().circle).toBeNull();
    expect(stop).toHaveBeenCalledOnce();
    store.accept(roster, store.ticket, 6000, 12000);
    expect(store.snapshot().circle).toBeNull();
  });
});
