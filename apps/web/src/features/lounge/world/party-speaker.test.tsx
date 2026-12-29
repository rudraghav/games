import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { records } from './model/party-music';

/** A tiny audio clock. Sources remember when and where they were started. */
const node = () => ({ connect: vi.fn((next) => next), disconnect: vi.fn() });
const param = () => ({
  value: 0,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  setTargetAtTime: vi.fn(),
  cancelScheduledValues: vi.fn(),
});
const sources: {
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  loopStart: number;
  loopEnd: number;
  playbackRate: { value: number };
}[] = [];
const context = {
  currentTime: 0,
  state: 'running',
  baseLatency: 0,
  outputLatency: 0,
  destination: {},
  resume: vi.fn(async () => undefined),
  createGain: () => ({ ...node(), gain: param() }),
  createStereoPanner: () => ({ ...node(), pan: param() }),
  createBufferSource: () => {
    const source = {
      ...node(),
      start: vi.fn(),
      stop: vi.fn(),
      loop: false,
      loopStart: 0,
      loopEnd: 0,
      playbackRate: { value: 1 },
    };
    sources.push(source);
    return source;
  },
  decodeAudioData: vi.fn(async () => ({ duration: 65 })),
};
vi.mock('@/shared/sound-player', () => ({ audio: () => context }));

let now = 0;
beforeEach(() => {
  now = 0;
  sources.length = 0;
  context.currentTime = 0;
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })),
  );
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => vi.unstubAllGlobals());
const settle = () => new Promise((done) => setTimeout(done, 0));
const pass = (seconds: number) => {
  now += seconds * 1000;
  context.currentTime += seconds;
};

it('drops the needle where the party already is, and loops without the padding', async () => {
  const { createSpeaker } = await import('./party-speaker');
  const speaker = createSpeaker((at) => 100 + at / 1000);
  speaker.play('terrace-gold');
  await settle();
  const [source] = sources;
  // 100 seconds in is 36 seconds into its second time round, plus the half-second lead.
  const [at, offset] = source.start.mock.calls[0];
  expect(offset - 0.5 - at).toBeCloseTo(36, 3);
  expect([source.loopStart, source.loopEnd]).toEqual([0.5, 64.5]);
  speaker.dispose();
});

it('leaves a record alone while it is in time, and moves it when it slips', async () => {
  const { createSpeaker } = await import('./party-speaker');
  let ahead = 0;
  const speaker = createSpeaker((at) => 3 + ahead + at / 1000);
  speaker.play('house-warming');
  await settle();
  for (let i = 0; i < 40; i++) {
    pass(5);
    speaker.mix(0.3, 0);
  }
  expect(sources).toHaveLength(1);
  // A phone that slept for a moment is behind everyone else.
  ahead = 0.4;
  pass(1);
  speaker.mix(0.3, 0);
  expect(sources).toHaveLength(2);
  expect(sources[0].stop).toHaveBeenCalledOnce();
  pass(3);
  speaker.mix(0.3, 0);
  expect(sources).toHaveLength(2);
  speaker.dispose();
});

it('stretches the two older loops onto the shared beat', async () => {
  const { createSpeaker } = await import('./party-speaker');
  context.decodeAudioData.mockResolvedValueOnce({ duration: 23.55 });
  const speaker = createSpeaker(() => 0);
  speaker.play('courtyard');
  await settle();
  expect(sources[0].loopEnd / sources[0].playbackRate.value).toBeCloseTo(records.courtyard.seconds);
  speaker.dispose();
});

it('forgets a slow download when someone changes the record', async () => {
  const { createSpeaker } = await import('./party-speaker');
  let finish: (value: unknown) => void = () => {};
  vi.mocked(fetch).mockImplementationOnce(() => new Promise((done) => (finish = done as never)));
  const speaker = createSpeaker(() => 0);
  speaker.play('monsoon-dub');
  speaker.play(null);
  finish({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
  await settle();
  expect(sources).toHaveLength(0);
  speaker.dispose();
});
