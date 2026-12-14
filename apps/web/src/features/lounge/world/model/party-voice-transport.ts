import { loadLiveKit } from './livekit-loader';

type Peer = { userId: string; voiceId: string; level: number; muted: boolean };
type Options = {
  url: string;
  token: string;
  signal: AbortSignal;
  onSpeakers(userIds: string[]): void;
  onPlaybackBlocked(blocked: boolean): void;
  onDisconnect(): void;
};

export interface VoiceTransport {
  setPeers(peers: readonly Peer[]): void;
  publish(track: MediaStreamTrack): Promise<void>;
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
  disconnected: [];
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
    unpublishTrack(track: MediaStreamTrack): Promise<unknown>;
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
    adaptiveStream: true;
    dynacast: true;
    webAudioMix: false;
    reconnectPolicy: { nextRetryDelayInMs(): null };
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

export async function connectPartyVoice(options: Options): Promise<VoiceTransport> {
  const { signal, onSpeakers, onPlaybackBlocked, onDisconnect } = options;
  signal.throwIfAborted();
  const sdk = await loadLiveKit();
  signal.throwIfAborted();
  sdk.setLogLevel('silent');
  const room = new sdk.Room({
    adaptiveStream: true,
    dynacast: true,
    webAudioMix: false,
    reconnectPolicy: { nextRetryDelayInMs: () => null },
  });
  const local = room.localParticipant;
  const listeners: (() => void)[] = [];
  let closed = false;
  let mic: MediaStreamTrack | undefined;
  let publishing = false;
  let nearby = new Map<string, Peer>();
  let granted = new Set<string>();
  let speakers: string[] = [];
  let rings: string[] = [];
  const wanted = new WeakSet<Publication>();
  const playing = new Map<
    Publication,
    { id: string; track: AudioTrack; audio: HTMLAudioElement }
  >();

  // Permissions are sent over the signalling connection, separate from playback volume.
  // Keep the relay closed through publication, including a replacement device.
  function authorize() {
    const ids = !publishing && mic?.readyState === 'live' ? [...nearby.keys()] : [];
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

  function detach(pub: Publication) {
    const output = playing.get(pub);
    if (!output) return;
    playing.delete(pub);
    const { audio, track } = output;
    audio.muted = true;
    audio.pause();
    try {
      track.detach(audio);
    } catch {
      // A remote teardown can race with local mute. Always clear the element.
    }
    audio.srcObject = null;
    updateRings();
  }

  function sync(pub: Publication, participant: Participant, incoming?: AudioTrack) {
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
    if (output?.track === track) {
      if (output.audio.volume !== volume) output.audio.volume = volume;
      return;
    }
    detach(pub);
    const audio = document.createElement('audio');
    audio.volume = volume;
    playing.set(pub, { id, track, audio });
    track.attach(audio);
    updateRings();
  }

  function close() {
    if (closed) return;
    closed = true;
    if (mic) {
      mic.enabled = false;
      mic.stop();
    }
    signal.removeEventListener('abort', close);
    for (const remove of listeners) remove();
    nearby.clear();
    try {
      local.setTrackSubscriptionPermissions(false, []);
    } catch {
      // The signal may already be down. Local capture is stopped either way.
    }
    for (const pub of playing.keys()) detach(pub);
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
    if (playing.get(pub)?.track === track) detach(pub);
  });
  listen('trackUnpublished', detach);
  listen('participantDisconnected', ({ identity }) => {
    for (const [pub, output] of playing) if (output.id === identity) detach(pub);
  });
  listen('activeSpeakersChanged', (active) => {
    speakers = active.map(({ identity }) => identity);
    updateRings();
  });
  listen('audioPlaybackChanged', () => onPlaybackBlocked(!room.canPlaybackAudio));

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
      try {
        authorize();
        // Already-published tracks do not produce a trackPublished event on join.
        for (const participant of room.remoteParticipants.values()) {
          for (const pub of participant.trackPublications.values()) sync(pub, participant);
        }
        for (const [pub, { id }] of playing) {
          if (!nearby.has(id) || nearby.get(id)?.muted) detach(pub);
        }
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
    async resumeAudio() {
      if (closed) return;
      try {
        await room.startAudio();
        if (!closed) onPlaybackBlocked(!room.canPlaybackAudio);
      } catch {
        if (!closed) onPlaybackBlocked(true);
      }
    },
    close,
  };
}
