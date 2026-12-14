import { CUES, CueGuard, SOUNDS_PATH, type Cue } from './sound-cues';

/**
 * Plays the game sound kit with Web Audio. Loaded on demand by `sound.ts` the first time a
 * sound plays or sounds are turned on, never before. Each file is fetched once and decoded
 * once; a guard keeps sounds 100 ms apart (a burst of one plays once) and varies repeats by a
 * semitone.
 */
let context: AudioContext | null = null;
const buffers = new Map<Cue, Promise<AudioBuffer | null>>();
const guard = new CueGuard();

export function audio() {
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume().catch(() => undefined);
  return context;
}

function load(cue: Cue) {
  let buffer = buffers.get(cue);
  if (!buffer) {
    buffer = fetch(`${SOUNDS_PATH}/${CUES[cue].file}`)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
      .then((data) => audio().decodeAudioData(data))
      .catch(() => null);
    buffers.set(cue, buffer);
  }
  return buffer;
}

/** Start audio (inside the tap that turned sounds on) and fetch the kit, about 50 KB. */
export function warm() {
  try {
    audio();
    for (const cue of Object.keys(CUES) as Cue[]) void load(cue);
  } catch {
    // No Web Audio here: sounds stay silent; everything they mark is also shown.
  }
}

export async function play(cue: Cue, mix?: { level: number; pan: number }) {
  const now = performance.now();
  const slot = guard.take(cue, now);
  if (!slot) return;
  // Browser checks read which cues played (a test sets this list; nobody else does).
  (window as unknown as { __soundLog?: Cue[] }).__soundLog?.push(cue);
  try {
    const buffer = await load(cue);
    if (!buffer) return;
    const output = audio();
    const source = output.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = slot.rate;
    const gain = output.createGain();
    gain.gain.value = CUES[cue].gain * (mix?.level ?? 1);
    source.connect(gain);
    if (mix && output.createStereoPanner) {
      const stereo = output.createStereoPanner();
      stereo.pan.value = mix.pan;
      gain.connect(stereo).connect(output.destination);
    } else gain.connect(output.destination);
    // Its turn, counted from the call (the first play of a cue also waited for its file).
    source.start(output.currentTime + Math.max(0, now + slot.delay - performance.now()) / 1000);
  } catch {
    // A sound that cannot play is skipped; the moment is still shown.
  }
}

/**
 * The fire's crackle (house-party B5): one looping source whose level follows how close the
 * listener is (`level` 0 to 1). Level 0 fades it out and stops it; the file is fetched the first
 * time it is needed. Already quiet in itself (about −30 LUFS), so it sits under every cue.
 */
const FIRE_FILE = 'fire-crackle.mp3';
const FIRE_GAIN = 0.8;
let fireBuffer: Promise<AudioBuffer | null> | null = null;
let fire: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
let fireStarting: Promise<void> | null = null;
let fireWanted = 0;

function loadFire() {
  fireBuffer ??= fetch(`${SOUNDS_PATH}/${FIRE_FILE}`)
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
    .then((data) => audio().decodeAudioData(data))
    .catch(() => null);
  return fireBuffer;
}

export async function fireLevel(level: number) {
  fireWanted = Math.max(0, Math.min(1, level));
  try {
    const output = audio();
    if (fireWanted === 0) {
      if (!fire) return;
      const { source, gain } = fire;
      fire = null;
      gain.gain.setTargetAtTime(0, output.currentTime, 0.2);
      source.stop(output.currentTime + 1);
      return;
    }
    if (!fire) {
      fireStarting ??= loadFire().then((buffer) => {
        fireStarting = null;
        // Silenced while the file loaded, or no file: nothing to start.
        if (!buffer || fire || fireWanted === 0) return;
        const source = output.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const gain = output.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(output.destination);
        source.start();
        fire = { source, gain };
      });
      await fireStarting;
      if (!fire) return;
    }
    // Ease to the new level, so walking past the hearth never steps the sound.
    fire.gain.gain.setTargetAtTime(fireWanted * FIRE_GAIN, output.currentTime, 0.3);
  } catch {
    // No Web Audio here: the fire is still seen burning.
  }
}

