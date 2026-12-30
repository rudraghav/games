import type { Destination } from '@/shared/lounge-path';
import { audio } from '@/shared/sound-player';
import { nearbyMix, SAMPLE_RATE } from './model/destination-audio';
import type { Point } from './model/layout';
import type { DanceStep } from './model/party-dance';
import { seeded } from './model/random';

type Dancer = Point & { dance: DanceStep };
type Hit = 'd' | 'r' | 's';

// Four bars of eighth notes. A low drum, a resonant rim tap and a brushed shaker.
// Keep gaps in the rhythm for conversation and landmark cues.
const kit: Record<Destination, { rim: number; bars: string[] }> = {
  salon: { rim: 405, bars: ['d..rd.s.', 'd.srd..r', 'd..rd.s.', 'd.r.d.sr'] },
  terrace: { rim: 710, bars: ['ds.r.sr.', 'ds.rds..', 'ds.r.sr.', 'd.srd.sr'] },
  garden: { rim: 560, bars: ['d..r..s.', 'd...r..s', 'd..r..s.', 'd.r...rs'] },
  reef: { rim: 320, bars: ['d.s..rd.', 'd.r..sd.', 'd.s..rd.', 'd.r..s.r'] },
  stars: { rim: 950, bars: ['d.s.r.s.', 'd.s.r..r', 'd.s.r.s.', 'd..rs.r.'] },
  dunes: { rim: 610, bars: ['ds.r.sr.', 'ds.rds..', 'ds.r.sr.', 'd.srd.sr'] },
  frat: { rim: 455, bars: ['d..rd.s.', 'd.srd..r', 'd..rd.s.', 'd.r.d.sr'] },
  beach: { rim: 640, bars: ['ds.r.sr.', 'd.srd.s.', 'ds.r.sr.', 'd.s.rdsr'] },
  fair: { rim: 820, bars: ['d.s.r.s.', 'd.srd.s.', 'd.s.r.s.', 'd..rd.sr'] },
  lodge: { rim: 480, bars: ['d..r..s.', 'd.s.r..s', 'd..r..s.', 'd.r.s..r'] },
};

function strike(context: AudioContext, hit: Hit, rim: number) {
  const duration = hit === 'd' ? 0.18 : hit === 'r' ? 0.1 : 0.065;
  const buffer = context.createBuffer(1, Math.round(SAMPLE_RATE * duration), SAMPLE_RATE);
  const data = buffer.getChannelData(0);
  const random = seeded(rim);
  let previous = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / SAMPLE_RATE;
    const phase = 2 * Math.PI * t;
    const noise = random() * 2 - 1;
    const wave =
      hit === 'd'
        ? 0.16 * Math.sin(phase * 92 + 11 * (1 - Math.exp(-t * 60)))
        : hit === 'r'
          ? 0.055 * Math.sin(phase * rim) + 0.025 * Math.sin(phase * rim * 1.62)
          : 0.035 * (noise - previous);
    const attack = Math.min(1, t / 0.002);
    data[i] = wave * attack * Math.exp((-5 * t) / duration) * (1 - t / duration);
    previous = noise;
  }
  return buffer;
}

// A group has a single acoustic centre. Its nearest member sets the volume.
// Even thirty overlapping dancers never add thirty copies of the drum.
export function danceMix(listener: Point, dancers: readonly Dancer[], yaw = 0) {
  let level = 0;
  let weight = 0;
  let balance = 0;
  for (const dancer of dancers) {
    const mix = nearbyMix(listener, dancer, yaw);
    level = Math.max(level, mix.level);
    const amount = mix.level ** 2;
    weight += amount;
    balance += mix.pan * amount;
  }
  return { level, pan: weight ? balance / weight : 0 };
}

function bus(context: AudioContext, zone: Destination) {
  const gain = context.createGain();
  gain.gain.value = 0;
  const stereo = context.createStereoPanner();
  const { rim, bars } = kit[zone];
  const hits = {
    d: strike(context, 'd', rim),
    r: strike(context, 'r', rim),
    s: strike(context, 's', rim),
  };
  gain.connect(stereo).connect(context.destination);
  return { context, gain, stereo, hits, pattern: bars.join('') };
}

/** A private percussion bus on the app's shared context. No loop or background timer.
 * The floor calls update roughly every 70 ms with the current 120 BPM phase. */
export class DanceAudio {
  private output?: ReturnType<typeof bus>;
  private playing = new Set<AudioBufferSourceNode>();
  private last = -Infinity;
  private generation = 0;

  constructor(private readonly zone: Destination) {}

  async start(): Promise<boolean> {
    this.stop();
    const generation = this.generation;
    try {
      const context = audio();
      if (context.state !== 'running') await context.resume();
      if (generation !== this.generation || context.state !== 'running') return false;
      this.output = bus(context, this.zone);
      return true;
    } catch {
      return false;
    }
  }

  update(beat: number, listener: Point, dancers: readonly Dancer[], yaw = 0) {
    if (!this.output) return;
    const { context, gain, stereo, pattern, hits } = this.output;
    const { level, pan } = danceMix(listener, dancers, yaw);
    const now = context.currentTime;
    if (!level || !Number.isFinite(beat) || context.state !== 'running') {
      this.silence();
      return;
    }
    gain.gain.setTargetAtTime(level, now, 0.024);
    stereo.pan.setTargetAtTime(pan, now, 0.04);

    // Schedule one upcoming eighth at most. Account for the output pipeline
    // and jump directly to the current phrase after a long or missed frame.
    const latency = Math.min(0.2, (context.baseLatency || 0) + (context.outputLatency || 0));
    const phase = beat * 0.5 + latency;
    const slot = Math.ceil(phase / 0.25);
    const delay = slot * 0.25 - phase;
    const when = now + delay;
    if (delay > 0.16 || when - this.last < 0.125) return;
    const hit = pattern[slot % pattern.length];
    if (hit !== 'd' && hit !== 'r' && hit !== 's') return;
    const source = context.createBufferSource();
    source.buffer = hits[hit];
    source.connect(gain);
    source.onended = () => {
      source.disconnect();
      this.playing.delete(source);
    };
    source.start(when);
    this.last = when;
    this.playing.add(source);
  }

  private silence() {
    if (!this.output) return;
    const { context, gain } = this.output;
    gain.gain.setValueAtTime(0, context.currentTime);
    for (const source of this.playing) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.playing.clear();
    this.last = -Infinity;
  }

  stop() {
    this.generation++;
    this.silence();
    this.output?.gain.disconnect();
    this.output?.stereo.disconnect();
    this.output = undefined;
  }
}
