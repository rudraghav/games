// Entirely offline. The only input is a generated waveform, the only output is
// the user's local speakers. Neither the real relay nor device access is bundled.
const tunes: Record<string, number[]> = {
  mira: [587.33, 739.99, 880],
  dev: [293.66, 246.94, 220],
  ravi: [392, 493.88, 587.33],
  nila: [880, 739.99, 659.25],
};
let serial = 0;
let canHear: (token: string, id: string, grant?: string) => boolean = () => true;
export function useRoster(check: typeof canHear) {
  canHear = check;
}
export function listen(visible: boolean) {
  if (!active) return;
  const context = active.context;
  void (visible ? context.resume() : context.suspend()).catch(() => {});
}
let active: { id: string; context: AudioContext } | undefined;
export const joined = (id?: string | null) => Boolean(active && active.id === id);

export const voice = {
  async join(signal: AbortSignal, grantId?: string) {
    signal.throwIfAborted();
    if (active) await voice.leave(active.id);
    signal.throwIfAborted();
    const context = new AudioContext();
    const id = grantId ?? 'rehearsal-' + ++serial;
    active = { id, context };
    signal.addEventListener('abort', () => void voice.leave(id), { once: true });
    // Begin in the join gesture. A blocked context is retried by the real Allow audio button.
    void context.resume().catch(() => {});
    return { voiceId: id, token: id, url: 'offline', camera: true };
  },
  async leave(id: string) {
    if (active?.id !== id) return;
    const { context } = active;
    active = undefined;
    await context.close().catch(() => {});
  },
};

// Simulate a microphone with a softly pulsing A. The stream passes through the
// real local meter and real push-to-talk gate before a loopback can hear it.
export async function sampleStream() {
  if (!active) throw new Error('Rehearsal ended.');
  const { context } = active;
  const destination = context.createMediaStreamDestination();
  const carrier = context.createOscillator();
  const tremolo = context.createOscillator();
  const gain = context.createGain();
  const depth = context.createGain();
  carrier.frequency.value = 440;
  tremolo.frequency.value = 1.25;
  gain.gain.value = 0.14;
  depth.gain.value = 0.09;
  tremolo.connect(depth).connect(gain.gain);
  carrier.connect(gain).connect(destination);
  carrier.start();
  tremolo.start();
  const timer = setInterval(() => {
    if (destination.stream.active && context.state !== 'closed') return;
    clearInterval(timer);
    carrier.stop();
    tremolo.stop();
  }, 250);
  return destination.stream;
}

// Simulate a camera with a painted portrait that drifts a little, so a moving
// picture is easy to tell from a still one. No device is ever opened.
const portraits: Record<string, number> = { mira: 1, dev: 2, ravi: 3, nila: 4 };
export async function sampleFace(which = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 240;
  const context = canvas.getContext('2d')!;
  const sheet = new Image();
  sheet.src = assets['/lounge/portraits.webp'];
  await sheet.decode();
  const stream = canvas.captureStream(15);
  const track = stream.getVideoTracks()[0];
  const paint = () => {
    const t = performance.now() / 700;
    const zoom = 260 + Math.sin(t) * 8;
    const x = (240 - zoom) / 2 + Math.sin(t / 2) * 9;
    context.drawImage(sheet, which * 128, 0, 128, 128, x, (240 - zoom) / 2, zoom, zoom);
  };
  paint();
  const timer = setInterval(() => {
    if (track.readyState === 'live') return paint();
    clearInterval(timer);
  }, 66);
  return stream;
}

type Peer = {
  userId: string;
  voiceId?: string;
  muted: boolean;
  hidden?: boolean;
  level: number;
};
type Options = {
  token: string;
  signal: AbortSignal;
  onSpeakers: (ids: string[]) => void;
  onPlaybackBlocked: (blocked: boolean) => void;
  onFaces: (faces: ReadonlyMap<string, MediaStream>) => void;
};

export async function connectPartyVoice({
  token,
  signal,
  onSpeakers,
  onPlaybackBlocked,
  onFaces,
}: Options) {
  signal.throwIfAborted();
  if (active?.id !== token) throw new Error('Rehearsal ended.');
  const { context } = active;
  let closed = false;
  let near: Peer[] = [];
  // The multi-seat preview can revoke a tone immediately between floor updates.
  const allowed = (peer: Peer) => canHear(token, peer.userId, peer.voiceId);
  let turn = 0;
  let current = '';
  let next = 0;
  let rest = 0;
  let bus: GainNode | undefined;
  let loopback: MediaStreamAudioSourceNode | undefined;
  let camera: MediaStreamTrack | undefined;
  // Mira has her camera on from the start. The others keep their pictures.
  let mira: MediaStream | undefined;
  let shown = false;
  function look() {
    const visible = Boolean(mira) && near.some((p) => p.userId === 'mira' && !p.hidden);
    if (visible === shown) return;
    shown = visible;
    onFaces(new Map(visible ? [['mira', mira!]] : []));
  }
  if (typeof document.createElement === 'function')
    void sampleFace(portraits.mira).then((stream) => {
      if (closed) return stream.getTracks().forEach((track) => track.stop());
      mira = stream;
      look();
    });

  function quiet() {
    bus?.disconnect();
    bus = undefined;
    if (current) onSpeakers([]);
    current = '';
  }

  function tick() {
    if (closed || context.state !== 'running' || document.hidden) return;
    const now = context.currentTime;
    near = near.filter(allowed);
    if (current && (now >= rest || !near.some((p) => p.userId === current))) quiet();
    if (now < next || !near.length) return;
    const { userId, level } = near[turn++ % near.length];
    current = userId;
    rest = now + 1.03;
    next = now + 1.54;
    bus = context.createGain();
    bus.gain.value = level;
    bus.connect(context.destination);
    for (const [i, frequency] of tunes[userId].entries()) {
      const note = context.createOscillator();
      const gain = context.createGain();
      const start = now + i * 0.23;
      note.frequency.value = frequency;
      note.type = userId === 'dev' ? 'triangle' : 'sine';
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.105, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      note.connect(gain).connect(bus);
      note.start(start);
      note.stop(start + 0.55);
    }
    onSpeakers([userId]);
  }

  const blocked = () => {
    if (!closed) onPlaybackBlocked(context.state !== 'running');
  };
  const timer = setInterval(tick, 80);
  const autoplay = setTimeout(blocked, 350);
  context.addEventListener('statechange', blocked);
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    clearTimeout(autoplay);
    context.removeEventListener('statechange', blocked);
    loopback?.disconnect();
    bus?.disconnect();
    mira?.getTracks().forEach((track) => track.stop());
    camera?.stop();
    void voice.leave(token);
  }
  signal.addEventListener('abort', close, { once: true });
  return {
    setPeers(peers: Peer[]) {
      if (closed) return;
      near = peers.filter((p) => tunes[p.userId] && p.level > 0);
      look();
      near = near.filter((p) => !p.muted);
      const playing = near.find((p) => p.userId === current);
      if (playing && bus) bus.gain.setTargetAtTime(playing.level, context.currentTime, 0.04);
      else if (current) quiet();
    },
    async publish(track: MediaStreamTrack) {
      if (closed || track.enabled) throw new Error('Only paused test tones are accepted.');
      loopback?.disconnect();
      loopback = context.createMediaStreamSource(new MediaStream([track]));
      const trim = context.createGain();
      trim.gain.value = 0.4;
      loopback.connect(trim).connect(context.destination);
    },
    async showCamera(track: MediaStreamTrack) {
      if (closed || track.readyState !== 'live') throw new Error('Rehearsal ended.');
      camera = track;
    },
    hideCamera() {
      camera?.stop();
      camera = undefined;
    },
    async resumeAudio() {
      if (!closed) await context.resume();
      blocked();
    },
    close,
  };
}
