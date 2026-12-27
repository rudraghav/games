import { afterEach, describe, expect, it, vi } from 'vitest';
import { sampleRate, soundBank } from '@/games/last-local/audio';
import { holdForElite } from '@/games/last-local/elites';
import { maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import type { Cue } from '@/games/last-local/types';
import { guns } from '@/games/last-local/weapons';

function setup(stereo = true) {
  const pan = () => ({ pan: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() });
  const source = () => ({
    buffer: null as AudioBuffer | null,
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    onended: null as (() => void) | null,
  });
  const pans: ReturnType<typeof pan>[] = [];
  const sources: ReturnType<typeof source>[] = [];
  const ctx = {
    currentTime: 1,
    state: 'running',
    createGain: () => ({ gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() }),
    createDynamicsCompressor: () => ({ connect: vi.fn() }),
    createBuffer: (_: number, length: number) => {
      const channel = new Float32Array(length);
      return { getChannelData: () => channel };
    },
    createBufferSource: () => {
      const s = source();
      sources.push(s);
      return s;
    },
    createStereoPanner: stereo
      ? () => {
          const p = pan();
          pans.push(p);
          return p;
        }
      : undefined,
    close: async () => {},
  };
  const AudioContext = vi.fn(function () {
    return ctx;
  });
  vi.stubGlobal('window', { AudioContext });
  const bank = soundBank();
  const warn = (signal: Cue['signal'], x: number) =>
    bank.play({ type: 'message', signal, x, y: 10 }, guns[0], false, maps[0], { x: 20, y: 10 });
  return { sources, pans, bank, ctx, AudioContext, warn };
}
afterEach(() => vi.unstubAllGlobals());

describe('Last Local warning audio', () => {
  it.each(['guard', 'mortar', 'caller'] as const)(
    'emits a single %s warning at the source on commitment',
    (kind) => {
      const s = createArena(maps[0], guns[0], 42, false, false);
      Object.assign(s.player, { x: 20, y: 15 });
      s.nav.walls = [];
      spawn(s, 'walker', { x: 17, y: 15 });
      spawn(s, 'walker', { x: 15, y: 16 });
      const e = s.enemies[0];
      e.elite = kind;
      e.special = 0;
      expect(holdForElite(s, e, 1 / 60, 3, true)).toBe(false);
      expect(s.cues).toHaveLength(0);
      for (let i = 0; i < 5; i++) expect(holdForElite(s, e, 1 / 60, 3, false)).toBe(true);
      expect(s.cues).toEqual([{ type: 'message', signal: kind, x: 17, y: 15 }]);
    },
  );
  it('schedules interactive playback and isolates left and right tells while centring reward audio', () => {
    const { sources, pans, bank, AudioContext, warn } = setup();
    warn('caller', 13);
    expect(AudioContext).not.toHaveBeenCalled();
    bank.unlock();
    expect(AudioContext).toHaveBeenCalledWith({ latencyHint: 'interactive' });
    for (let j = 0; j < 100; j++) warn('mortar', 15);
    warn('mortar', 25);
    warn('guard', 14);
    warn('caller', 24);
    warn('contract', 26);
    expect(sources).toHaveLength(5);
    expect(pans).toHaveLength(4);
    expect(sources[0].buffer).toBe(sources[1].buffer);
    expect(pans[0].pan.value).toBeLessThan(-0.5);
    expect(pans[1].pan.value).toBeCloseTo(-pans[0].pan.value);
    const signatures = new Set<number>();
    for (const [i, s] of sources.entries()) {
      expect(s.start).toHaveBeenCalledOnce();
      const pcm = s.buffer!.getChannelData(0);
      expect(pcm.length / sampleRate).toBeLessThan(0.5);
      expect(pcm.every((x) => Number.isFinite(x) && Math.abs(x) < 0.8)).toBe(true);
      expect(pcm.some((x) => Math.abs(x) > 0.15)).toBe(true);
      signatures.add(pcm.reduce((v, x) => Math.imul(v, 31) + Math.round(x * 32767), 0));
      if (i < 4) expect(s.connect).toHaveBeenCalledWith(pans[i]);
    }
    expect(signatures.size).toBe(4);
    sources[0].onended?.();
    expect(pans[0].disconnect).toHaveBeenCalledOnce();
    bank.close();
    for (const p of pans) expect(p.disconnect).toHaveBeenCalledOnce();
  });
  it('places bites on the incoming side and keeps environmental damage centred', () => {
    const { bank, ctx, pans, sources } = setup();
    bank.unlock();
    const player = { x: 20, y: 10 };
    for (const x of [19.5, 20.5, undefined]) {
      bank.play(
        { type: 'hurt', ...player, to: x ? { x, y: 10 } : undefined },
        guns[0],
        false,
        maps[0],
        player,
      );
      ctx.currentTime += 1;
    }
    expect(sources).toHaveLength(3);
    expect(pans).toHaveLength(2);
    expect(pans[0].pan.value).toBeLessThan(-0.35);
    expect(pans[1].pan.value).toBeCloseTo(-pans[0].pan.value);
    expect(sources[0].buffer).toBe(sources[1].buffer);
    bank.close();
  });

  it('retains the final voice for danger on mono devices, and respects suspension and mute', () => {
    const { bank, ctx, sources, pans, warn } = setup(false);
    bank.unlock();
    for (let j = 0; j < 32; j++) {
      ctx.currentTime++;
      warn('guard', 23);
      warn('guard', 17);
    }
    expect(pans).toHaveLength(0);
    expect(sources).toHaveLength(11);
    warn('contract', 20);
    expect(sources).toHaveLength(11);
    bank.play({ type: 'message', text: 'Boss rush', x: 0, y: 0 }, guns[0], false);
    expect(sources).toHaveLength(12);
    sources[0].onended?.();
    sources[1].onended?.();
    bank.suspend();
    warn('mortar', 14);
    bank.close();
    warn('mortar', 25);
    expect(sources).toHaveLength(12);
  });
});
