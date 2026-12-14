import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDestinationAudio } from '../destination-audio';
import { PORTRAIT_YAW } from './camera';
import { nearbyMix, landmarkMix, landmarkSamples, SAMPLE_RATE } from './destination-audio';

describe('sound at the central landmark', () => {
  it('fades as you walk away and rejects invalid coordinates', () => {
    const level = (x: number) => landmarkMix({ x, z: 0.5 }, 0).level;
    expect(level(0)).toBe(1);
    expect(level(2.5)).toBe(1);
    expect(level(4)).toBeGreaterThan(level(8));
    expect(level(8)).toBeGreaterThan(level(14.6));
    expect(level(14.6)).toBeGreaterThan(0);
    expect(level(18)).toBe(0);
    expect(level(NaN)).toBe(0);
    expect(landmarkMix({ x: 1, z: 2 }, Infinity)).toEqual({ level: 0, pan: 0 });
  });

  it('keeps sound on the same side as the object, including on a turned phone', () => {
    const pan = (x: number, z: number, yaw = 0) => landmarkMix({ x, z }, yaw).pan;
    expect(pan(-5, 0.5)).toBeCloseTo(0.75);
    expect(pan(5, 0.5)).toBeCloseTo(-0.75);
    expect(pan(0, 0.5)).toBeCloseTo(0);
    expect(Math.abs(pan(0.05, 0.5))).toBeLessThan(0.02);
    expect(pan(5, 0.5, PORTRAIT_YAW)).toBeCloseTo(0);
    expect(pan(0, -5, PORTRAIT_YAW)).toBeCloseTo(0.75);
    expect(pan(0, 5, PORTRAIT_YAW)).toBeCloseTo(-0.75);
  });

  for (const id of ['terrace', 'garden', 'reef', 'stars'] as const) {
    it(`keeps ${id} audible but below game cues, with no spike at the seam`, () => {
      for (const accent of [false, true]) {
        const samples = landmarkSamples(id, accent);
        expect(samples.length).toBe((accent ? 2 : 19) * SAMPLE_RATE);
        const peak = samples.reduce((max, next) => Math.max(max, Math.abs(next)), 0);
        const rms = Math.sqrt(samples.reduce((sum, next) => sum + next ** 2, 0) / samples.length);
        expect(peak).toBeLessThan(0.25);
        expect(rms).toBeGreaterThan(0.003);
        expect(rms).toBeLessThan(0.03);
        expect(Math.abs(samples[0] - samples[samples.length - 1])).toBeLessThan(0.05);
      }
    });
  }
});

describe('lifetime of the landmark sound', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('does nothing before opt-in or in a place without a new source', () => {
    vi.stubGlobal('document', {});
    vi.stubGlobal('window', { localStorage: { getItem: () => 'off' } });
    for (const id of ['garden', 'salon', 'unknown']) {
      const silent = createDestinationAudio(id);
      silent.update({ x: 1, z: 2 }, 0);
      silent.accent();
      silent.dispose();
    }
  });

  it('mutes in the background, reuses the context and releases its own loop on exit', async () => {
    const tab = Object.assign(new EventTarget(), { hidden: false });
    vi.stubGlobal('document', tab);
    vi.stubGlobal(
      'window',
      Object.assign(new EventTarget(), { localStorage: { getItem: () => 'on' } }),
    );
    const level = { value: 1, setTargetAtTime: vi.fn(), setValueAtTime: vi.fn() };
    const stereo = { pan: { setTargetAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() };
    const track = { start: vi.fn(), stop: vi.fn(), connect: vi.fn() };
    const player = await import('@/shared/sound-player');
    const output = {
      state: 'suspended',
      currentTime: 5,
      resume: vi.fn(async () => undefined),
      createGain: () => ({ gain: level, connect: () => stereo }),
      createStereoPanner: () => stereo,
      createBuffer: () => ({ copyToChannel: vi.fn() }),
      createBufferSource: () => track,
    };
    const audio = vi.spyOn(player, 'audio').mockReturnValue(output as unknown as AudioContext);
    const gone = createDestinationAudio('garden');
    gone.dispose();
    const source = createDestinationAudio('reef');
    source.update({ x: -4, z: 0.5 }, 0);
    await vi.dynamicImportSettled();
    expect(audio).toHaveBeenCalledTimes(1);
    expect(track.start).toHaveBeenCalledTimes(1);
    expect(stereo.pan.setTargetAtTime).toHaveBeenCalledWith(0.75, 5, expect.any(Number));
    tab.dispatchEvent(new Event('pointerup'));
    expect(output.resume).toHaveBeenCalledOnce();
    output.state = 'running';
    tab.hidden = true;
    tab.dispatchEvent(new Event('visibilitychange'));
    expect(level.setValueAtTime).toHaveBeenLastCalledWith(0, 5);
    source.accent();
    expect(track.start).toHaveBeenCalledTimes(1);
    tab.hidden = false;
    tab.dispatchEvent(new Event('visibilitychange'));
    source.accent();
    source.accent();
    expect(track.start).toHaveBeenCalledTimes(2);
    source.dispose();
    source.dispose();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(stereo.disconnect).toHaveBeenCalledOnce();
  });
});

describe('a nearby guest’s toy or glass', () => {
  it('follows the guest and the camera and stops at chat range', () => {
    const at = { x: 1, z: 1 };
    expect(nearbyMix(at, at, 0)).toEqual({ level: 1, pan: 0 });
    expect(nearbyMix(at, { x: 5, z: 1 }, 0).pan).toBeGreaterThan(0);
    expect(nearbyMix(at, { x: -3, z: 1 }, 0).pan).toBeLessThan(0);
    expect(nearbyMix(at, { x: 1, z: 5 }, PORTRAIT_YAW).pan).toBeGreaterThan(0);
    expect(nearbyMix(at, { x: 6, z: 1 }, 0).level).toBeLessThan(
      nearbyMix(at, { x: 3, z: 1 }, 0).level,
    );
    expect(nearbyMix(at, { x: 8, z: 1 }, 0).level).toBe(0);
    expect(nearbyMix(at, { x: NaN, z: 1 }, 0).level).toBe(0);
  });
});
