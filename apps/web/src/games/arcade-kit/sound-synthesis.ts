import { stream } from './stream';

// Render each short accent once, then play it as a single voice even for a burst or a chord.
export type Layer = {
  at: number;
  life: number;
  from: number;
  to: number;
  level: number;
  noise: boolean;
};
export const tone = (from: number, to: number, life: number, level: number, at = 0): Layer => ({
  from,
  to,
  life,
  level,
  at,
  noise: false,
});
export const grit = (hz: number, life: number, level: number, at = 0): Layer => ({
  from: hz,
  to: hz,
  life,
  level,
  at,
  noise: true,
});
export const notes = (pitches: number[], spacing = 0.085, life = 0.32, level = 0.26) =>
  pitches.map((hz, i) => tone(hz, hz, life, level, i * spacing));

export const sampleRate = 24000;
export function render(layers: Layer[], seed = 47) {
  const length = Math.ceil(Math.max(...layers.map((l) => l.at + l.life)) * sampleRate);
  const out = new Float32Array(length);
  // One stream for the whole sound, so noise layers never repeat each other.
  const noise = stream(seed);
  for (const l of layers) {
    const start = Math.floor(l.at * sampleRate);
    const n = Math.floor(l.life * sampleRate);
    const ratio = Math.pow(l.to / l.from, 1 / n);
    let step = (l.from * 2 * Math.PI) / sampleRate;
    const fast = 1 - Math.exp(-step);
    const slow = 1 - Math.exp(-step * 0.16);
    let low = 0,
      high = 0,
      phase = 0;
    for (let i = 0; i < n; i++) {
      let sample: number;
      if (l.noise) {
        const white = noise.next() * 2 - 1;
        high += fast * (white - high);
        low += slow * (white - low);
        sample = high - low;
      } else {
        phase += step;
        step *= ratio;
        sample = Math.sin(phase);
      }
      const envelope = Math.min(1, i / 24) * (1 - i / n) ** 2;
      out[start + i] += sample * l.level * envelope;
    }
  }
  for (let i = 0; i < length; i++) out[i] = out[i] / Math.sqrt(1 + out[i] * out[i]);
  return out;
}

// Stable PCM for captures, with independent noise and slight tuning shifts
// across a short cycle. Triggering a cached take costs no extra audio nodes.
export function renderTake(layers: Layer[], id: string, take: number) {
  let seed = 47;
  for (let i = 0; i < id.length; i++) seed = Math.imul(seed, 31) + id.charCodeAt(i);
  const ratio = [1, 0.973, 1.016, 0.988][take];
  if (take === 0) return render(layers, seed);
  return render(
    layers.map((layer) => ({
      ...layer,
      from: layer.from * ratio,
      to: layer.to * ratio,
    })),
    seed,
  );
}

// A falling, irregular glottal pulse excites three moving vowel resonances.
// The dry throat and wet impact are separate so blood can be turned off independently.
export function deathCry(hit: Float32Array, voice: number) {
  const length = Math.floor(sampleRate * [0.62, 0.47, 0.71][voice]);
  const out = new Float32Array(length);
  out.set(hit);
  let phase = 0;
  const poles = [0.986, 0.98, 0.966];
  const last = [0, 0, 0];
  const prev = [0, 0, 0];
  const resonances = [680, 1310, 2460];
  const gains = [0.009, 0.012, 0.011];
  const basePitch = [117, 151, 97][voice];
  const noise = stream(713);
  for (let i = 0; i < length; i++) {
    const t = i / length;
    const breath = noise.next() * 2 - 1;
    const pitch = basePitch * (1 - 0.55 * t + 0.086 * Math.sin(35 * t) + 0.08 * breath);
    phase = (phase + pitch / sampleRate) % 1;
    const rasp = (phase < 0.11 ? 1 : -0.124) * (0.59 + 0.41 * Math.sin(t * 114)) + breath * 0.29;
    let vowel = 0;
    for (let j = 0; j < 3; j++) {
      const frequency = resonances[j] * (1 - t * 0.44) + 31 * voice;
      const r = poles[j];
      const next =
        rasp + 2 * r * Math.cos((2 * Math.PI * frequency) / sampleRate) * last[j] - r * r * prev[j];
      prev[j] = last[j];
      last[j] = next;
      vowel += next * gains[j];
    }
    const env = Math.min(1, t * 12) * (1 - t) ** 1.5;
    out[i] = Math.tanh(out[i] + (vowel + breath * 0.055) * env);
  }
  return out;
}

// Blend 12 kHz sample-and-hold steps with the original attack, keeping a clean decay.
export function crunch(data: Float32Array) {
  let held = 0;
  for (let i = 0; i < data.length; i++) {
    if (i % 2 === 0) held = Math.round(48 * Math.tanh(1.65 * data[i])) / 48;
    data[i] = 0.4 * data[i] + 0.58 * held;
  }
}
