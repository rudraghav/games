import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadLiveKit } from './livekit-loader';
import { connectPartyVoice, type LiveKitSdk } from './party-voice-transport';

vi.mock('./livekit-loader', () => ({ loadLiveKit: vi.fn() }));

const alice = { userId: 'alice', voiceId: 'opaque-a', level: 0.25, muted: false };
const bob = { userId: 'bob', voiceId: 'opaque-b', level: 0.9, muted: false };
const permission = (peer: typeof alice) => ({ participantIdentity: peer.voiceId, allowAll: true });
const remoteTrack = () => ({ attach: vi.fn(), detach: vi.fn() });
const publication = (source = 'microphone', kind = 'audio') => ({
  source,
  kind,
  track: remoteTrack(),
  setSubscribed: vi.fn(),
});
function participant(identity: string, ...tracks: ReturnType<typeof publication>[]) {
  return { identity, trackPublications: new Map(tracks.map((pub, i) => [String(i), pub])) };
}
function microphone() {
  const track = {
    kind: 'audio',
    enabled: false,
    readyState: 'live',
    stop: vi.fn(() => {
      track.readyState = 'ended';
    }),
  };
  return track as unknown as MediaStreamTrack;
}

class LocalMic {
  constructor(readonly mediaStreamTrack: MediaStreamTrack) {
    queueMicrotask(() => {
      mediaStreamTrack.enabled = true;
    });
  }

  async mute() {
    this.mediaStreamTrack.enabled = false;
  }
  async unmute() {
    this.mediaStreamTrack.enabled = true;
  }
}

function setup() {
  const audio = vi.fn(() => ({
    volume: 1,
    muted: false,
    play: vi.fn(async () => {}),
    pause: vi.fn(),
    srcObject: {},
  }));
  vi.stubGlobal('document', { createElement: audio });
  const local = {
    setTrackSubscriptionPermissions: vi.fn(),
    publishTrack: vi.fn<(track: LocalMic) => Promise<void>>().mockResolvedValue(undefined),
    unpublishTrack: vi.fn(async () => {}),
  };
  const room = Object.assign(new EventEmitter(), {
    localParticipant: local,
    remoteParticipants: new Map<string, ReturnType<typeof participant>>(),
    connect: vi.fn(async () => {}),
    disconnect: vi.fn(async () => {}),
    canPlaybackAudio: true,
    startAudio: vi.fn(async () => {
      room.canPlaybackAudio = true;
    }),
  });
  const sdk = {
    Room: vi.fn(
      class {
        constructor() {
          return room;
        }
      },
    ),
    setLogLevel: vi.fn(),
    LocalAudioTrack: LocalMic,
  };
  vi.mocked(loadLiveKit).mockResolvedValue(sdk as unknown as LiveKitSdk);
  const controller = new AbortController();
  const options = {
    url: 'wss://example.invalid',
    token: 'fake',
    signal: controller.signal,
    onSpeakers: vi.fn(),
    onPlaybackBlocked: vi.fn(),
    onFaces: vi.fn(),
    onDisconnect: vi.fn(),
  };
  return { controller, options, room, local, audio, sdk, join: () => connectPartyVoice(options) };
}

function stereoFixture() {
  const f = setup();
  const mic = publication();
  Object.assign(mic.track, { mediaStreamTrack: microphone() });
  f.room.remoteParticipants.set(alice.voiceId, participant(alice.voiceId, mic));
  const node = () => ({ connect: vi.fn((next: unknown) => next), disconnect: vi.fn() });
  const param = () => ({ value: 0, setTargetAtTime: vi.fn() });
  const source = node();
  const gain = { ...node(), gain: param() };
  const pan = { ...node(), pan: param() };
  const context = {
    state: 'running',
    onstatechange: null as (() => void) | null,
    currentTime: 4,
    destination: node(),
    createMediaStreamSource: vi.fn(() => source),
    createGain: vi.fn(() => gain),
    createStereoPanner: vi.fn(() => pan),
    close: vi.fn(async () => {}),
    resume: vi.fn(async () => {
      context.state = 'running';
    }),
  };
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        return context;
      }
    },
  );
  vi.stubGlobal('MediaStream', class {});
  return { ...f, mic, source, gain, pan, context };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('private party voice transport', () => {
  it('smooths the stereo mix without changing grants, duplicating playback or recreating nodes', async () => {
    const { join, audio, mic, local, source, gain, pan, context } = stereoFixture();
    const voice = await join();
    voice.setPeers([{ ...alice, pan: -0.8 }]);
    const el = audio.mock.results[0].value;
    expect(el.muted).toBe(true);
    expect(el.play).toHaveBeenCalledOnce();
    expect(mic.track.attach).not.toHaveBeenCalled();
    expect(source.connect).toHaveBeenCalledWith(gain);
    expect(gain.connect).toHaveBeenCalledWith(pan);
    expect(pan.connect).toHaveBeenCalledWith(context.destination);
    expect(gain.gain.value).toBe(0.25);
    expect(pan).toMatchObject({ channelCountMode: 'explicit', channelCount: 1 });
    expect(pan.pan.value).toBe(-0.8);
    for (let i = 0; i < 10; i++) voice.setPeers([{ ...alice, level: 0.8, pan: 0.4 }]);
    expect(gain.gain.setTargetAtTime).toHaveBeenCalledExactlyOnceWith(0.8, 4, 0.025);
    expect(pan.pan.setTargetAtTime).toHaveBeenCalledExactlyOnceWith(0.4, 4, 0.025);
    expect(context.createMediaStreamSource).toHaveBeenCalledOnce();
    expect(mic.setSubscribed).toHaveBeenCalledOnce();
    expect(local.setTrackSubscriptionPermissions).toHaveBeenCalledOnce();
    await voice.resumeAudio();
    expect(el.muted).toBe(true);
    voice.setPeers([{ ...alice, pan: 0, muted: true }]);
    expect(mic.setSubscribed).toHaveBeenLastCalledWith(false);
    for (const node of [source, gain, pan]) expect(node.disconnect).toHaveBeenCalledOnce();
    expect(el.srcObject).toBeNull();
    expect(el.pause).toHaveBeenCalledOnce();
    voice.close();
    expect(context.close).toHaveBeenCalledOnce();
    expect(context.onstatechange).toBeNull();
  });

  it('shows the autoplay prompt if Web Audio suspends and ignores a late resume after abort', async () => {
    const { join, options, controller, context, pan } = stereoFixture();
    const voice = await join();
    voice.setPeers([{ ...alice, pan: 0.4 }]);
    context.state = 'suspended';
    context.onstatechange?.();
    expect(options.onPlaybackBlocked).toHaveBeenLastCalledWith(true);
    await voice.resumeAudio();
    expect(context.resume).toHaveBeenCalledOnce();
    expect(options.onPlaybackBlocked).toHaveBeenLastCalledWith(false);
    options.onPlaybackBlocked.mockClear();
    const resumed = voice.resumeAudio();
    controller.abort();
    await resumed;
    expect(options.onPlaybackBlocked).not.toHaveBeenCalled();
    expect(context.close).toHaveBeenCalledOnce();
    expect(pan.disconnect).toHaveBeenCalledOnce();
  });

  it('uses element volume alone when Web Audio cannot read the microphone stream', async () => {
    const { join, context, mic, audio } = stereoFixture();
    context.createMediaStreamSource.mockImplementationOnce(() => {
      throw new Error('unsupported');
    });
    const voice = await join();
    voice.setPeers([{ ...alice, pan: -0.6 }]);
    const el = audio.mock.results[0].value;
    expect(mic.track.attach).toHaveBeenCalledExactlyOnceWith(el);
    expect(el.muted).toBe(false);
    expect(el.volume).toBe(alice.level);
    expect(context.createGain).not.toHaveBeenCalled();
    voice.setPeers([]);
    expect(mic.track.detach).toHaveBeenCalledWith(el);
    voice.close();
  });

  it('denies all subscribers until a disabled mic is ready, then grants only the latest nearby identities', async () => {
    const { room, local, sdk, join } = setup();
    const voice = await join();
    expect(sdk.setLogLevel).toHaveBeenCalledWith('silent');
    expect(sdk.Room).toHaveBeenCalledWith(expect.objectContaining({ webAudioMix: false }));
    expect(room.connect).toHaveBeenCalledWith('wss://example.invalid', 'fake', {
      autoSubscribe: false,
    });
    const acl = local.setTrackSubscriptionPermissions;
    expect(acl).toHaveBeenCalledWith(false, []);
    voice.setPeers([alice]);
    const mic = microphone();
    const waiting = Promise.withResolvers<void>();
    const started = Promise.withResolvers<void>();
    local.publishTrack.mockImplementationOnce(async () => {
      started.resolve();
      await waiting.promise;
    });
    const publishing = voice.publish(mic);
    await started.promise;
    expect(mic.enabled).toBe(false);
    expect(local.publishTrack).toHaveBeenCalledWith(
      expect.objectContaining({ mediaStreamTrack: mic }),
      { source: 'microphone' },
    );
    voice.setPeers([bob, { ...alice, level: 0 }]);
    expect(acl).toHaveBeenCalledTimes(1);
    waiting.resolve();
    await publishing;
    expect(mic.enabled).toBe(false);
    expect(acl).toHaveBeenLastCalledWith(false, [permission(bob)]);
    voice.setPeers([{ ...bob, level: 0.3 }]);
    expect(acl).toHaveBeenCalledTimes(2);
    voice.setPeers([alice, bob]);
    expect(acl).toHaveBeenLastCalledWith(false, [permission(alice), permission(bob)]);
    voice.setPeers([{ ...alice, level: NaN }]);
    expect(acl).toHaveBeenLastCalledWith(false, []);
    voice.close();
  });

  it('subscribes only to an approved microphone, including tracks published before joining', async () => {
    const { room, join, options, audio } = setup();
    const mic = publication();
    const hidden = publication();
    const screen = publication('screen_share_audio');
    const video = publication('microphone', 'video');
    const a = participant(alice.voiceId, mic, screen, video);
    const b = participant(bob.voiceId, hidden);
    room.remoteParticipants.set(alice.voiceId, a);
    room.remoteParticipants.set(bob.voiceId, b);
    const voice = await join();
    expect(audio).not.toHaveBeenCalled();
    voice.setPeers([alice]);
    expect(mic.setSubscribed).toHaveBeenCalledWith(true);
    expect(audio).toHaveBeenCalledWith('audio');
    const el = audio.mock.results[0].value;
    expect(mic.track.attach).toHaveBeenCalledWith(el);
    expect(el.volume).toBe(alice.level);
    room.emit('trackSubscribed', hidden.track, hidden, b);
    expect(hidden.setSubscribed).toHaveBeenCalledWith(false);
    for (const other of [hidden, screen, video]) {
      expect(other.setSubscribed).not.toHaveBeenCalledWith(true);
      expect(other.track.attach).not.toHaveBeenCalled();
    }
    room.emit('activeSpeakersChanged', [a, b, { identity: 'local' }]);
    expect(options.onSpeakers).toHaveBeenLastCalledWith(['alice']);
    voice.setPeers([{ ...alice, level: 0.7 }]);
    expect(el.volume).toBe(0.7);
    expect(mic.setSubscribed).toHaveBeenCalledTimes(1);
    voice.setPeers([{ ...alice, muted: true }]);
    expect(mic.setSubscribed).toHaveBeenLastCalledWith(false);
    expect(mic.track.detach).toHaveBeenCalledWith(el);
    expect(el.pause).toHaveBeenCalledOnce();
    expect(el.muted).toBe(true);
    expect(el.srcObject).toBeNull();
    expect(options.onSpeakers).toHaveBeenLastCalledWith([]);
    room.emit('trackSubscribed', mic.track, mic, a); // A late delivery after mute.
    expect(audio).toHaveBeenCalledTimes(1);
    voice.close();
  });

  it('follows late publications, replacements, autoplay denial and walking away', async () => {
    const { room, options, join, audio } = setup();
    const voice = await join();
    voice.setPeers([alice]);
    const mic = publication();
    const a = participant(alice.voiceId, mic);
    room.remoteParticipants.set(alice.voiceId, a);
    room.emit('trackPublished', mic, a);
    expect(mic.setSubscribed).toHaveBeenCalledWith(true);
    const first = mic.track;
    mic.track = remoteTrack();
    room.emit('trackSubscribed', mic.track, mic, a);
    room.emit('trackUnsubscribed', first, mic, a);
    expect(first.detach).toHaveBeenCalledOnce();
    expect(mic.track.detach).not.toHaveBeenCalled();
    room.canPlaybackAudio = false;
    room.emit('audioPlaybackChanged');
    expect(options.onPlaybackBlocked).toHaveBeenLastCalledWith(true);
    room.startAudio.mockRejectedValueOnce(new Error());
    await voice.resumeAudio();
    expect(options.onPlaybackBlocked).toHaveBeenLastCalledWith(true);
    await voice.resumeAudio();
    expect(options.onPlaybackBlocked).toHaveBeenLastCalledWith(false);
    voice.setPeers([]);
    expect(mic.track.detach).toHaveBeenCalledOnce();
    expect(audio).toHaveBeenCalledTimes(2);
    voice.close();
    expect(room.eventNames()).toEqual([]);
    expect(options.onDisconnect).not.toHaveBeenCalled();
  });

  it.each(['reconnecting', 'signalReconnecting', 'disconnected', 'abort', 'acl failure'])(
    'stops input and output immediately on %s',
    async (event) => {
      const { local, room, controller, options, join } = setup();
      const pub = publication();
      room.remoteParticipants.set(bob.voiceId, participant(bob.voiceId, pub));
      const voice = await join();
      voice.setPeers([bob]);
      const mic = microphone();
      await voice.publish(mic);
      mic.enabled = true;
      if (event === 'abort') controller.abort();
      else if (event === 'acl failure') {
        local.setTrackSubscriptionPermissions.mockImplementationOnce(() => {
          throw new Error();
        });
        voice.setPeers([]);
      } else room.emit(event);
      expect(mic.enabled).toBe(false);
      expect(mic.stop).toHaveBeenCalledOnce();
      expect(pub.track.detach).toHaveBeenCalledOnce();
      voice.close();
      voice.setPeers([bob]);
      expect(local.setTrackSubscriptionPermissions).toHaveBeenLastCalledWith(false, []);
      expect(room.disconnect).toHaveBeenCalledOnce();
      expect(options.onDisconnect).toHaveBeenCalledTimes(event === 'abort' ? 0 : 1);
    },
  );

  it('permits a new microphone only when the old one has stopped', async () => {
    const { local, join } = setup();
    const voice = await join();
    const mic = microphone();
    await voice.publish(mic);
    const next = microphone();
    await expect(voice.publish(next)).rejects.toThrow();
    mic.stop();
    await voice.publish(next);
    expect(local.unpublishTrack).toHaveBeenCalledWith(mic);
    expect(next.enabled).toBe(false);
    voice.close();
    expect(next.stop).toHaveBeenCalledOnce();
  });

  it.each(['resolve', 'reject'] as const)(
    'keeps listening when a mic was stopped before publish could %s',
    async (outcome) => {
      const { local, room, join } = setup();
      const voice = await join();
      const mic = microphone();
      voice.setPeers([alice]);
      local.publishTrack.mockImplementationOnce(async () => {
        mic.stop();
        if (outcome === 'reject') throw new Error();
      });
      await expect(voice.publish(mic)).rejects.toThrow();
      expect(local.unpublishTrack).toHaveBeenCalledWith(mic);
      expect(local.setTrackSubscriptionPermissions).toHaveBeenLastCalledWith(false, []);
      expect(room.disconnect).not.toHaveBeenCalled();
      await voice.publish(microphone());
      expect(local.setTrackSubscriptionPermissions).toHaveBeenLastCalledWith(false, [
        permission(alice),
      ]);
      voice.close();
    },
  );

  it('never publishes camera tracks or exposes provider errors and closes on failed publish', async () => {
    const { local, room, join } = setup();
    const voice = await join();
    await expect(voice.publish({ ...microphone(), kind: 'video' })).rejects.toThrow();
    expect(local.publishTrack).not.toHaveBeenCalled();
    const mic = microphone();
    local.publishTrack.mockRejectedValueOnce(new Error('provider detail'));
    await expect(voice.publish(mic)).rejects.toThrow('Microphone unavailable.');
    expect(mic.stop).toHaveBeenCalledOnce();
    expect(room.disconnect).toHaveBeenCalledOnce();
  });

  it('handles a simultaneous provider teardown and local close', async () => {
    const { room, join, audio } = setup();
    const pub = publication();
    room.remoteParticipants.set(bob.voiceId, participant(bob.voiceId, pub));
    const voice = await join();
    voice.setPeers([bob]);
    const el = audio.mock.results[0].value;
    pub.track.detach.mockImplementationOnce(() => {
      throw new Error('already gone');
    });
    voice.close();
    expect(el.muted).toBe(true);
    expect(el.srcObject).toBeNull();
    expect(room.disconnect).toHaveBeenCalledOnce();
  });

  it('closes a delayed connection if consent ended while waiting', async () => {
    const { controller, room, join } = setup();
    room.connect.mockImplementationOnce(async () => controller.abort());
    await expect(join()).rejects.toThrow('Voice could not connect.');
    expect(room.disconnect).toHaveBeenCalled();
    expect(room.eventNames()).toEqual([]);
  });
});

describe('faces on the same private connection', () => {
  const cameraPub = () => {
    const pub = publication('camera', 'video');
    Object.assign(pub.track, { mediaStreamTrack: { kind: 'video' } });
    return pub;
  };
  const camera = () => {
    const track = microphone() as MediaStreamTrack;
    Object.assign(track, { kind: 'video' });
    return track;
  };
  const latest = (f: ReturnType<typeof setup>) => [...(f.options.onFaces.mock.lastCall?.[0] ?? [])];
  const people = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      userId: 'guest-' + i,
      voiceId: 'opaque-' + i,
      level: 1 - i / 100,
      muted: false,
    }));

  it('shows a nearby camera, follows distance and lets you hide one person', async () => {
    vi.stubGlobal('MediaStream', class {});
    const f = setup();
    const pub = cameraPub();
    f.room.remoteParticipants.set(alice.voiceId, participant(alice.voiceId, pub));
    const voice = await f.join();
    expect(pub.setSubscribed).not.toHaveBeenCalled();
    voice.setPeers([alice]);
    expect(pub.setSubscribed).toHaveBeenLastCalledWith(true);
    expect(latest(f).map(([id]) => id)).toEqual(['alice']);
    voice.setPeers([{ ...alice, hidden: true } as typeof alice]);
    expect(pub.setSubscribed).toHaveBeenLastCalledWith(false);
    expect(latest(f)).toEqual([]);
    voice.setPeers([alice]);
    expect(latest(f)).toHaveLength(1);
    // Muting a voice is not the same as looking away.
    voice.setPeers([{ ...alice, muted: true }]);
    expect(latest(f)).toHaveLength(1);
    voice.setPeers([]);
    expect(latest(f)).toEqual([]);
    expect(pub.setSubscribed).toHaveBeenLastCalledWith(false);
    voice.close();
  });

  it('watches the eight nearest cameras and never another kind of picture', async () => {
    vi.stubGlobal('MediaStream', class {});
    const f = setup();
    const screen = publication('screen_share', 'video');
    const all = people(10).map((peer) => {
      const pub = cameraPub();
      f.room.remoteParticipants.set(
        peer.voiceId,
        participant(peer.voiceId, pub, ...(peer.userId === 'guest-0' ? [screen] : [])),
      );
      return pub;
    });
    const voice = await f.join();
    voice.setPeers(people(10).reverse());
    expect(all.map((pub) => pub.setSubscribed.mock.lastCall?.[0] ?? false)).toEqual([
      ...Array(8).fill(true),
      false,
      false,
    ]);
    expect(screen.setSubscribed).not.toHaveBeenCalledWith(true);
    voice.close();
  });

  it('lets only people in earshot watch, and stops the device when turned off', async () => {
    const f = setup();
    const voice = await f.join();
    voice.setPeers([alice]);
    expect(f.local.setTrackSubscriptionPermissions).toHaveBeenLastCalledWith(false, []);
    const track = camera();
    await voice.showCamera(track);
    expect(f.local.publishTrack).toHaveBeenLastCalledWith(
      track,
      expect.objectContaining({ source: 'camera', simulcast: false }),
    );
    expect(f.local.setTrackSubscriptionPermissions).toHaveBeenLastCalledWith(false, [
      permission(alice),
    ]);
    voice.setPeers([bob]);
    expect(f.local.setTrackSubscriptionPermissions).toHaveBeenLastCalledWith(false, [
      permission(bob),
    ]);
    voice.hideCamera();
    expect(track.stop).toHaveBeenCalled();
    expect(f.local.unpublishTrack).toHaveBeenCalledWith(track);
    expect(f.local.setTrackSubscriptionPermissions).toHaveBeenLastCalledWith(false, []);
    voice.close();
  });

  it('keeps the conversation when a camera fails, and closes the camera with voice', async () => {
    const f = setup();
    const voice = await f.join();
    voice.setPeers([alice]);
    f.local.publishTrack.mockRejectedValueOnce(new Error('provider detail'));
    const failed = camera();
    await expect(voice.showCamera(failed)).rejects.toThrow('Camera unavailable.');
    expect(failed.stop).toHaveBeenCalled();
    expect(f.options.onDisconnect).not.toHaveBeenCalled();
    const track = camera();
    await voice.showCamera(track);
    voice.close();
    expect(track.stop).toHaveBeenCalled();
  });

  it('takes back a camera that was turned off while it was still being sent', async () => {
    const f = setup();
    const voice = await f.join();
    voice.setPeers([alice]);
    const sent = Promise.withResolvers<void>();
    f.local.publishTrack.mockReturnValueOnce(sent.promise);
    const track = camera();
    const showing = voice.showCamera(track);
    voice.hideCamera();
    sent.resolve();
    await expect(showing).rejects.toThrow();
    expect(f.local.unpublishTrack).toHaveBeenCalledWith(track);
    expect(f.local.setTrackSubscriptionPermissions).toHaveBeenLastCalledWith(false, []);
    voice.close();
  });
});
