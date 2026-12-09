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

function audio() {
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

export async function play(cue: Cue) {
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
    gain.gain.value = CUES[cue].gain;
    source.connect(gain).connect(output.destination);
    // Its turn, counted from the call (the first play of a cue also waited for its file).
    source.start(output.currentTime + Math.max(0, now + slot.delay - performance.now()) / 1000);
  } catch {
    // A sound that cannot play is skipped; the moment is still shown.
  }
}
