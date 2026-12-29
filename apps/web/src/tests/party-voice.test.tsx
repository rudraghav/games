import { afterEach, describe, expect, it, vi } from 'vitest';
import { mapParty, mapPartyVoice } from '@games/api-client/house-party';
import type { Party, PartyVoiceGrant } from '@games/api-client';
import { isBackendRoute } from '@/lib/backend-routes';
import { layoutFor } from '@/features/lounge/world/model/destinations';
import { PartyVoiceSession } from '@/features/lounge/world/model/party-voice';
import {
  connectPartyVoice,
  type VoiceTransport,
} from '@/features/lounge/world/model/party-voice-transport';

vi.mock('@/features/lounge/world/model/party-voice-transport', () => ({
  connectPartyVoice: vi.fn(),
}));

const selfId = 'cca6a440-df4c-420e-83a1-dc551751397c';
const other = 'fb33413f-6f60-46a8-b7c2-1b0c0d22c263';
const ownVoice = 'b380eb72-3f38-4ad6-ab26-1cd07033c767';
const nearbyVoice = 'b4333998-fd64-4950-8104-323f9d59246c';
const self = {
  id: selfId,
  x: 0,
  z: 0,
  avatar: 1,
  frame: null,
  held: null,
  cue: null,
  cue_id: null,
  cue_for_you: false,
  name: 'Dev',
};
const guest = { ...self, id: other, x: 2, name: 'Mira' };
const peer = { user_id: other, voice_id: nearbyVoice };
const wire = {
  zone: 'garden' as const,
  owner_id: selfId,
  revision: 2,
  people: [self, guest],
  voice_available: true,
  runs_available: false,
  voice_peers: [peer],
};
const grant = mapPartyVoice({
  url: 'wss://test.livekit.cloud',
  token: 'test-only',
  voice_id: ownVoice,
  camera: true,
});
const party = mapParty(wire);

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

function fixture() {
  vi.useFakeTimers({ now: 1000 });
  const world = { selfId, position: { x: 0, z: 0 }, yaw: 0, zone: layoutFor('garden') };
  const door = { join: vi.fn(async () => grant), leave: vi.fn(async () => {}) };
  const transport = {
    setPeers: vi.fn(),
    close: vi.fn(),
    publish: vi.fn(async () => {}),
    resumeAudio: vi.fn(async () => {}),
    showCamera: vi.fn(async () => {}),
    hideCamera: vi.fn(),
  } satisfies VoiceTransport;
  vi.mocked(connectPartyVoice).mockResolvedValue(transport);
  const session = new PartyVoiceSession(world, door);
  const pulse = (data: Party = party, id: string = ownVoice) =>
    session.accept(data, id, Date.now());
  const track = { enabled: false, stop: vi.fn() };
  return { session, pulse, track, world, door, transport };
}

async function connected(headphones = false) {
  const f = fixture();
  await f.session.join(null, headphones);
  f.pulse();
  await vi.dynamicImportSettled();
  expect(f.session.snapshot().status).toBe('live');
  return { ...f, options: vi.mocked(connectPartyVoice).mock.calls[0][0] };
}

describe('party voice API boundary', () => {
  it('accepts only the two authenticated POST paths', () => {
    for (const endpoint of ['voice', 'voice/leave']) {
      const path = 'v1/rooms/' + selfId + '/party/' + endpoint;
      for (const verb of ['POST', 'GET', 'PUT', 'PATCH', 'DELETE'])
        expect(isBackendRoute(path, verb)).toBe(verb === 'POST');
      expect(isBackendRoute(path + '/else', 'POST')).toBe(false);
    }
  });
  it('lets the browser ask for a question round and a keepsake, and nothing beside them', () => {
    const path = 'v1/rooms/' + selfId + '/party/';
    for (const verb of ['POST', 'GET', 'PUT', 'PATCH', 'DELETE']) {
      expect(isBackendRoute(path + 'question', verb)).toBe(verb === 'POST');
      expect(isBackendRoute(path + 'keepsake', verb)).toBe(verb === 'GET');
    }
    expect(isBackendRoute(path + 'question/answers', 'POST')).toBe(false);
    expect(isBackendRoute(path + 'keepsake/' + other, 'GET')).toBe(false);
  });
  it('rejects a non-cloud grant without returning the credential in the error', () => {
    for (const url of [
      'https://test.livekit.cloud',
      'wss://test.livekit.cloud@bad.example',
      'wss://test.livekit.cloud.bad.example',
      'wss://test.livekit.cloud/?secret',
    ]) {
      expect(() => mapPartyVoice({ ...grant, voice_id: ownVoice, url })).toThrow(
        /^Voice is unavailable\.$/,
      );
    }
  });
  it('keeps the voice table separate from map guests and rejects ambiguous grants', () => {
    expect(party.people[1]).not.toHaveProperty('voiceId');
    expect(party.voicePeers).toEqual([{ userId: other, voiceId: nearbyVoice }]);
    expect(() => mapParty({ ...wire, voice_available: false })).toThrow();
    expect(() => mapParty({ ...wire, people: [self] })).toThrow();
    expect(() => mapParty({ ...wire, voice_peers: [peer, peer] })).toThrow();
    expect(() =>
      mapParty({ ...wire, voice_peers: [peer, { ...peer, user_id: selfId }] }),
    ).toThrow();
    expect(() =>
      mapParty({ ...wire, voice_peers: [peer, { ...peer, voice_id: ownVoice }] }),
    ).toThrow();
  });
});

describe('one consent per visit', () => {
  it('never connects on a passive visit, a pre-join response or an old tab’s response', async () => {
    const { session, door, pulse } = fixture();
    pulse();
    expect(door.join).not.toHaveBeenCalled();
    await Promise.all([session.join(), session.join()]);
    expect(door.join).toHaveBeenCalledOnce();
    expect(session.voiceId).toBe(ownVoice);
    session.accept({ ...party, voicePeers: null }, undefined, Date.now());
    pulse(party, nearbyVoice);
    expect(session.snapshot().status).toBe('joining');
    expect(connectPartyVoice).not.toHaveBeenCalled();
    pulse();
    await vi.dynamicImportSettled();
    expect(connectPartyVoice).toHaveBeenCalledOnce();
    session.leave();
  });
  it('changes volume with local walking and requires a fresh pulse to restore access', async () => {
    const { session, transport, world, pulse, options } = await connected();
    const latest = () => transport.setPeers.mock.lastCall?.[0];
    expect(latest()[0].level).toBeCloseTo(1 - 4 / 49);
    expect(latest()[0]).not.toHaveProperty('pan');
    options.onSpeakers([other]);
    expect(session.snapshot().peers[0].speaking).toBe(true);
    world.position.x = -4;
    session.mix();
    expect(latest()[0].level).toBeCloseTo(1 - 36 / 49);
    world.position.x = -5;
    session.mix();
    expect(latest()).toEqual([]);
    expect(session.snapshot().peers).toEqual([]);
    world.position.x = 0;
    session.mix();
    expect(latest()).toEqual([]);
    pulse();
    expect(latest()[0].voiceId).toBe(nearbyVoice);
    pulse({ ...party, voicePeers: [] });
    expect(latest()).toEqual([]);
    expect(session.snapshot().status).toBe('live');
    session.leave();
  });
  it('stops at a wall in the house, and starts again beyond it', async () => {
    const f = await connected();
    f.world.zone = layoutFor('frat');
    // Mira stands two units away, on the other side of the billiards room wall.
    f.pulse({
      ...party,
      people: party.people.map((p) => (p.id === other ? { ...p, x: -4, z: 8 } : p)),
    });
    const latest = () => f.transport.setPeers.mock.lastCall![0];
    f.world.position = { x: -2, z: 8 };
    f.session.mix();
    expect(latest()).toEqual([]);
    f.world.position = { x: -4, z: 9.5 };
    f.pulse({
      ...party,
      people: party.people.map((p) => (p.id === other ? { ...p, x: -4, z: 8 } : p)),
    });
    expect(latest()).toHaveLength(1);
    f.session.leave();
  });

  it('tracks movement and camera turns without resending a static mix', async () => {
    const { session, transport, world, pulse } = await connected(true);
    const latest = () => transport.setPeers.mock.lastCall?.[0][0];
    expect(latest().pan).toBeCloseTo(0.8);
    const sent = transport.setPeers.mock.calls.length;
    for (let i = 0; i < 60; i++) session.mix();
    expect(transport.setPeers).toHaveBeenCalledTimes(sent);
    world.yaw = Math.PI / 2;
    session.mix();
    expect(latest().pan).toBeCloseTo(0);
    world.position.z = -2;
    session.mix();
    expect(latest().pan).toBeCloseTo(-0.8 / Math.sqrt(2));
    expect(latest().level).toBeCloseTo(1 - 8 / 49);
    pulse(mapParty({ ...wire, people: [self, { ...guest, z: -4 }] }));
    expect(latest().pan).toBeCloseTo(0.8 / Math.sqrt(2));
    // Even an unmoving listener must drop an expired speaker.
    vi.setSystemTime(Date.now() + 4500);
    session.mix();
    expect(session.snapshot().status).toBe('error');
    expect(transport.close).toHaveBeenCalledOnce();
  });
  it('resets the headphone choice on leaving, without changing the server grant', async () => {
    const { session, world, transport, door, pulse } = await connected(true);
    expect(transport.setPeers.mock.lastCall?.[0][0].pan).toBeDefined();
    session.leave();
    await session.join();
    pulse();
    await vi.dynamicImportSettled();
    expect(door.join).toHaveBeenLastCalledWith(expect.any(AbortSignal), null);
    expect(transport.setPeers.mock.lastCall?.[0][0]).not.toHaveProperty('pan');
    const before = transport.setPeers.mock.calls.length;
    world.yaw = Math.PI;
    session.mix();
    expect(transport.setPeers.mock.calls.length).toBe(before);
    session.leave();
  });
  it('keeps a guest muted over a provider identity change and retries blocked audio', async () => {
    const { session, transport, pulse, options } = await connected();
    session.toggleMute(other);
    options.onSpeakers([other]);
    const replacement = { userId: other, voiceId: 'e046c832-4a95-4a72-8c3f-4575b105c110' };
    pulse({ ...party, voicePeers: [replacement] });
    expect(transport.setPeers).toHaveBeenLastCalledWith([
      expect.objectContaining({ ...replacement, muted: true }),
    ]);
    expect(session.snapshot().peers[0]).toMatchObject({ speaking: false, muted: true });
    options.onPlaybackBlocked(true);
    expect(session.snapshot().playbackBlocked).toBe(true);
    await session.resumeAudio();
    expect(transport.resumeAudio).toHaveBeenCalledOnce();
    session.leave();
    options.onPlaybackBlocked(true);
    expect(session.snapshot().playbackBlocked).toBe(false);
  });
  it.each(['disconnected', 'offline', 'expired', 'revoked', 'delayed', 'hidden', 'eligibility'])(
    'cuts a live mic on %s',
    async (reason) => {
      const { session, options, track, pulse, door, transport } = await connected();
      await session.publish(track as unknown as MediaStreamTrack);
      track.enabled = true;
      session.onTalking(true);
      if (reason === 'disconnected') options.onDisconnect();
      if (reason === 'offline') session.interrupt();
      if (reason === 'expired') vi.advanceTimersByTime(4501);
      if (reason === 'revoked') pulse({ ...party, voicePeers: null });
      if (reason === 'delayed') session.accept(party, ownVoice, Date.now() - 4501);
      if (reason === 'hidden') session.leave();
      if (reason === 'eligibility') pulse({ ...party, voiceAvailable: false, voicePeers: null });
      expect(session.voiceId).toBeUndefined();
      expect(session.snapshot()).toMatchObject({ talking: false, peers: [] });
      expect(track.enabled).toBe(false);
      expect(track.stop).toHaveBeenCalled();
      expect(transport.close).toHaveBeenCalledOnce();
      expect(options.signal.aborted).toBe(true);
      expect(door.leave).toHaveBeenCalledWith(ownVoice);
      pulse();
      expect(connectPartyVoice).toHaveBeenCalledOnce();
    },
  );
  it('discards late grants and closes a connection that resolves after leave', async () => {
    const { session, door, transport, pulse } = fixture();
    const pending = Promise.withResolvers<PartyVoiceGrant>();
    door.join.mockReturnValueOnce(pending.promise);
    const joining = session.join();
    session.leave();
    pending.resolve(grant);
    await joining;
    expect(door.leave).toHaveBeenCalledOnce();
    expect(connectPartyVoice).not.toHaveBeenCalled();
    const opening = Promise.withResolvers<VoiceTransport>();
    vi.mocked(connectPartyVoice).mockReturnValueOnce(opening.promise);
    await session.join();
    pulse();
    await vi.dynamicImportSettled();
    session.leave();
    opening.resolve(transport);
    await opening.promise;
    expect(transport.close).toHaveBeenCalledOnce();
    expect(session.snapshot().status).toBe('idle');
  });
  it('does not surface provider errors and accepts explicit retry', async () => {
    const { session, door, pulse } = fixture();
    door.join.mockRejectedValueOnce(new Error('opaque credential'));
    await session.join();
    expect(session.snapshot().error).not.toContain('opaque');
    vi.mocked(connectPartyVoice).mockRejectedValueOnce(new Error('provider detail'));
    await session.join();
    pulse();
    await vi.dynamicImportSettled();
    expect(session.snapshot().status).toBe('error');
    expect(session.snapshot().error).not.toContain('provider');
    session.leave();
  });
});

describe('consent follows a single private circle roster', () => {
  const circleId = '53632f8d-c55c-4153-90f2-fe7a04763815';
  const visitor = { ...party.people[1], id: '3644a924-15ea-411f-bfb7-601101e98b70', name: 'Tara' };
  const circle = {
    id: circleId,
    hostId: selfId,
    memberIds: [selfId, other],
    pendingId: null,
    open: false,
    offer: null,
    notes: [],
  };
  const inCircle = { ...party, circle, people: [...party.people, visitor] };
  const stranger = { userId: visitor.id, voiceId: '1760d2a0-d71c-4ada-aead-e4cd10df59b4' };

  it('uses the chosen circle, keeps mute at any distance and revokes a departed listener', async () => {
    const { session, door, world, transport, pulse } = fixture();
    await session.join(circleId);
    expect(door.join).toHaveBeenCalledWith(expect.any(AbortSignal), circleId);
    world.position.x = -16;
    pulse(inCircle);
    await vi.dynamicImportSettled();
    expect(session.snapshot().status).toBe('live');
    expect(transport.setPeers).toHaveBeenLastCalledWith([
      { userId: other, voiceId: nearbyVoice, level: 1, muted: false, hidden: false },
    ]);
    session.toggleMute(other);
    world.position.x = 17;
    session.mix();
    expect(transport.setPeers).toHaveBeenLastCalledWith([
      { userId: other, voiceId: nearbyVoice, level: 1, muted: true, hidden: false },
    ]);
    pulse({ ...inCircle, voicePeers: [] });
    expect(transport.setPeers).toHaveBeenLastCalledWith([]);
    expect(session.snapshot().status).toBe('live');
    session.leave();
  });

  it('keeps talking on the floor when you join an open circle, and stops when it closes', async () => {
    const { session, pulse, transport, door } = await connected();
    const open = { ...inCircle, circle: { ...circle, open: true } };
    pulse(open);
    expect(session.snapshot().status).toBe('live');
    expect(transport.close).not.toHaveBeenCalled();
    // Closing the door changes who can hear you, so your voice waits for you to ask again.
    pulse(inCircle);
    expect(transport.close).toHaveBeenCalledOnce();
    expect(door.join).toHaveBeenCalledOnce();
    expect(session.voiceId).toBeUndefined();
  });

  it('stops a floor mic when a circle opens and never rejoins without consent', async () => {
    const { session, pulse, track, transport, door } = await connected();
    await session.publish(track as unknown as MediaStreamTrack);
    track.enabled = true;
    pulse(inCircle);
    expect(track.enabled).toBe(false);
    expect(track.stop).toHaveBeenCalled();
    expect(transport.close).toHaveBeenCalledOnce();
    expect(door.leave).toHaveBeenCalledWith(ownVoice);
    pulse();
    pulse(inCircle);
    expect(door.join).toHaveBeenCalledOnce();
    expect(session.voiceId).toBeUndefined();
  });

  it.each([
    ['the floor', party],
    ['another circle', { ...inCircle, circle: { ...circle, id: visitor.id } }],
    [
      'a changed roster under the old ID',
      { ...inCircle, circle: { ...circle, memberIds: [selfId, other, visitor.id] } },
    ],
    ['a member missing from the floor', { ...inCircle, people: [party.people[0], visitor] }],
    [
      'a missing local member',
      { ...inCircle, circle: { ...circle, memberIds: [other, visitor.id] } },
    ],
    ['a bystander mixed into voice', { ...inCircle, voicePeers: [...party.voicePeers!, stranger] }],
  ] satisfies [string, Party][])(
    'disconnects a live circle mic before routing to %s',
    async (_, wrong) => {
      const { session, door, pulse, track, transport } = fixture();
      await session.join(circleId);
      pulse(inCircle);
      await vi.dynamicImportSettled();
      await session.publish(track as unknown as MediaStreamTrack);
      track.enabled = true;
      session.onTalking(true);
      transport.setPeers.mockClear();
      pulse(wrong);
      expect(session.snapshot()).toMatchObject({ status: 'error', talking: false, peers: [] });
      expect(track.enabled).toBe(false);
      expect(track.stop).toHaveBeenCalled();
      expect(transport.setPeers).not.toHaveBeenCalled();
      expect(transport.close).toHaveBeenCalledOnce();
      expect(door.leave).toHaveBeenCalledWith(ownVoice);
      pulse(inCircle);
      expect(connectPartyVoice).toHaveBeenCalledOnce();
    },
  );

  it('refuses a mixed audience before opening the relay', async () => {
    const { session, pulse, door } = fixture();
    await session.join(circleId);
    pulse({ ...inCircle, voicePeers: [stranger] });
    await vi.dynamicImportSettled();
    expect(connectPartyVoice).not.toHaveBeenCalled();
    expect(door.leave).toHaveBeenCalledWith(ownVoice);
    expect(session.snapshot().status).toBe('error');
  });

  it('discards a pending grant if the circle ends during join', async () => {
    const { session, door, pulse } = fixture();
    const pending = Promise.withResolvers<PartyVoiceGrant>();
    door.join.mockReturnValueOnce(pending.promise);
    const joining = session.join(circleId);
    pulse();
    pending.resolve(grant);
    await joining;
    expect(door.leave).toHaveBeenCalledWith(ownVoice);
    expect(connectPartyVoice).not.toHaveBeenCalled();
    expect(session.voiceId).toBeUndefined();
  });
});

describe('a camera belongs to one voice visit', () => {
  const picture = () => {
    const track = { stop: vi.fn() };
    const stream = { getVideoTracks: () => [track], getTracks: () => [track] };
    return { track, stream: stream as unknown as MediaStream };
  };

  it('shows your own face, then stops the device when voice ends for any reason', async () => {
    for (const finish of ['leave', 'interrupt', 'circle'] as const) {
      const { session, transport, pulse } = await connected();
      const { track, stream } = picture();
      await session.showCamera(stream);
      expect(transport.showCamera).toHaveBeenCalledWith(track);
      expect(session.snapshot().faces.get(selfId)).toBe(stream);
      if (finish === 'circle')
        pulse({
          ...party,
          circle: { id: 'c', memberIds: [selfId, other] },
        } as unknown as Party);
      else session[finish]();
      expect(track.stop).toHaveBeenCalled();
      expect(session.snapshot().faces.size).toBe(0);
      expect(session.snapshot().cameraAvailable).toBe(false);
      vi.useRealTimers();
      vi.mocked(connectPartyVoice).mockClear();
    }
  });

  it('refuses a camera when the server only allows a microphone, or nobody joined voice', async () => {
    const { track, stream } = picture();
    const { session, door, pulse, transport } = fixture();
    await expect(session.showCamera(stream)).rejects.toThrow();
    door.join.mockResolvedValueOnce({ ...grant, camera: false });
    await session.join();
    pulse();
    await vi.dynamicImportSettled();
    expect(session.snapshot()).toMatchObject({ status: 'live', cameraAvailable: false });
    await expect(session.showCamera(stream)).rejects.toThrow();
    expect(track.stop).toHaveBeenCalledTimes(2);
    expect(transport.showCamera).not.toHaveBeenCalled();
    session.leave();
  });

  it('hides one friend’s camera without muting them', async () => {
    const { session, transport, options } = await connected();
    options.onFaces(new Map([[other, picture().stream]]));
    expect(session.snapshot().peers[0]).toMatchObject({ camera: 'on', muted: false });
    session.toggleCamera(other);
    expect(transport.setPeers.mock.lastCall?.[0][0]).toMatchObject({ hidden: true, muted: false });
    expect(session.snapshot().peers[0].camera).toBe('hidden');
    session.toggleCamera(other);
    expect(transport.setPeers.mock.lastCall?.[0][0]).toMatchObject({ hidden: false });
    session.leave();
  });
});
