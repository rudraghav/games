import { afterEach, describe, expect, it, vi } from 'vitest';
import { destinations } from '@/shared/lounge-path';
import * as player from '@/shared/sound-player';
import { DanceAudio, danceMix } from './dance-audio';
import { PORTRAIT_YAW } from './model/camera';
import { EARSHOT } from './model/presence';

const self = { x: 0, z: 0, dance: 'sway' as const };

function mockContext() {
  const pan = { setTargetAtTime: vi.fn() };
  const stereo = { pan, connect: vi.fn(), disconnect: vi.fn() };
  const level = { value: 0, setTargetAtTime: vi.fn(), setValueAtTime: vi.fn() };
  const gain = { gain: level, connect: () => stereo, disconnect: vi.fn() };
  const voice = () => ({
    start: vi.fn(),
    stop: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    onended: null as null | (() => void),
    buffer: null as null | AudioBuffer,
  });
  const sources: ReturnType<typeof voice>[] = [];
  const samples: Float32Array[] = [];
  const context = {
    currentTime: 10,
    state: 'running',
    baseLatency: 0.01,
    outputLatency: 0.025,
    resume: vi.fn(async () => {}),
    createStereoPanner: () => stereo,
    createGain: () => gain,
    createBuffer: (_channels: number, length: number) => {
      const data = new Float32Array(length);
      samples.push(data);
      return { getChannelData: () => data };
    },
    createBufferSource: () => {
      const source = voice();
      sources.push(source);
      return source;
    },
  };
  const audio = vi.spyOn(player, 'audio').mockReturnValue(context as unknown as AudioContext);
  return { audio, context, level, gain, stereo, sources, samples };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('one percussion bus per private floor', () => {
  it('follows the loudest dancer and pans the group relative to the camera', () => {
    const mix = (x: number, yaw = 0) => danceMix(self, [{ ...self, x }], yaw);
    expect(mix(1).level).toBeGreaterThan(mix(5).level);
    expect(mix(EARSHOT)).toEqual({ level: 0, pan: 0 });
    expect(mix(NaN)).toEqual({ level: 0, pan: 0 });
    expect(mix(-3).pan).toBeLessThan(0);
    expect(mix(3, PORTRAIT_YAW).pan).toBeCloseTo(0);
    expect(danceMix(self, [{ ...self, x: -4 }, { ...self, x: 4 }]).pan).toBe(0);
    expect(danceMix(self, Array(30).fill(self))).toEqual({ level: 1, pan: 0 });
  });

  it('aligns one downbeat across the loop, compensates latency and skips missed notes', async () => {
    const { audio, context, sources, stereo } = mockContext();
    const drums = new DanceAudio('salon');
    const dancers = Array(30).fill(self);
    drums.update(15.7, self, dancers);
    expect(audio).not.toHaveBeenCalled();
    expect(await drums.start()).toBe(true);
    drums.update(15.7, self, dancers);
    context.currentTime += 0.07;
    drums.update(15.84, self, dancers);
    expect(sources).toHaveLength(1);
    expect(sources[0].start.mock.calls[0][0]).toBeCloseTo(10.115);
    sources[0].onended?.();
    expect(sources[0].disconnect).toHaveBeenCalledOnce();
    context.currentTime = 24;
    drums.update(11.7, self, dancers);
    expect(sources).toHaveLength(2);
    expect(sources[1].start.mock.calls[0][0]).toBeCloseTo(24.115);
    drums.stop();
    drums.stop();
    expect(sources[0].stop).not.toHaveBeenCalled();
    expect(sources[1].stop).toHaveBeenCalledOnce();
    expect(stereo.disconnect).toHaveBeenCalledOnce();
    drums.update(0, self, dancers);
    expect(sources).toHaveLength(2);
  });

  it('withdraws a pending strike as soon as everyone leaves earshot', async () => {
    const { sources, level } = mockContext();
    const drums = new DanceAudio('garden');
    await drums.start();
    drums.update(15.7, self, [self]);
    drums.update(15.71, self, []);
    expect(sources[0].stop).toHaveBeenCalledOnce();
    expect(sources[0].disconnect).toHaveBeenCalledOnce();
    expect(level.setValueAtTime).toHaveBeenCalledWith(0, 10);
    drums.stop();
  });

  it('cannot reconnect after a late audio permission or a failed start', async () => {
    const { context, samples, audio } = mockContext();
    context.state = 'suspended';
    const drums = new DanceAudio('terrace');
    const opening = drums.start();
    drums.stop();
    context.state = 'running';
    expect(await opening).toBe(false);
    expect(samples).toHaveLength(0);
    audio.mockImplementation(() => {
      throw new Error('Web Audio unavailable');
    });
    expect(await drums.start()).toBe(false);
  });

  it('renders three quiet one-shots with a distinct rim tap in each space', async () => {
    const { samples } = mockContext();
    for (const zone of destinations) {
      const drums = new DanceAudio(zone);
      expect(await drums.start()).toBe(true);
      drums.stop();
    }
    expect(samples).toHaveLength(3 * destinations.length);
    expect(new Set(samples.filter((_, i) => i % 3 === 1).map((s) => s[85])).size).toBe(destinations.length);
    for (const data of samples) {
      const peak = Math.max(...data.map(Math.abs));
      expect(peak).toBeGreaterThan(0.01);
      expect(peak).toBeLessThan(0.17);
      expect(data[0]).toBeCloseTo(0);
      expect(data[data.length - 1]).toBeCloseTo(0, 4);
    }
  });
});
