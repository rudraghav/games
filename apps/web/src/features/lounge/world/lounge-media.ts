/**
 * Live faces and proximity voice for the lounge preview (docs/LOUNGE.md, "Faces and voice").
 *
 * - Your camera and mic are separate, off until you turn them on, and stopped (not just muted)
 *   when you turn them off, so the browser's camera light goes out.
 * - Media goes peer to peer between tabs (RTCPeerConnection, perfect negotiation, signalling over
 *   the presence transport). Nothing passes through a server and nothing is recorded or stored.
 * - The receiver decides what it wants, like an SFU subscription: video only from the nearest
 *   `VIDEO_LIMIT` within `VIDEO_RADIUS`, audio only within earshot. It tells the sender, which
 *   stops sending (`encodings[].active = false`), so an unwanted stream costs nothing to decode.
 * - Each remote voice plays through its own hidden `<audio>` element, whose `volume` follows
 *   distance (recomputed at `MEDIA_UPDATE_HZ`). Not through Web Audio's output: Chrome's echo
 *   canceller removes sound played by media elements from your microphone, but not sound played
 *   out of an AudioContext, so speakers would send everyone's voices back as echo. No stereo pan
 *   for the same reason (see docs/LOUNGE.md).
 * - Block closes the connection and detaches both tracks at once; mute silences audio only.
 */
import {
  CAMERA_CONSTRAINTS,
  HEARING_EDGE,
  ICE_SERVERS,
  MEDIA_UPDATE_HZ,
  MIC_CONSTRAINTS,
  NOT_LIVE,
  Negotiator,
  VIDEO_LIMIT,
  VIDEO_RADIUS,
  gainForDistance,
  isPolite,
  selectNearest,
  type LiveState,
  type SignalData,
  type SubscribeRequest,
} from './sim/media';
import type { LoungeWorld, Person } from './sim/world';

export type Device = 'camera' | 'mic';
export type DeviceStatus = 'off' | 'asking' | 'live' | 'denied' | 'missing' | 'failed';

export interface MediaEnvironment {
  getUserMedia(constraints: MediaStreamConstraints): Promise<MediaStream>;
  createPeerConnection(config: RTCConfiguration): RTCPeerConnection;
  createStream(tracks: MediaStreamTrack[]): MediaStream;
  createElement(kind: 'video' | 'audio'): HTMLMediaElement;
  createAudioContext(): AudioContext | null;
}

export interface MediaOptions {
  /** Capture size for your camera (see `CAMERA_CONSTRAINTS`). */
  camera?: keyof typeof CAMERA_CONSTRAINTS;
  /** How many people's video to decode at most. */
  videoLimit?: number;
  videoRadius?: number;
  /** Send synthetic test guests through a local peer connection, so their video is really decoded. */
  loopback?: boolean;
  /** Synthetic video size: `circle` 160 × 160 at 15 fps, or `standard` 640 × 480 at 30 fps (measuring). */
  syntheticSize?: 'circle' | 'standard';
}

/** What this browser can do; the toggles hide (and say why) when a part is missing. */
export function mediaSupport() {
  const capture = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && window.isSecureContext;
  const rtc = typeof RTCPeerConnection !== 'undefined';
  return { capture, rtc };
}

export function browserEnvironment(): MediaEnvironment {
  return {
    getUserMedia: (constraints) => navigator.mediaDevices.getUserMedia(constraints),
    createPeerConnection: (config) => new RTCPeerConnection(config),
    createStream: (tracks) => new MediaStream(tracks),
    createElement: (kind) => {
      const element = document.createElement(kind);
      element.muted = true;
      element.autoplay = true;
      if (element instanceof HTMLVideoElement) element.playsInline = true;
      return element;
    },
    createAudioContext: () => (typeof AudioContext === 'undefined' ? null : new AudioContext()),
  };
}

interface AudioPath {
  /** A hidden `<audio>` holding just this voice; its `volume` is the distance falloff. */
  element: HTMLMediaElement;
  stream: MediaStream;
  playing: boolean;
}

/** One person's incoming media: from a peer connection, or a synthetic test source. */
class Feed {
  videoTrack: MediaStreamTrack | null = null;
  audioTrack: MediaStreamTrack | null = null;
  video: HTMLMediaElement | null = null;
  audio: AudioPath | null = null;
  want: SubscribeRequest = { video: false, audio: false };
  /** When `want` was last sent; it is re-sent now and then so a lost message heals. */
  sentAt = -Infinity;
  gain = 0;
  constructor(
    readonly id: string,
    readonly request: (want: SubscribeRequest) => void,
    readonly close: () => void = () => undefined,
  ) {}
}

class PeerLink {
  readonly negotiator: Negotiator;
  readonly senders: { camera: RTCRtpSender | null; mic: RTCRtpSender | null } = { camera: null, mic: null };
  /** What the other side asked us to send. Nothing until they ask. */
  theyWant: SubscribeRequest = { video: false, audio: false };
  closed = false;
  constructor(
    readonly peerId: string,
    readonly pc: RTCPeerConnection,
    readonly feed: Feed,
    selfId: string,
    send: (data: SignalData) => void,
  ) {
    this.negotiator = new Negotiator(pc, isPolite(selfId, peerId), send, (error) => {
      if (!this.closed) console.warn('[lounge media]', error);
    });
  }
}

async function setSending(sender: RTCRtpSender | null, active: boolean, maxBitrate?: number) {
  if (!sender) return;
  const parameters = sender.getParameters();
  if (!parameters.encodings?.length) return;
  const changed = parameters.encodings.some(
    (encoding) => encoding.active !== active || (maxBitrate !== undefined && encoding.maxBitrate !== maxBitrate),
  );
  if (!changed) return;
  for (const encoding of parameters.encodings) {
    encoding.active = active;
    if (maxBitrate !== undefined) encoding.maxBitrate = maxBitrate;
  }
  await sender.setParameters(parameters).catch(() => undefined);
}

function stopElement(element: HTMLMediaElement | null) {
  if (!element) return;
  element.pause?.();
  element.srcObject = null;
}

/** Subscriptions are re-sent this often, so one lost in a race heals (an SFU would not need it). */
const SUBSCRIBE_REFRESH_MS = 2000;

/** A circle's camera needs very little: about 150 kbps at 160 × 160 and 15 fps. */
const CIRCLE_BITRATE = 150_000;

export class LoungeMedia {
  readonly status: Record<Device, DeviceStatus> = { camera: 'off', mic: 'off' };
  /** Your own camera, shown mirrored in your circle. */
  readonly localVideo: HTMLMediaElement;
  readonly links = new Map<string, PeerLink>();
  readonly feeds = new Map<string, Feed>();
  /** Whose video is being received and drawn right now. */
  shown = new Set<string>();
  /** Bumped when something the chrome shows has changed. */
  version = 0;
  /** The browser refused to start a voice without a tap (autoplay rules): ask with "Allow audio". */
  audioBlocked = false;
  private tracks: Record<Device, MediaStreamTrack | null> = { camera: null, mic: null };
  private readonly localStream: MediaStream;
  private context: AudioContext | null = null;
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly cleanups: (() => void)[] = [];
  private disposed = false;
  /** People you blocked and told (no connection either way). */
  private readonly refusing = new Set<string>();
  /** People who blocked you: never connect to them until they say otherwise. */
  private readonly refusedBy = new Set<string>();
  private readonly options: Required<MediaOptions>;

  constructor(
    readonly world: LoungeWorld,
    readonly env: MediaEnvironment = browserEnvironment(),
    options: MediaOptions = {},
  ) {
    this.options = {
      camera: options.camera ?? 'circle',
      videoLimit: options.videoLimit ?? VIDEO_LIMIT,
      videoRadius: options.videoRadius ?? VIDEO_RADIUS,
      loopback: options.loopback ?? true,
      syntheticSize: options.syntheticSize ?? 'circle',
    };
    this.localVideo = env.createElement('video');
    this.localStream = env.createStream([]);
  }

  /** Start listening to signalling and updating volumes. Returns nothing; call `dispose` to stop. */
  attach() {
    this.world.onSignal = (from, data) => this.receive(from, data);
    this.world.onLeave = (id) => this.closeLink(id);
    this.world.onModerate = () => this.update();
    this.timer = setInterval(() => this.update(), 1000 / MEDIA_UPDATE_HZ);
    if (typeof document !== 'undefined') {
      // Ready to play whoever is near. It starts suspended until the page is touched (autoplay
      // rules), so resume on the first tap or key press.
      const resume = () => {
        if (this.audioBlocked) this.allowAudio();
      };
      document.addEventListener('pointerdown', resume, true);
      document.addEventListener('keydown', resume, true);
      this.cleanups.push(() => {
        document.removeEventListener('pointerdown', resume, true);
        document.removeEventListener('keydown', resume, true);
      });
    }
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  get live(): LiveState {
    return { camera: this.status.camera === 'live', mic: this.status.mic === 'live' };
  }

  /** Turn your camera or mic on (asks the browser the first time) or off (stops the track). */
  async set(device: Device, on: boolean) {
    // A tap on a toggle is a gesture: let any refused voices start now.
    if (this.audioBlocked) this.allowAudio();
    if (!on) return this.stop(device);
    if (this.status[device] === 'live' || this.status[device] === 'asking') return;
    this.status[device] = 'asking';
    this.changed();
    let stream: MediaStream;
    try {
      stream = await this.env.getUserMedia(
        device === 'camera' ? { video: CAMERA_CONSTRAINTS[this.options.camera] } : { audio: MIC_CONSTRAINTS },
      );
    } catch (error) {
      const name = (error as { name?: string })?.name;
      this.status[device] =
        name === 'NotAllowedError' || name === 'SecurityError'
          ? 'denied'
          : name === 'NotFoundError' || name === 'OverconstrainedError'
            ? 'missing'
            : 'failed';
      this.changed();
      return;
    }
    const track = (device === 'camera' ? stream.getVideoTracks() : stream.getAudioTracks())[0] ?? null;
    // Turned off (or the page closed) while the browser was asking: let it go at once.
    if (!track || this.disposed || this.status[device] !== 'asking') {
      for (const extra of stream.getTracks()) extra.stop();
      if (!this.disposed && this.status[device] === 'asking') this.status[device] = 'failed';
      this.changed();
      return;
    }
    // Revoked permission or an unplugged device ends the track; treat it as turned off.
    track.addEventListener('ended', () => {
      if (this.tracks[device] === track) this.stop(device);
    });
    this.tracks[device] = track;
    this.localStream.addTrack(track);
    if (device === 'camera') {
      this.localVideo.srcObject = this.env.createStream([track]);
      void this.localVideo.play?.().catch(() => undefined);
    }
    this.status[device] = 'live';
    for (const link of this.links.values()) this.sendTrack(link, device);
    this.announce();
  }

  /** The current track for a device, for tests and the measurement harness. */
  track(device: Device) {
    return this.tracks[device];
  }

  private stop(device: Device) {
    const track = this.tracks[device];
    this.tracks[device] = null;
    if (track) {
      track.stop();
      this.localStream.removeTrack(track);
    }
    if (device === 'camera') stopElement(this.localVideo);
    for (const link of this.links.values()) void link.senders[device]?.replaceTrack(null).catch(() => undefined);
    this.status[device] = 'off';
    this.announce();
  }

  private announce() {
    this.world.setLive(this.live);
    this.update();
    this.changed();
  }

  private changed() {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  /** Start every voice the browser refused to autoplay. Call from a tap or key press. */
  allowAudio() {
    this.audioBlocked = false;
    for (const feed of this.feeds.values()) {
      const audio = feed.audio;
      if (audio?.playing) this.play(audio);
    }
    this.changed();
  }

  private play(audio: AudioPath) {
    const started = audio.element.play?.();
    if (!started) return;
    started.catch((error: { name?: string }) => {
      if (error?.name !== 'NotAllowedError' || this.disposed || this.audioBlocked) return;
      this.audioBlocked = true;
      this.changed();
    });
  }

  /** Only the synthetic test guests use Web Audio (to make their tone); voices never play through it. */
  private async toneContext() {
    if (this.disposed) return null;
    this.context ??= this.env.createAudioContext();
    if (this.context?.state === 'suspended') await this.context.resume().catch(() => undefined);
    return this.context;
  }

  // ---------- Peer connections ----------

  private ensureLink(peerId: string) {
    const existing = this.links.get(peerId);
    if (existing) return existing;
    const pc = this.env.createPeerConnection({ iceServers: ICE_SERVERS });
    const feed = new Feed(peerId, (want) => this.world.signal(peerId, { subscribe: want }));
    const link = new PeerLink(peerId, pc, feed, this.world.self.id, (data) => this.world.signal(peerId, data));
    this.links.set(peerId, link);
    this.feeds.set(peerId, feed);
    pc.onnegotiationneeded = () => void link.negotiator.negotiate();
    pc.onicecandidate = (event) => link.negotiator.candidate(event.candidate);
    pc.onsignalingstatechange = () => {
      if (pc.signalingState === 'stable') this.applySending(link);
    };
    pc.ontrack = (event) => {
      if (link.closed) return;
      if (event.track.kind === 'video') feed.videoTrack = event.track;
      else {
        feed.audioTrack = event.track;
        this.attachAudio(feed);
      }
      this.update();
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') this.closeLink(peerId);
    };
    for (const device of ['camera', 'mic'] as const) this.sendTrack(link, device);
    return link;
  }

  private sendTrack(link: PeerLink, device: Device) {
    const track = this.tracks[device];
    if (!track || link.closed) return;
    const sender = link.senders[device];
    if (sender) void sender.replaceTrack(track).then(() => this.applySending(link), () => undefined);
    else link.senders[device] = link.pc.addTrack(track, this.localStream);
    this.applySending(link);
  }

  /** Send only what the other side asked for. */
  private applySending(link: PeerLink) {
    if (link.closed) return;
    void setSending(link.senders.camera, link.theyWant.video, this.options.camera === 'circle' ? CIRCLE_BITRATE : undefined);
    void setSending(link.senders.mic, link.theyWant.audio);
  }

  private receive(from: string, data: SignalData) {
    if (this.disposed || this.world.blocked.has(from)) return;
    if ('bye' in data) {
      if (data.bye) {
        this.refusedBy.add(from);
        this.closeLink(from);
      } else this.refusedBy.delete(from);
      return;
    }
    if ('description' in data) this.refusedBy.delete(from);
    if ('subscribe' in data) {
      // Their subscription can arrive before our side has opened the connection (both turned
      // live at once): open it now rather than drop the request.
      const link = this.links.get(from) ?? (this.world.peers.has(from) ? this.ensureLink(from) : null);
      if (!link) return;
      link.theyWant = data.subscribe;
      this.applySending(link);
      return;
    }
    void this.ensureLink(from).negotiator.receive(data);
  }

  /** Close a connection and detach everything it carried. */
  closeLink(peerId: string) {
    const link = this.links.get(peerId);
    if (link) {
      link.closed = true;
      link.pc.onnegotiationneeded = link.pc.onicecandidate = link.pc.ontrack = null;
      link.pc.onsignalingstatechange = link.pc.onconnectionstatechange = null;
      link.pc.close();
      this.links.delete(peerId);
    }
    const feed = this.feeds.get(peerId);
    if (feed) this.dropFeed(feed);
  }

  private dropFeed(feed: Feed) {
    this.detachVideo(feed);
    this.detachAudio(feed);
    feed.videoTrack = feed.audioTrack = null;
    feed.close();
    this.feeds.delete(feed.id);
    this.shown.delete(feed.id);
  }

  // ---------- Attaching and detaching ----------

  private attachVideo(feed: Feed) {
    if (feed.video || !feed.videoTrack) return;
    const element = this.env.createElement('video');
    element.srcObject = this.env.createStream([feed.videoTrack]);
    void element.play?.().catch(() => undefined);
    feed.video = element;
  }

  private detachVideo(feed: Feed) {
    stopElement(feed.video);
    feed.video = null;
  }

  private attachAudio(feed: Feed) {
    if (feed.audio || !feed.audioTrack) return;
    const element = this.env.createElement('audio');
    element.muted = false;
    element.volume = 0;
    feed.audio = { element, stream: this.env.createStream([feed.audioTrack]), playing: false };
  }

  private detachAudio(feed: Feed) {
    if (!feed.audio) return;
    stopElement(feed.audio.element);
    feed.audio = null;
  }

  // ---------- Every 50 ms: who to connect to, whom to see, how loud ----------

  update(now = performance.now()) {
    if (this.disposed) return;
    const world = this.world;
    const people = new Map<string, Person>();
    for (const person of world.people(now)) if (!world.blocked.has(person.id)) people.set(person.id, person);
    const self = world.self;

    // Block: drop their media at once and tell them not to connect; unblock lifts that.
    for (const id of world.blocked) {
      if (this.refusing.has(id)) continue;
      this.closeLink(id);
      this.refusing.add(id);
      if (world.peers.has(id)) world.signal(id, { bye: true });
    }
    for (const id of this.refusing) {
      if (world.blocked.has(id)) continue;
      this.refusing.delete(id);
      world.signal(id, { bye: false });
    }

    // Connect to everyone present while either of you is live; drop the rest.
    const wanted = (id: string) => {
      const peer = world.peers.get(id);
      return Boolean(
        peer && !world.blocked.has(id) && !this.refusedBy.has(id) && (this.live.camera || this.live.mic || peer.live.camera || peer.live.mic),
      );
    };
    for (const id of world.peers.keys()) if (wanted(id) && !this.links.has(id)) this.ensureLink(id);
    for (const id of this.links.keys()) if (!wanted(id)) this.closeLink(id);
    for (const feed of [...this.feeds.values()]) if (!people.has(feed.id)) this.closeLink(feed.id);

    // Video: the nearest few within reach whose camera is on.
    const candidates: Person[] = [];
    for (const feed of this.feeds.values()) {
      const person = people.get(feed.id);
      if (person?.live.camera) candidates.push(person);
    }
    this.shown = selectNearest(self, candidates, this.options.videoLimit, this.options.videoRadius, this.shown);

    for (const feed of this.feeds.values()) {
      const person = people.get(feed.id);
      const distance = person ? Math.hypot(person.x - self.x, person.z - self.z) : Infinity;
      const hearing = Boolean(person?.live.mic) && !world.muted.has(feed.id) && distance < HEARING_EDGE;
      const want = { video: this.shown.has(feed.id), audio: hearing };
      if (want.video !== feed.want.video || want.audio !== feed.want.audio || now - feed.sentAt > SUBSCRIBE_REFRESH_MS) {
        feed.want = want;
        feed.sentAt = now;
        feed.request(want);
      }
      if (want.video) this.attachVideo(feed);
      else this.detachVideo(feed);
      feed.gain = hearing ? gainForDistance(distance) : 0;
      const audio = feed.audio;
      if (audio) {
        audio.element.volume = feed.gain;
        // Beyond earshot (or muted) the voice is detached from its element, not just turned down.
        if (hearing && !audio.playing) {
          audio.element.srcObject = audio.stream;
          audio.playing = true;
          this.play(audio);
        } else if (!hearing && audio.playing) {
          stopElement(audio.element);
          audio.playing = false;
        }
      }
    }
  }

  /** The video to draw in someone's circle, or null for their avatar picture. */
  videoFor(id: string): HTMLMediaElement | null {
    const element = id === this.world.self.id ? (this.tracks.camera ? this.localVideo : null) : (this.feeds.get(id)?.video ?? null);
    if (!element || element.readyState < 2) return null;
    return element;
  }

  /** Everyone whose circle shows video right now: you (mirrored) and the people being received. */
  videoIds() {
    const ids = this.tracks.camera ? [this.world.self.id] : [];
    for (const id of this.shown) ids.push(id);
    return ids;
  }

  // ---------- Synthetic test guests (measuring only) ----------

  /** Give each test guest a looping canvas video and a quiet tone, sent through a local peer connection. */
  async addSynthetic(guests: readonly Person[]) {
    const context = await this.toneContext();
    for (const [index, guest] of guests.entries()) {
      if (this.feeds.has(guest.id)) continue;
      const viaLoopback = this.options.loopback && typeof RTCPeerConnection !== 'undefined';
      // Through a loopback the encoder needs frames all along; directly, frames run only while shown.
      const source = syntheticSource(index, context, viaLoopback, this.options.syntheticSize === 'standard');
      if (!source) continue;
      let pair: Awaited<ReturnType<typeof loopback>> | null = null;
      const feed = new Feed(
        guest.id,
        (want) => {
          if (pair) {
            void setSending(pair.senders.video, want.video, this.options.syntheticSize === 'circle' ? CIRCLE_BITRATE : undefined);
            void setSending(pair.senders.audio, want.audio);
          } else if (!viaLoopback) source.setRunning(want.video);
        },
        () => {
          pair?.close();
          source.stop();
        },
      );
      this.feeds.set(guest.id, feed);
      if (viaLoopback) {
        pair = await loopback(source.tracks);
        feed.videoTrack = pair.received.video;
        feed.audioTrack = pair.received.audio;
        feed.request(feed.want);
      } else {
        feed.videoTrack = source.tracks.video;
        feed.audioTrack = source.tracks.audio;
      }
      this.attachAudio(feed);
    }
    this.update();
  }

  /** Numbers for tests and measuring: what is shown, how loud, what is connected. */
  debug() {
    const feeds: Record<string, { gain: number; playing: boolean; video: boolean; volume: number | null; want: SubscribeRequest }> = {};
    for (const feed of this.feeds.values()) {
      feeds[feed.id] = {
        gain: feed.gain,
        playing: feed.audio?.playing ?? false,
        video: Boolean(feed.video),
        volume: feed.audio && feed.audio.element.srcObject ? feed.audio.element.volume : null,
        want: feed.want,
      };
    }
    const links: Record<string, { state: string; theyWant: SubscribeRequest; ignored: number; yielded: number; polite: boolean }> = {};
    for (const [id, link] of this.links) {
      links[id] = {
        state: link.pc.connectionState,
        theyWant: link.theyWant,
        ignored: link.negotiator.ignored,
        yielded: link.negotiator.yielded,
        polite: link.negotiator.polite,
      };
    }
    return {
      status: { ...this.status },
      tracks: {
        camera: this.tracks.camera?.readyState ?? null,
        mic: this.tracks.mic?.readyState ?? null,
        cameraSettings: this.tracks.camera?.getSettings?.() ?? null,
      },
      shown: [...this.shown],
      feeds,
      links,
      audioBlocked: this.audioBlocked,
    };
  }

  dispose() {
    this.disposed = true;
    if (this.timer) clearInterval(this.timer);
    for (const cleanup of this.cleanups) cleanup();
    for (const id of [...this.links.keys()]) this.closeLink(id);
    for (const feed of [...this.feeds.values()]) this.dropFeed(feed);
    for (const device of ['camera', 'mic'] as const) {
      this.tracks[device]?.stop();
      this.tracks[device] = null;
      this.status[device] = 'off';
    }
    stopElement(this.localVideo);
    if (this.world.onSignal) this.world.onSignal = null;
    this.world.onLeave = this.world.onModerate = null;
    void this.context?.close().catch(() => undefined);
    this.context = null;
    this.world.live = NOT_LIVE;
  }
}

/**
 * A looping canvas animation and a quiet tone, standing in for a camera and mic: 160 × 160 at
 * 15 fps, or (`large`) 640 × 480 at 30 fps, what a camera gives with no constraints.
 */
function syntheticSource(index: number, context: AudioContext | null, running: boolean, large = false) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const fps = large ? 30 : 15;
  canvas.width = large ? 640 : 160;
  canvas.height = large ? 480 : 160;
  const draw = canvas.getContext('2d');
  if (!draw || !('captureStream' in canvas)) return null;
  // Draw in a 160 × 160 space, centred and scaled to the canvas.
  const scale = canvas.height / 160;
  draw.setTransform(scale, 0, 0, scale, (canvas.width - 160 * scale) / 2, 0);
  const hue = (index * 67) % 360;
  let frame = 0;
  const paint = () => {
    frame += 1;
    const t = frame / fps;
    draw.fillStyle = `hsl(${(hue + t * 20) % 360} 45% 62%)`;
    draw.fillRect(-160, 0, 480, 160);
    draw.fillStyle = '#f3dccb';
    draw.beginPath();
    draw.arc(80 + Math.sin(t * 1.3) * 10, 74 + Math.cos(t) * 4, 38, 0, Math.PI * 2);
    draw.fill();
    draw.fillStyle = '#272a25';
    const blink = frame % (fps * 3) < 3 ? 1 : 5;
    draw.fillRect(64 + Math.sin(t * 1.3) * 10, 66, 6, blink);
    draw.fillRect(90 + Math.sin(t * 1.3) * 10, 66, 6, blink);
    draw.fillRect(70 + Math.sin(t * 1.3) * 10, 92 + Math.sin(t * 6) * 2, 20, 4);
  };
  paint();
  let timer: ReturnType<typeof setInterval> | null = null;
  const setRunning = (running: boolean) => {
    if (running && !timer) timer = setInterval(paint, 1000 / fps);
    if (!running && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
  setRunning(running);
  const video = canvas.captureStream(fps).getVideoTracks()[0];
  let audio: MediaStreamTrack | null = null;
  let oscillator: OscillatorNode | null = null;
  if (context) {
    oscillator = context.createOscillator();
    oscillator.frequency.value = 196 + index * 49;
    const quiet = context.createGain();
    quiet.gain.value = 0.04;
    const destination = context.createMediaStreamDestination();
    oscillator.connect(quiet).connect(destination);
    oscillator.start();
    audio = destination.stream.getAudioTracks()[0] ?? null;
  }
  return {
    tracks: { video, audio },
    setRunning,
    stop() {
      setRunning(false);
      video.stop();
      audio?.stop();
      oscillator?.stop();
    },
  };
}

/** Send tracks through a pair of peer connections in this page, so they are encoded and decoded. */
async function loopback(tracks: { video: MediaStreamTrack; audio: MediaStreamTrack | null }) {
  const sending = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  const receiving = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  sending.onicecandidate = (event) => void receiving.addIceCandidate(event.candidate ?? undefined).catch(() => undefined);
  receiving.onicecandidate = (event) => void sending.addIceCandidate(event.candidate ?? undefined).catch(() => undefined);
  const received: { video: MediaStreamTrack | null; audio: MediaStreamTrack | null } = { video: null, audio: null };
  const arrived = new Promise<void>((resolve) => {
    receiving.ontrack = (event) => {
      if (event.track.kind === 'video') received.video = event.track;
      else received.audio = event.track;
      if (received.video && (received.audio || !tracks.audio)) resolve();
    };
  });
  const stream = new MediaStream([tracks.video, ...(tracks.audio ? [tracks.audio] : [])]);
  const senders = {
    video: sending.addTrack(tracks.video, stream),
    audio: tracks.audio ? sending.addTrack(tracks.audio, stream) : null,
  };
  await sending.setLocalDescription();
  await receiving.setRemoteDescription(sending.localDescription!);
  await receiving.setLocalDescription();
  await sending.setRemoteDescription(receiving.localDescription!);
  await arrived;
  return {
    senders,
    received: received as { video: MediaStreamTrack; audio: MediaStreamTrack | null },
    close() {
      sending.close();
      receiving.close();
    },
  };
}
