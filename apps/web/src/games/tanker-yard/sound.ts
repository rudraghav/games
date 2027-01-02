// Every sound is made here from noise and simple waves. No recordings.
import { soundOutput } from '../arcade-kit/sound-output';
import type { Vec3 } from './rules';

const LEVELS = { volume: 0.8, threshold: -14, ratio: 7 };
const EAR_HEIGHT = 1.6;
/** Exponential ramps cannot reach zero, so sounds fade to this instead. */
const SILENCE = 0.0008;

type Place = Readonly<Vec3>;

interface Mixer {
  context: AudioContext;
  output: GainNode;
  noise: AudioBuffer;
  fire: AudioBufferSourceNode;
}

interface Hiss {
  at?: Place;
  seconds?: number;
  volume?: number;
  filter?: BiquadFilterType;
  from?: number;
  to?: number;
  sharpness?: number;
  delay?: number;
}

interface Tone {
  at?: Place;
  seconds?: number;
  volume?: number;
  wave?: OscillatorType;
  from?: number;
  to?: number;
  delay?: number;
}

const between = (low: number, high: number) => low + (high - low) * Math.random();

/** Two seconds of white noise, the source of every hiss and breath. */
function makeNoise(context: AudioContext) {
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return noise;
}

/** The low rumble of the burning tanker, which never stops. */
function startFire(context: AudioContext, noise: AudioBuffer, output: AudioNode) {
  const fire = context.createBufferSource();
  fire.buffer = noise;
  fire.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 260;
  const gain = context.createGain();
  gain.gain.value = 0.2;
  fire.connect(filter).connect(gain).connect(output);
  fire.start();
  return fire;
}

function createMixer(context: AudioContext, output: GainNode): Mixer {
  const noise = makeNoise(context);
  return { context, output, noise, fire: startFire(context, noise, output) };
}

/** Where a sound is sent: a point in the yard, or straight to the player. */
function destination({ context, output }: Mixer, at?: Place): AudioNode {
  if (!at) return output;
  const panner = context.createPanner();
  panner.panningModel = 'HRTF';
  panner.refDistance = 1.5;
  panner.rolloffFactor = 1.3;
  panner.setPosition(at[0], at[1], at[2]);
  panner.connect(output);
  return panner;
}

/** A burst of filtered noise. */
function playHiss(mixer: Mixer, options: Hiss) {
  const {
    at,
    seconds = 0.2,
    volume = 0.5,
    filter: filterType = 'lowpass',
    from = 2000,
    to = from,
    sharpness = 0.8,
    delay = 0,
  } = options;
  const { context, noise } = mixer;
  const start = context.currentTime + delay;
  const end = start + seconds;
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = sharpness;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(30, to), end);
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(SILENCE, end);
  source.connect(filter).connect(gain).connect(destination(mixer, at));
  source.start(start, Math.random());
  source.stop(end + 0.02);
}

/** A single wave that slides from one pitch to another. */
function playTone(mixer: Mixer, options: Tone) {
  const {
    at,
    seconds = 0.2,
    volume = 0.4,
    wave = 'sine',
    from = 200,
    to = from,
    delay = 0,
  } = options;
  const { context } = mixer;
  const start = context.currentTime + delay;
  const end = start + seconds;
  const oscillator = context.createOscillator();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), end);
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(SILENCE, end);
  oscillator.connect(gain).connect(destination(mixer, at));
  oscillator.start(start);
  oscillator.stop(end + 0.02);
}

/** A zombie's throat: a rough buzz and breath, shaped by three mouth resonances. */
function playVoice(
  mixer: Mixer,
  at: Place,
  volume: number,
  pitch: number,
  seconds: number,
  rise: number,
) {
  const { context, noise } = mixer;
  const start = context.currentTime;
  const end = start + seconds;

  const throat = context.createOscillator();
  throat.type = 'sawtooth';
  throat.frequency.setValueAtTime(pitch, start);
  throat.frequency.linearRampToValueAtTime(pitch * rise, start + seconds * 0.4);
  throat.frequency.linearRampToValueAtTime(pitch * 0.7, end);

  const rattle = context.createOscillator();
  rattle.frequency.value = between(17, 29);
  const rattleDepth = context.createGain();
  rattleDepth.gain.value = pitch * 0.22;
  rattle.connect(rattleDepth).connect(throat.frequency);

  const breath = context.createBufferSource();
  breath.buffer = noise;
  breath.loop = true;
  const breathLevel = context.createGain();
  breathLevel.gain.value = 0.5;
  breath.connect(breathLevel);

  const mouth = context.createGain();
  mouth.gain.setValueAtTime(0, start);
  mouth.gain.linearRampToValueAtTime(volume, start + seconds * 0.2);
  mouth.gain.exponentialRampToValueAtTime(0.001, end);

  const resonances = [
    { frequency: between(420, 640), sharpness: 5, level: 1 },
    { frequency: between(900, 1300), sharpness: 7, level: 0.55 },
    { frequency: 2300, sharpness: 6, level: 0.18 },
  ];
  for (const { frequency, sharpness, level } of resonances) {
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = sharpness;
    const gain = context.createGain();
    gain.gain.value = level * 2.4;
    throat.connect(filter);
    breathLevel.connect(filter);
    filter.connect(gain).connect(mouth);
  }
  mouth.connect(destination(mixer, at));

  throat.start(start);
  rattle.start(start);
  breath.start(start, Math.random());
  for (const source of [throat, rattle, breath]) source.stop(end + 0.05);
}

/** Turns the listener to match the player's view. */
function placeListener({ context }: Mixer, x: number, z: number, yaw: number) {
  const { listener } = context;
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  // Some browsers only have the older methods.
  if (!listener.positionX) {
    listener.setPosition(x, EAR_HEIGHT, z);
    listener.setOrientation(forwardX, 0, forwardZ, 0, 1, 0);
    return;
  }
  listener.positionX.value = x;
  listener.positionY.value = EAR_HEIGHT;
  listener.positionZ.value = z;
  listener.forwardX.value = forwardX;
  listener.forwardY.value = 0;
  listener.forwardZ.value = forwardZ;
}

/**
 * The game's sound. Browsers only allow audio after a player's action, so nothing is made until
 * wake() is called from one; until then, and where there is no audio at all, every call is silent.
 */
export function createSound() {
  const speakers = soundOutput(LEVELS);
  let mixer: Mixer | null = null;
  let disposed = false;
  let untilHeartbeat = 0;

  const hiss = (options: Hiss) => {
    if (mixer) playHiss(mixer, options);
  };
  const tone = (options: Tone) => {
    if (mixer) playTone(mixer, options);
  };
  const voice = (at: Place, volume: number, pitch: number, seconds: number, rise: number) => {
    if (mixer) playVoice(mixer, at, volume, pitch, seconds, rise);
  };

  const play = {
    shot() {
      hiss({ seconds: 0.07, volume: 1, filter: 'highpass', from: 1500, to: 700 });
      hiss({ seconds: 0.32, volume: 0.85, from: 2600, to: 120 });
      tone({ seconds: 0.18, volume: 0.95, from: 165, to: 42 });
      tone({ seconds: 0.05, volume: 0.2, wave: 'square', from: 1900, to: 800 });
      hiss({ seconds: 0.7, volume: 0.12, filter: 'bandpass', from: 700, to: 200, delay: 0.06 });
    },
    dry() {
      tone({ seconds: 0.04, volume: 0.2, wave: 'square', from: 1300, to: 700 });
    },
    reload() {
      const clicks = [
        { delay: 0.12, pitch: 900 },
        { delay: 0.75, pitch: 520 },
        { delay: 1.35, pitch: 700 },
        { delay: 1.8, pitch: 1150 },
      ];
      for (const { delay, pitch } of clicks) {
        hiss({
          delay,
          seconds: 0.07,
          volume: 0.35,
          filter: 'bandpass',
          from: pitch * 2,
          to: pitch,
          sharpness: 3,
        });
        tone({
          delay,
          seconds: 0.06,
          volume: 0.14,
          wave: 'triangle',
          from: pitch,
          to: pitch * 0.5,
        });
      }
    },
    hit(at: Place, head: boolean) {
      hiss({ at, seconds: 0.12, volume: head ? 1 : 0.7, from: head ? 2400 : 1100, to: 160 });
      // Not placed in the yard: a head shot rings in the player's own ears.
      if (head) tone({ seconds: 0.09, volume: 0.22, wave: 'triangle', from: 880, to: 430 });
    },
    board(at: Place) {
      hiss({
        at,
        seconds: 0.16,
        volume: 1.3,
        filter: 'bandpass',
        from: 1100,
        to: 240,
        sharpness: 1.5,
      });
      tone({ at, seconds: 0.15, volume: 1, wave: 'triangle', from: 190, to: 60 });
    },
    nail() {
      for (const delay of [0, 0.12]) {
        tone({ delay, seconds: 0.06, volume: 0.35, wave: 'triangle', from: 620, to: 190 });
        hiss({ delay, seconds: 0.05, volume: 0.35, filter: 'highpass', from: 1900 });
      }
    },
    groan(at: Place, fast: boolean) {
      if (fast) voice(at, 1, between(120, 165), between(0.5, 0.9), 1.6);
      else voice(at, 0.8, between(62, 96), between(1, 2), 1.25);
    },
    lunge(at: Place) {
      voice(at, 1.3, between(130, 180), 0.5, 1.7);
    },
    hurt() {
      tone({ seconds: 0.25, volume: 0.7, from: 110, to: 40 });
      hiss({ seconds: 0.2, volume: 0.5, from: 900, to: 120 });
    },
    thud(at: Place) {
      tone({ at, seconds: 0.2, volume: 0.7, from: 90, to: 35 });
      hiss({ at, seconds: 0.16, volume: 0.4, from: 400, to: 90 });
    },
    /** One footstep; `loudness` is 1 for a walk. */
    step(loudness: number) {
      hiss({ seconds: 0.07, volume: 0.1 * loudness, from: 520, to: 150 });
    },
    wave() {
      const horns = [
        { pitch: 73, delay: 0 },
        { pitch: 77.8, delay: 0.05 },
        { pitch: 110, delay: 0.5 },
      ];
      for (const { pitch, delay } of horns) {
        tone({
          delay,
          seconds: 2.4,
          volume: 0.24,
          wave: 'sawtooth',
          from: pitch,
          to: pitch * 0.97,
        });
      }
      hiss({ seconds: 1.8, volume: 0.12, filter: 'bandpass', from: 180, to: 900 });
    },
    calm() {
      tone({ seconds: 1.1, volume: 0.12, from: 220 });
      tone({ delay: 0.18, seconds: 1.1, volume: 0.12, from: 277 });
    },
    buy() {
      tone({ seconds: 0.08, volume: 0.2, wave: 'triangle', from: 520 });
      tone({ delay: 0.08, seconds: 0.14, volume: 0.2, wave: 'triangle', from: 780 });
    },
    over() {
      tone({ seconds: 2.6, volume: 0.5, wave: 'sawtooth', from: 110, to: 28 });
    },
  };

  return {
    play,

    /** Starts the audio, or resumes it. Call it from a click, tap or key press. */
    wake() {
      if (disposed || !speakers.open() || mixer) return;
      const { context, gain } = speakers;
      if (context && gain) mixer = createMixer(context, gain);
    },

    ready() {
      return mixer !== null;
    },

    hush(quiet: boolean) {
      if (!mixer) return;
      const { context, output } = mixer;
      output.gain.setTargetAtTime(quiet ? 0 : LEVELS.volume, context.currentTime, 0.05);
    },

    ears(x: number, z: number, yaw: number) {
      if (mixer) placeListener(mixer, x, z, yaw);
    },

    /** A heartbeat at 45 health or less, quicker as health falls. */
    heart(dt: number, health: number) {
      if (!mixer || health > 45) return;
      untilHeartbeat -= dt;
      if (untilHeartbeat >= 0) return;
      untilHeartbeat = 0.5 + health / 90;
      tone({ seconds: 0.12, volume: 0.5, from: 62, to: 38 });
      tone({ delay: 0.17, seconds: 0.12, volume: 0.34, from: 55, to: 34 });
    },

    /** Silences everything at once and closes the audio for good; wake() then does nothing. */
    dispose() {
      disposed = true;
      mixer?.fire.stop();
      mixer = null;
      speakers.close();
    },
  };
}

export type Sound = ReturnType<typeof createSound>;
