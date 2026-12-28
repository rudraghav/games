import { afterEach, expect, it, vi } from 'vitest';
import { festivalAudio } from './venue-audio';
import { stops } from './model/venues';
import { cueRecord, recordAt } from './model/house-activities';

const { start, stop, gain, decode, enabled } = vi.hoisted(() => ({
  start: vi.fn(),
  stop: vi.fn(),
  gain: { setValueAtTime: vi.fn(), setTargetAtTime: vi.fn() },
  decode: vi.fn(async () => ({})),
  enabled: vi.fn(() => true),
}));
vi.mock('@/shared/sound', () => ({ soundsOn: enabled, setFireLevel: vi.fn() }));
vi.mock('@/shared/sound-player', () => {
  const node = () => ({
    start, stop, gain, pan: gain,
    connect: (next: unknown) => next,
    disconnect: vi.fn(),
  });
  return {
    audio: () => ({
      currentTime: 3, createGain: node, createStereoPanner: node,
      createBufferSource: node, decodeAudioData: decode,
    }),
  };
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
function setup() {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const fetch = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }));
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', doc);
  vi.stubGlobal('fetch', fetch);
  return { doc, fetch };
}
it('only downloads a record within earshot, once across repeat visits and record changes', async () => {
  const { doc, fetch } = setup();
  const zone = festivalAudio('frat');
  const dj = stops.frat.find(s => s.id === 'dj')!.approach;
  const original = recordAt('dj');
  try {
    zone.update({ x: 50, z: 50 }, 0);
    doc.hidden = true;
    zone.update(dj, 0);
    doc.hidden = false;
    enabled.mockReturnValue(false);
    zone.update(dj, 0);
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(fetch).not.toHaveBeenCalled();
    enabled.mockReturnValue(true);
    for (let i = 0; i < 50; i++) zone.update(dj, i);
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(fetch).toHaveBeenCalledTimes(1);
    cueRecord('dj', original === 0 ? 1 : 0);
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2));
    cueRecord('dj', original);
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(gain.setValueAtTime).toHaveBeenCalledWith(0, 3);
    expect(fetch).toHaveBeenCalledTimes(2);
  } finally {
    zone.dispose();
    cueRecord('dj', original);
  }
  expect(stop).toHaveBeenCalledTimes(2);
});
it('does not resurrect a departed listener when decoding finishes', async () => {
  setup();
  const zone = festivalAudio();
  let finish!: () => void;
  decode.mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve({}); }));
  zone.update(stops.dunes[0].approach, 0);
  await vi.waitFor(() => expect(decode).toHaveBeenCalledOnce());
  zone.dispose();
  finish();
  await Promise.resolve();
  expect(start).not.toHaveBeenCalled();
});
