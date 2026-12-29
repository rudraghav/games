import type { Party, PartyVoiceGrant } from '@games/api-client';
import type { LoungeWorld } from '../lounge-world';
import { nearbyMix } from './destination-audio';
import { wallBetween } from './hearing';
import { voiceScope } from './party-groups';
import type { Faces, VoiceTransport } from './party-voice-transport';

export type VoiceDoor = {
  join(signal: AbortSignal, circleId?: string | null): Promise<PartyVoiceGrant>;
  leave(voiceId: string): Promise<void>;
};
type Connection = {
  headphones: boolean;
  controller: AbortController;
  circleId: string | null;
  circleMembers?: Set<string>;
  id?: string;
  grant?: PartyVoiceGrant;
  transport?: VoiceTransport;
  mic?: MediaStreamTrack;
  camera?: MediaStream;
  deadline: number;
};
type Nearby = {
  id: string;
  name: string;
  muted: boolean;
  speaking: boolean;
  /** Their camera: nothing to see, on your screen, or hidden by you. */
  camera: 'off' | 'on' | 'hidden';
};
type VoiceState = {
  status: 'idle' | 'joining' | 'live' | 'error';
  error: string | null;
  playbackBlocked: boolean;
  talking: boolean;
  peers: Nearby[];
  /** Whether this visit may show a camera at all. */
  cameraAvailable: boolean;
  /** Live faces by guest, including your own once it is on. */
  faces: Faces;
};
const nobody: Faces = new Map();
const initial: VoiceState = {
  status: 'idle',
  error: null,
  playbackBlocked: false,
  talking: false,
  peers: [],
  cameraAvailable: false,
  faces: nobody,
};

// Shorter than the relay roster's six-second server lease. Age from the
// request, not the arrival of a response that could have been delayed.
const freshness = 4500;
const interrupted = 'Voice disconnected. Join again when you’re ready.';

/** A single visit owns one ephemeral voice connection, independent of game sound.
 * Floor grants can shrink locally with distance. Circle grants are tied to
 * one exact membership for their entire lifetime, regardless of distance. */
export class PartyVoiceSession {
  private active?: Connection;
  private state = initial;
  private allowed: (Party['people'][number] & { voiceId: string })[] = [];
  private muted = new Set<string>();
  private hidden = new Set<string>();
  private seen: Faces = nobody;
  private listener?: { x: number; z: number; yaw: number };
  private speaking = new Set<string>();
  private timer?: ReturnType<typeof setTimeout>;
  private listeners = new Set<() => void>();

  constructor(
    private world: Pick<LoungeWorld, 'selfId' | 'position' | 'yaw' | 'zone'>,
    private door?: VoiceDoor,
  ) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  snapshot = () => this.state;
  private update(patch: Partial<VoiceState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
  get voiceId() {
    return this.active?.id;
  }

  join = async (circleId: string | null = null, headphones = false) => {
    const door = this.door;
    if (!door || this.active || circleId === '') return;
    const session: Connection = {
      circleId,
      headphones: headphones && !circleId,
      controller: new AbortController(),
      deadline: Date.now() + 12000,
    };
    this.active = session;
    this.update({ ...initial, status: 'joining' });
    this.arm(session);
    try {
      const grant = await door.join(session.controller.signal, circleId);
      if (this.active !== session) {
        void door.leave(grant.voiceId).catch(() => {});
        return;
      }
      session.id = grant.voiceId;
      // Wait for this exact identity to be acknowledged by the next pulse.
      session.grant = grant;
      session.deadline = Date.now() + freshness;
      this.arm(session);
    } catch {
      if (this.active === session)
        this.end('Couldn’t join voice. You can stay at the party and try again.');
    }
  };

  private arm(session: Connection) {
    clearTimeout(this.timer);
    this.timer = setTimeout(
      () => {
        if (this.active === session) this.end(interrupted);
      },
      Math.max(0, session.deadline - Date.now()),
    );
  }

  private async connect(session: Connection, grant: PartyVoiceGrant) {
    const current = () => this.active === session;
    try {
      const { connectPartyVoice } = await import('./party-voice-transport');
      if (!current()) return;
      const transport = await connectPartyVoice({
        url: grant.url,
        token: grant.token,
        signal: session.controller.signal,
        onSpeakers: (ids) => {
          if (!current()) return;
          this.speaking = new Set(ids);
          this.displayPeers();
        },
        onFaces: (faces) => {
          if (!current()) return;
          this.seen = faces;
          this.showFaces();
        },
        onPlaybackBlocked: (playbackBlocked) => {
          if (current() && playbackBlocked !== this.state.playbackBlocked)
            this.update({ playbackBlocked });
        },
        onDisconnect: () => {
          if (current()) this.end(interrupted);
        },
      });
      if (!current()) {
        transport.close();
        return;
      }
      session.transport = transport;
      this.update({ status: 'live', cameraAvailable: grant.camera });
      this.listener = undefined;
      this.mix();
    } catch {
      if (current()) this.end('Voice couldn’t connect. You can still walk around and play.');
    }
  }

  /** Ignore pre-join pulses and late responses from an earlier visit. */
  accept(party: Party, requestedId: string | null | undefined, started: number) {
    const session = this.active;
    if (!session) return;
    if (voiceScope(party.circle) !== session.circleId) {
      this.end('Your conversation changed. Join voice again to choose who can hear you.');
      return;
    }
    if (!party.voiceAvailable) {
      this.end(interrupted);
      return;
    }
    if (!session.id || requestedId !== session.id) return;
    const now = Date.now();
    const peers = party.voicePeers;
    const visible = new Map(party.people.map((p) => [p.id, p]));
    if (
      !peers ||
      started > now ||
      now >= session.deadline ||
      now - started >= freshness ||
      !visible.has(this.world.selfId) ||
      peers.some(
        (p) => !visible.has(p.userId) || p.userId === this.world.selfId || p.voiceId === session.id,
      )
    ) {
      this.end(interrupted);
      return;
    }
    if (session.circleId) {
      // A new roster must have a new relay room and fresh consent. Fail closed
      // even if a malformed response reuses the old ID for a different group.
      const members = party.circle?.memberIds ?? [];
      const eligible = new Set(members);
      const prior = session.circleMembers;
      if (
        !eligible.has(this.world.selfId) ||
        eligible.size !== members.length ||
        members.some((id) => !visible.has(id)) ||
        peers.some((p) => !eligible.has(p.userId)) ||
        (prior && (prior.size !== eligible.size || members.some((id) => !prior.has(id))))
      ) {
        this.end(interrupted);
        return;
      }
      session.circleMembers = eligible;
    }
    session.deadline = started + freshness;
    this.arm(session);
    this.listener = undefined;
    this.allowed = peers.map(({ userId, voiceId }) => ({ ...visible.get(userId)!, voiceId }));
    if (session.grant) {
      const grant = session.grant;
      session.grant = undefined;
      void this.connect(session, grant);
    }
    this.mix();
  }

  private showFaces() {
    const own = this.active?.camera;
    const faces = new Map(this.seen);
    if (own) faces.set(this.world.selfId, own);
    this.update({ faces });
    this.displayPeers();
  }

  private displayPeers() {
    const peers = this.allowed.map(({ id, name }) => ({
      id,
      name,
      muted: this.muted.has(id),
      speaking: this.speaking.has(id) && !this.muted.has(id),
      camera: this.hidden.has(id)
        ? ('hidden' as const)
        : this.seen.has(id)
          ? ('on' as const)
          : ('off' as const),
    }));
    const old = this.state.peers;
    if (
      old.length !== peers.length ||
      peers.some(
        (p, i) =>
          p.id !== old[i].id ||
          p.name !== old[i].name ||
          p.muted !== old[i].muted ||
          p.speaking !== old[i].speaking ||
          p.camera !== old[i].camera,
      )
    )
      this.update({ peers });
  }

  mix() {
    const session = this.active;
    if (!session) return;
    if (Date.now() >= session.deadline) {
      this.end(interrupted);
      return;
    }
    // Recheck the lease on every tick. A stationary listener needs no extra
    // graph or SDK work until a fresh server snapshot or a mute change.
    const { position, yaw } = this.world;
    const previous = this.listener;
    if (
      previous &&
      (session.circleId ||
        (previous.x === position.x &&
          previous.z === position.z &&
          (!session.headphones || previous.yaw === yaw)))
    ) {
      if (!this.allowed.length && session.mic) session.mic.enabled = false;
      return;
    }
    this.listener = { x: position.x, z: position.z, yaw };
    const nearby = this.allowed.flatMap((p) => {
      // Use only confirmed positions for hearing. A predicted avatar may
      // be closer on screen, but cannot grant access to another microphone.
      const mix = session.circleId ? { level: 1 } : nearbyMix(position, p, yaw);
      if (mix.level <= 0) return [];
      if (!session.circleId && wallBetween(this.world.zone.id, position, p)) return [];
      // A stereo path is a per-join choice. Speakers and circles stay on the
      // normal media element, preserving the browser's echo cancellation path.
      const output = session.headphones ? mix : { level: mix.level };
      return [
        {
          userId: p.id,
          voiceId: p.voiceId,
          ...output,
          muted: this.muted.has(p.id),
          hidden: this.hidden.has(p.id),
        },
      ];
    });
    if (nearby.length !== this.allowed.length) {
      this.allowed = this.allowed.filter((p) => nearby.some((n) => p.id === n.userId));
    }
    if (!nearby.length && session.mic) session.mic.enabled = false;
    session.transport?.setPeers(nearby);
    if (this.active === session) this.displayPeers();
  }

  toggleMute = (id: string) => {
    if (this.muted.has(id)) this.muted.delete(id);
    else if (this.allowed.some((p) => p.id === id)) this.muted.add(id);
    this.listener = undefined;
    this.mix();
  };
  /** Stop watching one person. They stay in earshot, and they are not told. */
  toggleCamera = (id: string) => {
    if (this.hidden.has(id)) this.hidden.delete(id);
    else if (this.allowed.some((p) => p.id === id)) this.hidden.add(id);
    this.listener = undefined;
    this.mix();
  };
  showCamera = async (stream: MediaStream) => {
    const session = this.active;
    const track = stream.getVideoTracks()[0];
    if (!session?.transport || !track || !this.state.cameraAvailable) {
      track?.stop();
      throw new Error('Voice is no longer connected.');
    }
    session.camera = stream;
    try {
      await session.transport.showCamera(track);
    } catch (error) {
      if (session.camera === stream) session.camera = undefined;
      throw error;
    }
    if (this.active !== session || session.camera !== stream) {
      track.stop();
      throw new Error('Voice disconnected.');
    }
    this.showFaces();
  };
  hideCamera = () => {
    const session = this.active;
    if (!session?.camera) return;
    session.camera = undefined;
    session.transport?.hideCamera();
    this.showFaces();
  };
  resumeAudio = async () => {
    await this.active?.transport?.resumeAudio();
  };
  onTalking = (talking: boolean) => {
    if (this.active && this.state.talking !== talking) this.update({ talking });
  };
  publish = async (track: MediaStreamTrack) => {
    const session = this.active;
    track.enabled = false;
    if (!session?.transport || Date.now() >= session.deadline) {
      track.stop();
      throw new Error('Voice is no longer connected.');
    }
    session.mic = track;
    await session.transport.publish(track);
    if (this.active !== session) {
      track.stop();
      throw new Error('Voice disconnected.');
    }
  };

  private end(error: string | null) {
    const session = this.active;
    this.active = undefined;
    clearTimeout(this.timer);
    if (session?.mic) {
      session.mic.enabled = false;
      session.mic.stop();
    }
    session?.camera?.getTracks().forEach((track) => track.stop());
    session?.controller.abort();
    session?.transport?.close();
    if (session?.id) void this.door?.leave(session.id).catch(() => {});
    this.allowed = [];
    this.listener = undefined;
    this.speaking.clear();
    this.seen = nobody;
    if (session || this.state.error)
      this.update({ ...initial, error, status: error ? 'error' : 'idle' });
  }
  leave = () => this.end(null);
  interrupt = () => {
    if (this.active) this.end(interrupted);
  };
}
