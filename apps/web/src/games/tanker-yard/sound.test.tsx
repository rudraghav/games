import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSound, type Sound } from './sound';

class StubParam {
  value = 0;
  setValueAtTime = vi.fn();
  setTargetAtTime = vi.fn();
  linearRampToValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
}

class StubNode {
  gain = new StubParam();
  frequency = new StubParam();
  Q = new StubParam();
  threshold = new StubParam();
  ratio = new StubParam();
  connect = vi.fn(<Target,>(target: Target) => target);
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
  setPosition = vi.fn();
}

class StubAudioContext {
  static made: StubAudioContext[] = [];
  state = 'suspended';
  currentTime = 0;
  sampleRate = 100;
  destination = new StubNode();
  listener = { setPosition: vi.fn(), setOrientation: vi.fn() };
  gains: StubNode[] = [];
  /** Everything that makes sound: noise and waves. */
  sources: StubNode[] = [];
  resume = vi.fn(async () => {});
  close = vi.fn(async () => {});

  constructor() {
    StubAudioContext.made.push(this);
  }

  createGain() {
    const gain = new StubNode();
    this.gains.push(gain);
    return gain;
  }
  createBufferSource() {
    return this.source();
  }
  createOscillator() {
    return this.source();
  }
  createBiquadFilter() {
    return new StubNode();
  }
  createPanner() {
    return new StubNode();
  }
  createDynamicsCompressor() {
    return new StubNode();
  }
  createBuffer(_channels: number, length: number) {
    const samples = new Float32Array(length);
    return { getChannelData: () => samples };
  }

  private source() {
    const source = new StubNode();
    this.sources.push(source);
    return source;
  }
}

const everySound: Record<keyof Sound['play'], (play: Sound['play']) => void> = {
  shot: (play) => play.shot(),
  dry: (play) => play.dry(),
  reload: (play) => play.reload(),
  hit: (play) => play.hit([1, 1.5, -2], true),
  board: (play) => play.board([1, 1.5, -2]),
  nail: (play) => play.nail(),
  groan: (play) => play.groan([1, 1.5, -2], false),
  lunge: (play) => play.lunge([1, 1.5, -2]),
  hurt: (play) => play.hurt(),
  thud: (play) => play.thud([1, 0.2, -2]),
  step: (play) => play.step(1.7),
  wave: (play) => play.wave(),
  calm: (play) => play.calm(),
  buy: (play) => play.buy(),
  over: (play) => play.over(),
};

function useEverything(sound: Sound) {
  for (const playOne of Object.values(everySound)) playOne(sound.play);
  sound.play.groan([0, 1.5, 0], true);
  sound.ears(1, 2, 0.5);
  sound.heart(1, 20);
  sound.hush(true);
}

describe('Tanker Yard sound', () => {
  beforeEach(() => {
    StubAudioContext.made = [];
    vi.stubGlobal('window', { AudioContext: StubAudioContext });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('makes no AudioContext until it is woken, then keeps the one it made', () => {
    const sound = createSound();
    useEverything(sound);
    expect(sound.ready()).toBe(false);
    expect(StubAudioContext.made).toHaveLength(0);

    sound.wake();
    sound.wake();
    expect(sound.ready()).toBe(true);
    expect(StubAudioContext.made).toHaveLength(1);
    expect(StubAudioContext.made[0].resume).toHaveBeenCalledTimes(1);
  });

  it.each(Object.entries(everySound))('plays %s and lets it end', (_name, playOne) => {
    const sound = createSound();
    sound.wake();
    const [context] = StubAudioContext.made;
    const before = context.sources.length;
    playOne(sound.play);
    const started = context.sources.slice(before);
    expect(started.length).toBeGreaterThan(0);
    for (const source of started) {
      expect(source.start).toHaveBeenCalledTimes(1);
      expect(source.stop).toHaveBeenCalledTimes(1);
    }
  });

  it('beats the heart only when health is low', () => {
    const sound = createSound();
    sound.wake();
    const [context] = StubAudioContext.made;
    const before = context.sources.length;
    sound.heart(1, 46);
    expect(context.sources).toHaveLength(before);
    sound.heart(1, 45);
    expect(context.sources).toHaveLength(before + 2);
  });

  it('closes the context on dispose and stays silent afterwards', () => {
    const sound = createSound();
    sound.wake();
    const [context] = StubAudioContext.made;
    const [fire] = context.sources;
    const [output] = context.gains;
    sound.dispose();
    sound.dispose();
    expect(context.close).toHaveBeenCalledTimes(1);
    expect(fire.stop).toHaveBeenCalledTimes(1);
    expect(output.disconnect).toHaveBeenCalledTimes(1);

    const made = context.sources.length;
    sound.wake();
    useEverything(sound);
    expect(sound.ready()).toBe(false);
    expect(context.sources).toHaveLength(made);
    expect(StubAudioContext.made).toHaveLength(1);

    const next = createSound();
    next.wake();
    expect(StubAudioContext.made).toHaveLength(2);
  });

  it('stays silent where the browser has no audio', () => {
    vi.stubGlobal('window', {});
    const sound = createSound();
    sound.wake();
    useEverything(sound);
    expect(sound.ready()).toBe(false);
    sound.dispose();
  });
});
