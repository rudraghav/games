import { describe, expect, it } from 'vitest';
import { LoungeMedia, type MediaEnvironment } from '../lounge-media';
import {
  HEARING_EDGE,
  HEARING_FULL,
  Negotiator,
  VIDEO_LIMIT,
  VIDEO_RADIUS,
  gainForDistance,
  isPolite,
  parseSignal,
  selectNearest,
  type NegotiablePeer,
  type SignalData,
} from './media';
import { EARSHOT, parseWire, type PresenceChannel, type PresenceEvent } from './presence';
import { LoungeWorld } from './world';

describe('proximity volume', () => {
  it('is full up close, falls smoothly and is silent from the chat-bubble radius on', () => {
    expect(HEARING_EDGE).toBe(EARSHOT);
    expect(gainForDistance(0)).toBe(1);
    expect(gainForDistance(HEARING_FULL)).toBe(1);
    expect(gainForDistance((HEARING_FULL + HEARING_EDGE) / 2)).toBeCloseTo(0.5, 5);
    expect(gainForDistance(HEARING_EDGE)).toBe(0);
    expect(gainForDistance(20)).toBe(0);
    expect(gainForDistance(Number.NaN)).toBe(0);
    let previous = 1;
    for (let distance = HEARING_FULL; distance <= HEARING_EDGE; distance += 0.25) {
      const gain = gainForDistance(distance);
      expect(gain).toBeLessThanOrEqual(previous);
      // No step bigger than a smooth curve allows: at most 0.08 per quarter unit.
      expect(previous - gain).toBeLessThan(0.08);
      previous = gain;
    }
  });

});

describe('whose video to receive', () => {
  const self = { x: 0, z: 0 };
  const ring = Array.from({ length: 10 }, (_, index) => ({ id: `p${index}`, x: index + 0.5, z: 0 }));

  it('takes the nearest few within the radius', () => {
    const shown = selectNearest(self, ring, VIDEO_LIMIT, VIDEO_RADIUS);
    expect([...shown]).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
    expect(selectNearest(self, ring, 3, 2)).toEqual(new Set(['p0', 'p1']));
    expect(selectNearest(self, ring, 0, 99).size).toBe(0);
  });

  it('keeps someone already shown a little longer, so circles do not flicker', () => {
    const edge = [{ id: 'far', x: VIDEO_RADIUS + 0.5, z: 0 }];
    expect(selectNearest(self, edge, 6, VIDEO_RADIUS).size).toBe(0);
    expect(selectNearest(self, edge, 6, VIDEO_RADIUS, new Set(['far']))).toEqual(new Set(['far']));
    const tie = [
      { id: 'a', x: 3, z: 0 },
      { id: 'b', x: 3.2, z: 0 },
    ];
    // b is shown and only slightly further: it keeps its place over a newcomer.
    expect(selectNearest(self, tie, 1, VIDEO_RADIUS, new Set(['b']))).toEqual(new Set(['b']));
  });
});

describe('signalling messages', () => {
  it('accepts only well-formed offers, answers, candidates, subscriptions and byes', () => {
    expect(parseSignal({ description: { type: 'offer', sdp: 'v=0' } })).toEqual({ description: { type: 'offer', sdp: 'v=0' } });
    expect(parseSignal({ description: { type: 'pranswer', sdp: 'v=0' } })).toBeNull();
    expect(parseSignal({ description: { type: 'offer', sdp: 'x'.repeat(70_000) } })).toBeNull();
    expect(parseSignal({ candidate: null })).toEqual({ candidate: null });
    expect(parseSignal({ candidate: { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0 } })).toEqual({
      candidate: { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0 },
    });
    expect(parseSignal({ candidate: { candidate: 7 } })).toBeNull();
    expect(parseSignal({ subscribe: { video: true, audio: false } })).toEqual({ subscribe: { video: true, audio: false } });
    expect(parseSignal({ subscribe: { video: 'yes', audio: false } })).toBeNull();
    expect(parseSignal({ bye: true })).toEqual({ bye: true });
    expect(parseSignal({ script: 'alert(1)' })).toBeNull();
    expect(parseWire({ type: 'signal', from: 'a', to: 'b', data: { bye: false } })).toEqual({
      type: 'signal',
      from: 'a',
      to: 'b',
      data: { bye: false },
    });
    expect(parseWire({ type: 'signal', from: 'a', data: { bye: true } })).toBeNull();
  });
});

/** Just enough of an RTCPeerConnection's signalling states to exercise perfect negotiation. */
class FakePeer implements NegotiablePeer {
  signalingState: RTCSignalingState = 'stable';
  localDescription: { type: RTCSdpType; sdp: string } | null = null;
  agreed: string | null = null;
  rollbacks = 0;
  private offers = 0;
  constructor(readonly name: string) {}

  async setLocalDescription() {
    await Promise.resolve();
    if (this.signalingState === 'stable') {
      this.offers += 1;
      this.localDescription = { type: 'offer', sdp: `offer-${this.name}-${this.offers}` };
      this.signalingState = 'have-local-offer';
    } else if (this.signalingState === 'have-remote-offer') {
      this.localDescription = { type: 'answer', sdp: `answer-${this.name}` };
      this.signalingState = 'stable';
    } else throw new Error(`setLocalDescription in ${this.signalingState}`);
  }

  async setRemoteDescription(description: RTCSessionDescriptionInit) {
    await Promise.resolve();
    if (description.type === 'offer') {
      // Implicit rollback, as browsers do for the polite side.
      if (this.signalingState === 'have-local-offer') this.rollbacks += 1;
      else if (this.signalingState !== 'stable') throw new Error(`offer in ${this.signalingState}`);
      this.signalingState = 'have-remote-offer';
      this.agreed = description.sdp ?? null;
    } else if (description.type === 'answer') {
      if (this.signalingState !== 'have-local-offer') throw new Error(`answer in ${this.signalingState}`);
      this.signalingState = 'stable';
      this.agreed = this.localDescription?.sdp ?? null;
    }
  }

  async addIceCandidate() {}
}

async function settle(queues: [SignalData[], Negotiator][]) {
  for (let round = 0; round < 50; round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    let moved = false;
    for (const [queue, negotiator] of queues) {
      while (queue.length) {
        moved = true;
        await negotiator.receive(queue.shift()!);
      }
    }
    if (!moved) return;
  }
}

describe('perfect negotiation', () => {
  it('agrees on one polite side', () => {
    expect(isPolite('a', 'b')).not.toBe(isPolite('b', 'a'));
  });

  it('settles crossing offers: the impolite side ignores, the polite side gives way and answers', async () => {
    const errors: unknown[] = [];
    const peerA = new FakePeer('a');
    const peerB = new FakePeer('b');
    const toA: SignalData[] = [];
    const toB: SignalData[] = [];
    const a = new Negotiator(peerA, isPolite('a', 'b'), (data) => toB.push(data), (error) => errors.push(error));
    const b = new Negotiator(peerB, isPolite('b', 'a'), (data) => toA.push(data), (error) => errors.push(error));
    // Both add a track at the same moment: glare.
    await Promise.all([a.negotiate(), b.negotiate()]);
    await settle([
      [toA, a],
      [toB, b],
    ]);
    expect(errors).toEqual([]);
    expect(peerA.signalingState).toBe('stable');
    expect(peerB.signalingState).toBe('stable');
    const polite = a.polite ? a : b;
    const impolite = a.polite ? b : a;
    expect(impolite.ignored).toBe(1);
    expect(polite.yielded).toBe(1);
    // Both ended on the impolite side's offer.
    const impoliteName = impolite === a ? 'a' : 'b';
    expect(peerA.agreed).toBe(`offer-${impoliteName}-1`);
    expect(peerB.agreed).toBe(`offer-${impoliteName}-1`);
  });

  it('renegotiates later without collisions', async () => {
    const peerA = new FakePeer('a');
    const peerB = new FakePeer('b');
    const toA: SignalData[] = [];
    const toB: SignalData[] = [];
    const a = new Negotiator(peerA, false, (data) => toB.push(data));
    const b = new Negotiator(peerB, true, (data) => toA.push(data));
    await b.negotiate();
    await settle([
      [toA, a],
      [toB, b],
    ]);
    expect(peerA.agreed).toBe('offer-b-1');
    await a.negotiate();
    await settle([
      [toA, a],
      [toB, b],
    ]);
    expect(peerB.agreed).toBe('offer-a-1');
    expect([a.ignored, b.yielded, peerA.signalingState, peerB.signalingState]).toEqual([0, 0, 'stable', 'stable']);
  });
});

// ---------- The media manager with fake browser parts ----------

class FakeTrack {
  readyState: MediaStreamTrackState = 'live';
  enabled = true;
  private ended: (() => void)[] = [];
  constructor(readonly kind: 'audio' | 'video') {}
  stop() {
    this.readyState = 'ended';
  }
  addEventListener(_type: string, listener: () => void) {
    this.ended.push(listener);
  }
  getSettings() {
    return { width: 160, height: 160 };
  }
}

function fakeStream(tracks: FakeTrack[]) {
  const list = [...tracks];
  return {
    getTracks: () => list,
    getVideoTracks: () => list.filter((track) => track.kind === 'video'),
    getAudioTracks: () => list.filter((track) => track.kind === 'audio'),
    addTrack: (track: FakeTrack) => list.push(track),
    removeTrack: (track: FakeTrack) => list.splice(list.indexOf(track), 1),
  };
}

class FakeSender {
  replaced: (FakeTrack | null)[] = [];
  constructor(public track: FakeTrack | null) {}
  async replaceTrack(track: FakeTrack | null) {
    this.replaced.push(track);
    this.track = track;
  }
  getParameters() {
    return { encodings: [{ active: true }] };
  }
  async setParameters() {}
}

class FakeConnection {
  signalingState: RTCSignalingState = 'stable';
  connectionState = 'new';
  localDescription = null;
  closed = false;
  senders: FakeSender[] = [];
  ontrack: ((event: { track: FakeTrack }) => void) | null = null;
  onnegotiationneeded = null;
  onicecandidate = null;
  onsignalingstatechange = null;
  onconnectionstatechange = null;
  addTrack(track: FakeTrack) {
    const sender = new FakeSender(track);
    this.senders.push(sender);
    return sender;
  }
  close() {
    this.closed = true;
    this.connectionState = 'closed';
  }
  async setLocalDescription() {}
  async setRemoteDescription() {}
  async addIceCandidate() {}
}

function fakeParam() {
  return {
    value: 0,
    setTargetAtTime(value: number) {
      this.value = value;
    },
  };
}

function fakeNode<T extends object>(extra: T) {
  return { ...extra, connected: 0, connect(node: unknown) { this.connected += 1; return node; }, disconnect() { this.connected = 0; } };
}

type FakeElement = { srcObject: unknown; readyState: number; volume: number; muted: boolean; playCalls: number };

function fakeEnvironment(refuseAutoplay = false) {
  const connections: FakeConnection[] = [];
  const elements: FakeElement[] = [];
  const environment = {
    getUserMedia: async (constraints: MediaStreamConstraints) => fakeStream([new FakeTrack(constraints.video ? 'video' : 'audio')]),
    createPeerConnection: () => {
      const connection = new FakeConnection();
      connections.push(connection);
      return connection;
    },
    createStream: (tracks: FakeTrack[]) => fakeStream(tracks),
    createElement: () => {
      const element = {
        srcObject: null as unknown,
        readyState: 4,
        volume: 1,
        muted: true,
        playCalls: 0,
        play() {
          element.playCalls += 1;
          return refuseAutoplay && element.playCalls === 1
            ? Promise.reject(Object.assign(new Error('autoplay'), { name: 'NotAllowedError' }))
            : Promise.resolve();
        },
        pause: () => undefined,
      };
      elements.push(element);
      return element;
    },
    createAudioContext: () => ({
      state: 'running',
      currentTime: 0,
      destination: {},
      resume: async () => undefined,
      close: async () => undefined,
      createMediaStreamSource: () => fakeNode({}),
      createGain: () => fakeNode({ gain: fakeParam() }),
      createStereoPanner: () => fakeNode({ pan: fakeParam() }),
    }),
  };
  return { environment: environment as unknown as MediaEnvironment, connections, elements };
}

class FakeChannel implements PresenceChannel {
  readonly sent: { to: string; data: SignalData }[] = [];
  private listener: ((event: PresenceEvent) => void) | null = null;
  join() {}
  move() {}
  say() {}
  leave() {}
  setLive() {}
  signal(to: string, data: SignalData) {
    this.sent.push({ to, data });
  }
  subscribe(listener: (event: PresenceEvent) => void) {
    this.listener = listener;
    return () => undefined;
  }
  emit(event: PresenceEvent) {
    this.listener?.(event);
  }
}

function lounge(refuseAutoplay = false) {
  const channel = new FakeChannel();
  const world = new LoungeWorld({ seed: 1, crowd: 0, identity: { id: 'me', name: 'Me', avatar: 0, frame: null }, channel });
  world.connect();
  const fakes = fakeEnvironment(refuseAutoplay);
  const media = new LoungeMedia(world, fakes.environment);
  media.attach();
  const peerAt = { x: world.self.x + 1, z: world.self.z };
  channel.emit({ kind: 'state', who: { id: 'zed', name: 'Zed', avatar: 1, frame: null }, at: peerAt, live: { camera: true, mic: true } });
  return { channel, world, media, ...fakes, peerAt };
}

describe('the media manager', () => {
  it('connects to a live neighbour, plays them by distance and subscribes only to what is near', async () => {
    const { world, media, connections, channel, peerAt, elements } = lounge();
    media.update();
    expect(connections).toHaveLength(1);
    const connection = connections[0];
    connection.ontrack!({ track: new FakeTrack('video') });
    connection.ontrack!({ track: new FakeTrack('audio') });
    media.update();
    const near = media.debug().feeds.zed;
    expect(near).toMatchObject({ gain: 1, volume: 1, playing: true, video: true, want: { video: true, audio: true } });
    expect(media.videoIds()).toContain('zed');
    // The voice plays through its own unmuted <audio> element (never through Web Audio).
    const voice = elements.find((element) => !element.muted)!;
    expect(voice.srcObject).not.toBeNull();

    world.self.x = peerAt.x + 4.5;
    media.update();
    expect(media.debug().feeds.zed.gain).toBeCloseTo(0.5, 5);
    expect(voice.volume).toBeCloseTo(0.5, 5);

    // Beyond earshot: silent, detached from its element, and the sender is asked to stop the audio.
    world.self.x = peerAt.x + 8;
    media.update();
    expect(media.debug().feeds.zed).toMatchObject({ gain: 0, volume: null, playing: false, video: true });
    expect(voice.srcObject).toBeNull();
    expect(channel.sent.at(-1)).toEqual({ to: 'zed', data: { subscribe: { video: true, audio: false } } });

    // Beyond the video radius: the circle goes back to the avatar.
    world.self.x = peerAt.x + 12;
    media.update();
    expect(media.debug().feeds.zed.video).toBe(false);
    expect(channel.sent.at(-1)).toEqual({ to: 'zed', data: { subscribe: { video: false, audio: false } } });
    media.dispose();
  });

  it('mutes audio only, and block detaches both tracks at once and ignores their signalling', async () => {
    const { world, media, connections, channel, elements } = lounge();
    media.update();
    const connection = connections[0];
    connection.ontrack!({ track: new FakeTrack('video') });
    connection.ontrack!({ track: new FakeTrack('audio') });
    media.update();

    world.mute('zed', true);
    expect(media.debug().feeds.zed).toMatchObject({ gain: 0, playing: false, video: true });
    world.mute('zed', false);
    expect(media.debug().feeds.zed).toMatchObject({ gain: 1, playing: true });

    const attached = elements.filter((element) => element.srcObject !== null).length;
    expect(attached).toBeGreaterThan(0);
    world.block('zed', true);
    expect(connection.closed).toBe(true);
    expect(media.debug().feeds.zed).toBeUndefined();
    expect(media.videoIds()).not.toContain('zed');
    expect(elements.filter((element) => element.srcObject !== null)).toHaveLength(0);
    expect(channel.sent.at(-1)).toEqual({ to: 'zed', data: { bye: true } });

    // Their offers are ignored: no new connection.
    channel.emit({ kind: 'signal', from: 'zed', data: { description: { type: 'offer', sdp: 'v=0' } } });
    media.update();
    expect(connections).toHaveLength(1);

    // Unblocking says so, and they may connect again.
    world.block('zed', false);
    expect(channel.sent.some((entry) => 'bye' in entry.data && entry.data.bye === false)).toBe(true);
    expect(connections).toHaveLength(2);
    media.dispose();
  });

  it('opens the connection for a subscription that arrives first, and re-sends its own subscriptions', () => {
    const { media, connections, channel } = lounge();
    // Their subscribe races ahead of our own update: it must not be dropped.
    channel.emit({ kind: 'signal', from: 'zed', data: { subscribe: { video: true, audio: true } } });
    expect(connections).toHaveLength(1);
    expect(media.debug().links.zed.theyWant).toEqual({ video: true, audio: true });
    const start = 1_000_000;
    media.update(start);
    const sent = () => channel.sent.filter((entry) => 'subscribe' in entry.data).length;
    const first = sent();
    media.update(start + 500);
    expect(sent()).toBe(first);
    media.update(start + 2600);
    expect(sent()).toBe(first + 1);
    media.dispose();
  });

  it('turning the camera off stops the track and stops sending it', async () => {
    const { media, connections } = lounge();
    media.update();
    await media.set('camera', true);
    expect(media.status.camera).toBe('live');
    expect(media.world.live.camera).toBe(true);
    const track = media.track('camera')!;
    const sender = connections[0].senders[0];
    expect(sender.track).toBe(track);
    await media.set('camera', false);
    expect(track.readyState).toBe('ended');
    expect(sender.replaced.at(-1)).toBeNull();
    expect(media.status.camera).toBe('off');
    expect(media.world.live.camera).toBe(false);
    media.dispose();
  });

  it('asks to allow audio when the browser refuses to autoplay a voice, and plays it after a tap', async () => {
    const { media, connections } = lounge(true);
    media.update();
    connections[0].ontrack!({ track: new FakeTrack('audio') });
    media.update();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(media.audioBlocked).toBe(true);
    media.allowAudio();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(media.audioBlocked).toBe(false);
    expect(media.debug().feeds.zed.playing).toBe(true);
    media.dispose();
  });

  it('reports a denied permission without retrying on its own', async () => {
    const { media, environment } = lounge();
    let asked = 0;
    environment.getUserMedia = async () => {
      asked += 1;
      throw Object.assign(new Error('denied'), { name: 'NotAllowedError' });
    };
    await media.set('mic', true);
    expect(media.status.mic).toBe('denied');
    media.update();
    expect(asked).toBe(1);
    media.dispose();
  });
});
