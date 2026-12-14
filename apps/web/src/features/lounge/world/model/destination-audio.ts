import { EARSHOT } from './presence';
import { screenAxes } from './camera';
import type { Point } from './layout';
import { between, pick, seeded } from './random';

export type Soundscape = 'terrace' | 'garden' | 'reef' | 'stars';

/** Listener-relative, so turning a phone also turns the stereo image. Soften the pan
 * near the centre to avoid a jump from left to right as you cross the landmark. */
export function landmarkMix(listener: Point, yaw: number) {
  const dx = -listener.x;
  const dz = 0.5 - listener.z;
  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance) || !Number.isFinite(yaw) || distance >= 18)
    return { level: 0, pan: 0 };
  const { right } = screenAxes(yaw);
  const t = Math.max(0, (distance - 2.5) / (18 - 2.5));
  return {
    level: 1 - t * t * (3 - 2 * t),
    pan: (0.75 * (dx * right.x + dz * right.z)) / Math.max(3, distance),
  };
}

// Short cues belong to the person who made them. Stop at chat range, including
// when the listener walks away between the message and the reveal.
export function nearbyMix(listener: Point, source: Point, yaw: number) {
  const dx = source.x - listener.x;
  const dz = source.z - listener.z;
  const d = Math.hypot(dx, dz);
  if (!Number.isFinite(d) || !Number.isFinite(yaw) || d >= EARSHOT) return { level: 0, pan: 0 };
  const { right } = screenAxes(yaw);
  return {
    level: 1 - (d / EARSHOT) ** 2,
    pan: (0.8 * (dx * right.x + dz * right.z)) / Math.max(2, d),
  };
}

// Render one quiet mono loop per visit. All overtones sit below 5 kHz.
// The sound card handles repetition and spatial mixing, with no per-frame synthesis.
export const SAMPLE_RATE = 12_000;
const TAU = 2 * Math.PI;

export function landmarkSamples(id: Soundscape, accent = false) {
  const seconds = accent ? 2 : 19;
  const samples = new Float32Array(seconds * SAMPLE_RATE);
  const random = seeded(accent ? 215 : 41);
  const range = (min: number, max: number) => between(random, min, max);

  // A gentle resonant strike or a short rising droplet. The end of a note can
  // ring into the start of the loop, so there is no pause at the wrap.
  function tone(start: number, hz: number, duration: number, peak: number, rise = 0) {
    const offset = Math.round(start * SAMPLE_RATE);
    const length = Math.round(duration * SAMPLE_RATE);
    const decay = Math.exp(-5 / length);
    for (let i = 0, amplitude = peak; i < length; i++, amplitude *= decay) {
      const progress = i / length;
      const envelope = Math.min(1, progress * 40) * (1 - progress);
      const phase = (TAU * hz * i * (1 + (rise * progress) / 2)) / SAMPLE_RATE;
      samples[(offset + i) % samples.length] += amplitude * envelope * Math.sin(phase);
    }
  }

  if (!accent) {
    // Filter seeded noise into wind, running water or a muffled underwater wash.
    // Let the filters settle on the loop's last samples before its first sample.
    for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1;
    let water = 0;
    let wind = 0;
    let swell = 0;
    for (let i = -512; i < samples.length; i++) {
      const noise = samples[i < 0 ? samples.length + i : i];
      water += (noise - water) * 0.44;
      wind += (water - wind) * 0.025;
      if (i < 0) continue;
      // Slow gusts only need a new level every few milliseconds.
      if (i % 60 === 0) {
        const phase = (TAU * i) / samples.length;
        swell = 0.8 + 0.12 * Math.sin(3 * phase) + 0.08 * Math.sin(5 * phase);
      }
      const wash =
        id === 'terrace'
          ? water * 0.056 + wind * 0.23
          : id === 'garden'
            ? water * 0.035 + wind * 0.12
            : id === 'reef'
              ? wind * 0.24
              : wind * 0.08;
      samples[i] = wash * swell;
    }
  }

  if (id === 'terrace' || id === 'reef') {
    // Raindrops on a rooftop have a higher, much shorter resonance than air bubbles.
    const rain = id === 'terrace';
    const count = accent ? 6 : rain ? 380 : 48;
    for (let i = 0; i < count; i++) {
      const start = accent ? i * 0.09 : random() * seconds;
      const hz = rain ? range(700, 2100) : range(180, 530);
      tone(start, hz, rain ? 0.085 : 0.26, accent ? 0.072 : range(0.01, 0.036), rain ? 0.12 : 1.6);
    }
  } else {
    // Hollow bamboo with a woody, inharmonic overtone, or a pair of slowly
    // beating notes high above the observatory. The action answers in three notes.
    const bamboo = id === 'garden';
    const pitches = bamboo ? [293.66, 369.99, 440, 493.88] : [440, 554.37, 659.26, 880];
    const count = accent ? 3 : 10;
    for (let i = 0; i < count; i++) {
      const start = accent ? i * 0.16 : ((i + random()) * seconds) / count;
      const hz = accent ? pitches[i] : pick(random, pitches);
      const peak = accent ? 0.064 : range(0.032, 0.061);
      const duration = accent ? 1.4 : bamboo ? 0.8 : 3.0;
      tone(start, hz, duration, peak);
      tone(start, bamboo ? hz * 2.71 : hz + 1.2, duration * 0.65, peak * 0.42);
    }
  }
  return samples;
}
