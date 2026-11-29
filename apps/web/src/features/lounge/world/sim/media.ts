/**
 * Live faces and proximity voice: the pure parts. How loud someone is by distance, whose video
 * is worth decoding, the signalling messages and the perfect-negotiation state machine. The
 * browser side (getUserMedia, RTCPeerConnection, audio elements) is in `../lounge-media.ts`.
 * Nothing here records or stores anything.
 */

/** A place on the floor (the same shape as a presence position; not imported, to avoid a cycle). */
interface PresencePosition {
  x: number;
  z: number;
}

/** Full volume within this distance, in world units. */
export const HEARING_FULL = 2;
/** Silent from here on: the same radius as a chat bubble (`EARSHOT`, checked by a test). */
export const HEARING_EDGE = 7;
/** At most this many video circles are decoded and drawn at once (besides your own). */
export const VIDEO_LIMIT = 6;
/** Video only from people within this distance (a little beyond earshot, so a face shows first). */
export const VIDEO_RADIUS = 9;
/** Someone already shown keeps their circle until this much further away, so it does not flicker. */
export const VIDEO_HYSTERESIS = 1;
/** How often volumes, pans and subscriptions are recomputed. */
export const MEDIA_UPDATE_HZ = 20;

/**
 * ICE servers, kept in one place. Tabs on one machine need none (host candidates connect).
 * Real networks need STUN and a TURN relay with short-lived credentials from the server; see
 * docs/LOUNGE.md.
 */
export const ICE_SERVERS: RTCIceServer[] = [];

/**
 * Capture sizes. A circle is at most about 100 device pixels across, so 160 × 160 at 15 fps is
 * plenty; `standard` is what a browser gives with no constraints, kept for measuring.
 */
export const CAMERA_CONSTRAINTS = {
  circle: { width: { ideal: 160 }, height: { ideal: 160 }, frameRate: { ideal: 15, max: 15 }, facingMode: 'user' },
  standard: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: 'user' },
} satisfies Record<string, MediaTrackConstraints>;

export const MIC_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

export interface LiveState {
  camera: boolean;
  mic: boolean;
}

export const NOT_LIVE: LiveState = { camera: false, mic: false };

export function sameLive(a: LiveState, b: LiveState) {
  return a.camera === b.camera && a.mic === b.mic;
}

/**
 * Volume for a speaker `distance` units away: 1 up close, an S-curve down to silence at the edge.
 * Applied as a hidden `<audio>` element's `volume`, so Chrome's echo canceller still sees it.
 */
export function gainForDistance(distance: number, full = HEARING_FULL, edge = HEARING_EDGE) {
  if (!(distance >= 0)) return 0;
  if (distance <= full) return 1;
  if (distance >= edge) return 0;
  const t = (distance - full) / (edge - full);
  return 1 - t * t * (3 - 2 * t);
}

export interface Candidate extends PresencePosition {
  id: string;
}

/**
 * Whose video to receive: the nearest `limit` within `radius`. People already shown get a
 * little slack (`hysteresis` both in the radius and in the ranking), so circles do not swap
 * back and forth as two people stand at the same distance.
 */
export function selectNearest(
  self: PresencePosition,
  candidates: readonly Candidate[],
  limit = VIDEO_LIMIT,
  radius = VIDEO_RADIUS,
  current: ReadonlySet<string> = new Set(),
  hysteresis = VIDEO_HYSTERESIS,
) {
  const ranked: { id: string; score: number }[] = [];
  for (const candidate of candidates) {
    const distance = Math.hypot(candidate.x - self.x, candidate.z - self.z);
    const kept = current.has(candidate.id);
    if (distance > radius + (kept ? hysteresis : 0)) continue;
    ranked.push({ id: candidate.id, score: distance - (kept ? hysteresis : 0) });
  }
  ranked.sort((a, b) => a.score - b.score || (a.id < b.id ? -1 : 1));
  return new Set(ranked.slice(0, Math.max(0, limit)).map((entry) => entry.id));
}

// ---------- Signalling ----------

export interface SubscribeRequest {
  video: boolean;
  audio: boolean;
}

/** What travels between two people over the presence transport, addressed to one of them. */
export type SignalData =
  | { description: { type: 'offer' | 'answer' | 'rollback'; sdp: string } }
  | { candidate: { candidate: string; sdpMid: string | null; sdpMLineIndex: number | null } | null }
  | { subscribe: SubscribeRequest }
  /** `true`: I blocked you, do not connect. `false`: unblocked, you may connect again. */
  | { bye: boolean };

const SDP_LIMIT = 64_000;

/** Accept only well-formed signalling payloads; anything else is dropped. */
export function parseSignal(data: unknown): SignalData | null {
  if (!data || typeof data !== 'object') return null;
  const value = data as Record<string, unknown>;
  if ('description' in value) {
    const description = value.description as Record<string, unknown> | null;
    if (!description || typeof description.sdp !== 'string' || description.sdp.length > SDP_LIMIT) return null;
    if (description.type !== 'offer' && description.type !== 'answer' && description.type !== 'rollback') return null;
    return { description: { type: description.type, sdp: description.sdp } };
  }
  if ('candidate' in value) {
    const candidate = value.candidate as Record<string, unknown> | null;
    if (candidate === null) return { candidate: null };
    if (!candidate || typeof candidate.candidate !== 'string' || candidate.candidate.length > 2000) return null;
    const sdpMid = typeof candidate.sdpMid === 'string' ? candidate.sdpMid.slice(0, 64) : null;
    const index = candidate.sdpMLineIndex;
    const sdpMLineIndex = typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < 64 ? index : null;
    return { candidate: { candidate: candidate.candidate, sdpMid, sdpMLineIndex } };
  }
  if ('subscribe' in value) {
    const subscribe = value.subscribe as Record<string, unknown> | null;
    if (!subscribe || typeof subscribe.video !== 'boolean' || typeof subscribe.audio !== 'boolean') return null;
    return { subscribe: { video: subscribe.video, audio: subscribe.audio } };
  }
  if (typeof value.bye === 'boolean') return { bye: value.bye };
  return null;
}

/**
 * Perfect negotiation (W3C WebRTC, "Perfect negotiation example"): both sides may offer at any
 * time. When offers cross, the polite side gives way (rolls back and answers) and the impolite
 * side ignores the incoming offer. Who is polite is fixed by comparing ids, so both agree.
 */
export function isPolite(selfId: string, peerId: string) {
  return selfId > peerId;
}

/** An incoming offer collides unless we are idle: not offering, and stable (or about to be). */
export function offerCollides(type: string, makingOffer: boolean, signalingState: RTCSignalingState, answerPending = false) {
  const readyForOffer = !makingOffer && (signalingState === 'stable' || answerPending);
  return type === 'offer' && !readyForOffer;
}

/** The part of RTCPeerConnection the negotiator drives, so tests can use a fake. */
export interface NegotiablePeer {
  readonly signalingState: RTCSignalingState;
  readonly localDescription: { type: RTCSdpType; sdp: string } | null;
  setLocalDescription(description?: RTCSessionDescriptionInit): Promise<void>;
  setRemoteDescription(description: RTCSessionDescriptionInit): Promise<void>;
  addIceCandidate(candidate?: RTCIceCandidateInit | null): Promise<void>;
}

export class Negotiator {
  private makingOffer = false;
  private ignoreOffer = false;
  private answerPending = false;
  /** Offers this side ignored (glare as the impolite side); for tests and measuring. */
  ignored = 0;
  /** Offers this side gave way to (glare as the polite side). */
  yielded = 0;

  constructor(
    private readonly peer: NegotiablePeer,
    readonly polite: boolean,
    private readonly send: (data: SignalData) => void,
    private readonly onError: (error: unknown) => void = () => undefined,
  ) {}

  /** Call from `negotiationneeded`. */
  async negotiate() {
    try {
      this.makingOffer = true;
      await this.peer.setLocalDescription();
      const local = this.peer.localDescription;
      if (local && (local.type === 'offer' || local.type === 'answer')) {
        this.send({ description: { type: local.type, sdp: local.sdp } });
      }
    } catch (error) {
      this.onError(error);
    } finally {
      this.makingOffer = false;
    }
  }

  /** Call from `icecandidate`. */
  candidate(candidate: RTCIceCandidate | null) {
    this.send({
      candidate: candidate
        ? { candidate: candidate.candidate, sdpMid: candidate.sdpMid, sdpMLineIndex: candidate.sdpMLineIndex }
        : null,
    });
  }

  async receive(data: SignalData) {
    try {
      if ('description' in data) {
        const { description } = data;
        if (description.type === 'rollback') return;
        // An answer we already applied cannot collide; a stale one arriving in `stable` is dropped.
        const readyForAnswer = description.type === 'answer' && this.peer.signalingState === 'have-local-offer';
        if (description.type === 'answer' && !readyForAnswer) return;
        const collision = offerCollides(description.type, this.makingOffer, this.peer.signalingState, this.answerPending);
        this.ignoreOffer = !this.polite && collision;
        if (this.ignoreOffer) {
          this.ignored += 1;
          return;
        }
        if (collision) this.yielded += 1;
        this.answerPending = description.type === 'answer';
        await this.peer.setRemoteDescription(description);
        this.answerPending = false;
        if (description.type === 'offer') {
          await this.peer.setLocalDescription();
          const local = this.peer.localDescription;
          if (local) this.send({ description: { type: 'answer', sdp: local.sdp } });
        }
        return;
      }
      if ('candidate' in data) {
        try {
          await this.peer.addIceCandidate(data.candidate ?? undefined);
        } catch (error) {
          if (!this.ignoreOffer) throw error;
        }
      }
    } catch (error) {
      this.answerPending = false;
      this.onError(error);
    }
  }
}
