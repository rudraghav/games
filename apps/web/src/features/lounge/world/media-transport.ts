/**
 * Voice and face video are NOT in phase 2. This is the seam phase 3 fills; nothing in the
 * lounge calls it yet, and no media code ships with `/lounge`. The design is in
 * docs/LOUNGE.md ("Voice and video: the LiveKit phase").
 *
 * - The server mints a LiveKit token for the caller's zone instance (identity from the
 *   authenticated user, one LiveKit room per instance, a short TTL renewed with the zone
 *   ticket). Publish rights only for Google-linked, 18+-confirmed, unbanned people. Kicks
 *   and bans also remove the participant through LiveKit's server API.
 * - The client joins with `new Room({ adaptiveStream: true, dynacast: true })`; the nearest
 *   faces within the video radius and the voices within earshot become track subscriptions.
 * - Voices play through `<audio>` elements with `volume` set by distance, never Web Audio
 *   output (Chrome's echo canceller only covers media elements). iOS Safari ignores `volume`
 *   on media elements, so there falloff needs fixed volume steps by subscription instead.
 * - Speaking rings from `RoomEvent.ActiveSpeakersChanged`; a refused autoplay shows an
 *   explicit "Allow audio" step; a short microphone test runs before joining voice.
 */
export interface MediaTransport {
  /** Connect with a server-minted token for this zone instance. */
  connect(token: string, url: string): Promise<void>;
  /** Who you want to see and hear, by distance (the receiver chooses, like an SFU subscription). */
  subscribe(wanted: { video: readonly string[]; audio: readonly string[] }): void;
  /** Per-voice loudness from 0 to 1, by distance. */
  setVolume(userId: string, volume: number): void;
  publish(kinds: { camera: boolean; microphone: boolean }): Promise<void>;
  /** People speaking now, for rings. */
  onSpeakers(listener: (userIds: string[]) => void): () => void;
  disconnect(): Promise<void>;
}

/** Phase 2: there is no media. Every call is a no-op, and nothing is ever captured. */
export const noMedia: MediaTransport = {
  async connect() {},
  subscribe() {},
  setVolume() {},
  async publish() {},
  onSpeakers: () => () => undefined,
  async disconnect() {},
};
