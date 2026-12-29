import { loadLiveKit } from './livekit-loader';
import { FACE_RATE } from './party-camera';

type Peer = {
  userId: string;
  voiceId: string;
  level: number;
  pan?: number;
  muted: boolean;
  /** This guest chose not to see their camera. */
  hidden?: boolean;
};
export type Faces = ReadonlyMap<string, MediaStream>;
type Options = {
  url: string;
  token: string;
  signal: AbortSignal;
  onSpeakers(userIds: string[]): void;
  onPlaybackBlocked(blocked: boolean): void;
  /** Cameras you can see now, by guest. */
  onFaces(faces: Faces): void;
  onDisconnect(): void;
};

/** The nearest faces first. More than this costs a phone more than it adds to a conversation. */
export const FACES = 8;
const FACE_BITRATE = 150_000;

export interface VoiceTransport {
  setPeers(peers: readonly Peer[]): void;
  publish(track: MediaStreamTrack): Promise<void>;
  /** Show your camera to the same people who can hear you. */
  showCamera(track: MediaStreamTrack): Promise<void>;
  hideCamera(): void;
  resumeAudio(): Promise<void>;
  close(): void;
}

// Only the LiveKit v2 UMD surface used here. No SDK object crosses into the scene or HUD.
interface LocalMic {
  mediaStreamTrack: MediaStreamTrack;
  mute(): Promise<unknown>;
  unmute(): Promise<unknown>;
}
interface AudioTrack {
  readonly mediaStreamTrack?: MediaStreamTrack;
  attach(element: HTMLAudioElement): void;
  detach(element: HTMLAudioElement): void;
}
interface Publication {
  kind: string;
  source: string;
  track?: AudioTrack;
  setSubscribed(value: boolean): void;
}
interface Participant {
  identity: string;
  trackPublications: ReadonlyMap<string, Publication>;
}
type Events = {
  /** With LiveKit's number for the reason. */
  disconnected: [reason?: number];
  signalReconnecting: [];
  reconnecting: [];
  reconnected: [];
  moved: [];
  trackPublished: [Publication, Participant];
  trackSubscribed: [AudioTrack, Publication, Participant];
  trackUnsubscribed: [AudioTrack, Publication, Participant];
  trackUnpublished: [Publication, Participant];
  participantDisconnected: [Participant];
  activeSpeakersChanged: [{ identity: string }[]];
  audioPlaybackChanged: [];
  dataReceived: [Uint8Array, Participant | undefined, unknown, string | undefined];
};
interface Room {
  connect(url: string, token: string, options: { autoSubscribe: false }): Promise<void>;
  disconnect(): Promise<void>;
  startAudio(): Promise<void>;
  canPlaybackAudio: boolean;
  remoteParticipants: ReadonlyMap<string, Participant>;
  localParticipant: {
    setTrackSubscriptionPermissions(
      all: false,
      grants: { participantIdentity: string; allowAll: true }[],
    ): void;
    publishTrack(track: LocalMic, options: { source: 'microphone' }): Promise<unknown>;
    publishTrack(
      track: MediaStreamTrack,
      options: {
        source: 'camera';
        simulcast: false;
        videoCodec: 'vp8';
        videoEncoding: { maxBitrate: number; maxFramerate: number };
      },
    ): Promise<unknown>;
    unpublishTrack(track: MediaStreamTrack): Promise<unknown>;
    publishData(bytes: Uint8Array, options: { reliable: boolean; topic: string }): Promise<void>;
  };
  on<K extends keyof Events>(event: K, handler: (...args: Events[K]) => void): void;
  off<K extends keyof Events>(event: K, handler: (...args: Events[K]) => void): void;
}
export interface LiveKitSdk {
  setLogLevel(level: 'silent'): void;
  LocalAudioTrack: new (
    track: MediaStreamTrack,
    constraints: undefined,
    userProvided: true,
  ) => LocalMic;
  Room: new (options: {
    adaptiveStream: false;
    dynacast: boolean;
    webAudioMix: false;
    /** Left out, the SDK tries a dropped connection again for a while. */
    reconnectPolicy?: { nextRetryDelayInMs(): null };
  }) => Room;
}

// LiveKit 2.26.3 LocalTrack initializes its own mute state asynchronously and
// can re-enable a raw stream. Finish that work offline. The SDK sees a normal,
// user-managed publication, with the browser's actual input gate still closed.
async function prepareMic(sdk: LiveKitSdk, track: MediaStreamTrack) {
  const wrapped = new sdk.LocalAudioTrack(track, undefined, true);
  await wrapped.mute();
  if (track.readyState === 'live') await wrapped.unmute();
  track.enabled = false;
  if (wrapped.mediaStreamTrack !== track) throw new Error('Microphone changed.');
  return wrapped;
}

// A muted element keeps incoming WebRTC tracks flowing on browsers that
// need one. Keep it separate from SDK-managed playback so startAudio cannot
// unmute a second copy. Only the gain → stereo path reaches the speakers.
function spatialOutput(
  context: AudioContext,
  audio: HTMLAudioElement,
  track: MediaStreamTrack,
  level: number,
  pan: number,
) {
  const stream = new MediaStream([track]);
  const source = context.createMediaStreamSource(stream);
  const gain = context.createGain();
  const stereo = context.createStereoPanner();
  const disconnect = () => {
    stereo.disconnect();
    gain.disconnect();
    source.disconnect();
  };
  try {
    audio.muted = true;
    audio.srcObject = stream;
    // A microphone is one point source. Fold dual-mono WebRTC streams
    // down before equal-power panning so both channels cannot add and clip.
    stereo.channelCountMode = 'explicit';
    stereo.channelCount = 1;
    gain.gain.value = level;
    stereo.pan.value = pan;
    source.connect(gain).connect(stereo).connect(context.destination);
    void audio.play().catch(() => {});
  } catch (error) {
    disconnect();
    throw error;
  }
  return {
    move(nextLevel: number, nextPan: number) {
      // Reach ~95% of a new mix in 75ms without stepping the signal.
      const now = context.currentTime;
      if (level !== nextLevel) gain.gain.setTargetAtTime(nextLevel, now, 0.025);
      if (pan !== nextPan) stereo.pan.setTargetAtTime(nextPan, now, 0.025);
      level = nextLevel;
      pan = nextPan;
    },
    disconnect,
  };
}

export async function connectPartyVoice(options: Options): Promise<VoiceTransport> {
  const { signal, onSpeakers, onPlaybackBlocked, onFaces, onDisconnect } = options;
  signal.throwIfAborted();
  const sdk = await loadLiveKit();
  signal.throwIfAborted();
  sdk.setLogLevel('silent');
  const room = new sdk.Room({
    // Faces are drawn on the 3D floor, not in a video element the SDK can see. Adaptive
    // streams would treat every one as off screen and pause it. We choose who to watch.
    adaptiveStream: false,
    dynacast: true,
    webAudioMix: false,
    reconnectPolicy: { nextRetryDelayInMs: () => null },
  });
  const local = room.localParticipant;
  const listeners: (() => void)[] = [];
  let closed = false;
  let mic: MediaStreamTrack | undefined;
  let camera: MediaStreamTrack | undefined;
  let publishing = false;
  let watching = new Set<string>();
  const faces = new Map<Publication, { id: string; track: AudioTrack; stream: MediaStream }>();
  let nearby = new Map<string, Peer>();
  let granted = new Set<string>();
  let speakers: string[] = [];
  let rings: string[] = [];
  const wanted = new WeakSet<Publication>();
  let context: AudioContext | null | undefined;
  const playing = new Map<
    Publication,
    {
      id: string;
      track: AudioTrack;
      audio: HTMLAudioElement;
      spatial?: ReturnType<typeof spatialOutput>;
    }
  >();

  function playbackState() {
    if (closed) return;
    const blocked = [...playing.values()].some((output) =>
      output.spatial ? context?.state !== 'running' : !room.canPlaybackAudio,
    );
    onPlaybackBlocked(blocked);
  }

  function spatialContext() {
    if (context !== undefined) return context;
    try {
      context = new AudioContext({ latencyHint: 'interactive' });
      context.onstatechange = playbackState;
    } catch {
      context = null;
    }
    return context;
  }

  // Permissions are sent over the signalling connection, separate from playback volume.
  // Keep the relay closed through publication, including a replacement device.
  function authorize() {
    const sending = mic?.readyState === 'live' || camera?.readyState === 'live';
    const ids = !publishing && sending ? [...nearby.keys()] : [];
    if (ids.length === granted.size && ids.every((id) => granted.has(id))) return;
    local.setTrackSubscriptionPermissions(
      false,
      ids.map((participantIdentity) => ({ participantIdentity, allowAll: true })),
    );
    granted = new Set(ids);
  }

  function updateRings() {
    const playingIds = new Set([...playing.values()].map(({ id }) => id));
    const next = speakers.flatMap((id) => {
      const peer = nearby.get(id);
      return peer && !peer.muted && playingIds.has(id) ? [peer.userId] : [];
    });
    if (rings.length === next.length && rings.every((id, i) => id === next[i])) return;
    rings = next;
    onSpeakers(next);
  }

  function shareFaces() {
    const seen = new Map<string, MediaStream>();
    for (const { id, stream } of faces.values()) {
      const peer = nearby.get(id);
      if (peer) seen.set(peer.userId, stream);
    }
    onFaces(seen);
  }

  function look(pub: Publication, participant: Participant, incoming?: AudioTrack) {
    const id = participant.identity;
    if (
      pub.source !== 'camera' ||
      !watching.has(id) ||
      room.remoteParticipants.get(id) !== participant
    ) {
      detach(pub);
      if (wanted.delete(pub) || incoming) pub.setSubscribed(false);
      return;
    }
    if (!wanted.has(pub)) {
      wanted.add(pub);
      pub.setSubscribed(true);
    }
    const track = incoming ?? pub.track;
    if (!track?.mediaStreamTrack || faces.get(pub)?.track === track) return;
    faces.set(pub, { id, track, stream: new MediaStream([track.mediaStreamTrack]) });
    shareFaces();
  }

  function detach(pub: Publication) {
    if (faces.delete(pub) && !closed) shareFaces();
    const output = playing.get(pub);
    if (!output) return;
    playing.delete(pub);
    const { audio, track, spatial } = output;
    // Revocation must cut immediately, including during a gain transition.
    spatial?.disconnect();
    audio.muted = true;
    audio.pause();
    try {
      if (!spatial) track.detach(audio);
    } catch {
      // A remote teardown can race with local mute. Always clear the element.
    }
    audio.srcObject = null;
    playbackState();
    updateRings();
  }

  function sync(pub: Publication, participant: Participant, incoming?: AudioTrack) {
    if (pub.kind === 'video') return look(pub, participant, incoming);
    const id = participant.identity;
    const peer = nearby.get(id);
    if (
      !peer ||
      peer.muted ||
      pub.kind !== 'audio' ||
      pub.source !== 'microphone' ||
      room.remoteParticipants.get(id) !== participant
    ) {
      detach(pub);
      if (wanted.delete(pub) || incoming) pub.setSubscribed(false);
      return;
    }
    if (!wanted.has(pub)) {
      wanted.add(pub);
      pub.setSubscribed(true);
    }
    const track = incoming ?? pub.track;
    if (!track) return;
    const output = playing.get(pub);
    const volume = Math.min(1, peer.level);
    const pan = peer.pan;
    if (output?.track === track) {
      if (output.spatial) output.spatial.move(volume, pan ?? 0);
      else if (output.audio.volume !== volume) output.audio.volume = volume;
      return;
    }
    detach(pub);
    const audio = document.createElement('audio');
    let spatial: ReturnType<typeof spatialOutput> | undefined;
    if (pan !== undefined && track.mediaStreamTrack) {
      const ctx = spatialContext();
      if (ctx?.createStereoPanner) {
        try {
          spatial = spatialOutput(ctx, audio, track.mediaStreamTrack, volume, pan);
        } catch {
          // Unsupported media source. Restore just the ordinary SDK output.
          audio.srcObject = null;
          audio.muted = false;
        }
      }
    }
    playing.set(pub, { id, track, audio, spatial });
    if (!spatial) {
      audio.volume = volume;
      track.attach(audio);
    }
    playbackState();
    updateRings();
  }

  function close() {
    if (closed) return;
    closed = true;
    if (mic) {
      mic.enabled = false;
      mic.stop();
    }
    camera?.stop();
    signal.removeEventListener('abort', close);
    for (const remove of listeners) remove();
    nearby.clear();
    try {
      local.setTrackSubscriptionPermissions(false, []);
    } catch {
      // The signal may already be down. Local capture is stopped either way.
    }
    for (const pub of playing.keys()) detach(pub);
    faces.clear();
    if (context) {
      context.onstatechange = null;
      void context.close().catch(() => {});
    }
    void room.disconnect().catch(() => {});
  }

  function lost() {
    if (closed) return;
    close();
    onDisconnect();
  }

  function listen<K extends keyof Events>(event: K, handler: (...args: Events[K]) => void) {
    const receive = (...args: Events[K]) => {
      if (closed) return;
      try {
        handler(...args);
      } catch {
        lost();
      }
    };
    room.on(event, receive);
    listeners.push(() => room.off(event, receive));
  }

  signal.addEventListener('abort', close, { once: true });
  listen('disconnected', lost);
  listen('signalReconnecting', lost);
  listen('reconnecting', lost);
  listen('reconnected', lost);
  listen('moved', lost);
  listen('trackPublished', (pub, participant) => sync(pub, participant));
  listen('trackSubscribed', (track, pub, participant) => sync(pub, participant, track));
  listen('trackUnsubscribed', (track, pub) => {
    if (playing.get(pub)?.track === track || faces.get(pub)?.track === track) detach(pub);
  });
  listen('trackUnpublished', detach);
  listen('participantDisconnected', ({ identity }) => {
    for (const shown of [playing, faces])
      for (const [pub, output] of shown) if (output.id === identity) detach(pub);
  });
  listen('activeSpeakersChanged', (active) => {
    speakers = active.map(({ identity }) => identity);
    updateRings();
  });
  listen('audioPlaybackChanged', playbackState);

  try {
    await room.connect(options.url, options.token, { autoSubscribe: false });
    if (closed) {
      // A pending connection may have succeeded just after abort.
      void room.disconnect().catch(() => {});
      throw new Error();
    }
    local.setTrackSubscriptionPermissions(false, []);
  } catch {
    close();
    throw new Error('Voice could not connect.');
  }

  return {
    setPeers(peers) {
      if (closed) return;
      nearby = new Map(
        peers
          .filter((peer) => Number.isFinite(peer.level) && peer.level > 0)
          .map((peer) => [peer.voiceId, peer]),
      );
      watching = new Set(
        [...nearby.values()]
          .filter((peer) => !peer.hidden)
          .sort((a, b) => b.level - a.level)
          .slice(0, FACES)
          .map((peer) => peer.voiceId),
      );
      try {
        authorize();
        // Already-published tracks do not produce a trackPublished event on join.
        for (const participant of room.remoteParticipants.values()) {
          for (const pub of participant.trackPublications.values()) sync(pub, participant);
        }
        for (const [pub, { id }] of playing) {
          if (!nearby.has(id) || nearby.get(id)?.muted) detach(pub);
        }
        for (const [pub, { id }] of faces) if (!watching.has(id)) detach(pub);
      } catch {
        // A failed permission update must not leave the previous grants live.
        lost();
      }
    },
    async publish(track) {
      track.enabled = false;
      if (
        closed ||
        publishing ||
        mic?.readyState === 'live' ||
        track.kind !== 'audio' ||
        track.readyState !== 'live'
      )
        throw new Error('Microphone unavailable.');
      publishing = true;
      const previous = mic;
      mic = track;
      try {
        authorize();
        if (previous) await local.unpublishTrack(previous);
        if (closed) throw new Error();
        const wrapped = await prepareMic(sdk, track);
        if (!closed && track.readyState === 'live') {
          try {
            await local.publishTrack(wrapped, { source: 'microphone' });
          } catch {
            if (track.readyState === 'live') throw new Error();
          }
          track.enabled = false;
          // Cancelling a mic test while publish is pending keeps listening on.
          if (!closed && track.readyState !== 'live') await local.unpublishTrack(track);
        }
        publishing = false;
        if (!closed && track.readyState === 'live') return authorize();
        mic = undefined;
      } catch {
        lost();
      }
      throw new Error('Microphone unavailable.');
    },
    async showCamera(track) {
      if (
        closed ||
        camera?.readyState === 'live' ||
        track.kind !== 'video' ||
        track.readyState !== 'live'
      )
        throw new Error('Camera unavailable.');
      camera = track;
      try {
        await local.publishTrack(track, {
          source: 'camera',
          simulcast: false,
          videoCodec: 'vp8',
          videoEncoding: { maxBitrate: FACE_BITRATE, maxFramerate: FACE_RATE },
        });
        if (closed) throw new Error();
        // Turned off, or the device was unplugged, while the relay was still answering.
        if (camera !== track || track.readyState !== 'live') {
          await local.unpublishTrack(track);
          throw new Error();
        }
        authorize();
      } catch {
        track.stop();
        if (camera === track) camera = undefined;
        // A camera that fails leaves the conversation open.
        throw new Error('Camera unavailable.');
      }
    },
    hideCamera() {
      const track = camera;
      camera = undefined;
      if (!track) return;
      track.stop();
      if (closed) return;
      try {
        authorize();
        void local.unpublishTrack(track).catch(() => {});
      } catch {
        lost();
      }
    },
    async resumeAudio() {
      if (closed) return;
      try {
        // Start both from the same user gesture. The muted elements are
        // never registered with the SDK, so this cannot duplicate playback.
        await Promise.all([context?.resume(), room.startAudio()]);
        playbackState();
      } catch {
        if (!closed) onPlaybackBlocked(true);
      }
    },
    close,
  };
}
