import { afterEach, describe, expect, it, vi } from 'vitest';
import { soundBank, soundPreview, sampleRate } from '@/games/last-local/audio';
import { maps } from '@/games/last-local/maps';
import { guns, pistol } from '@/games/last-local/weapons';
import type { Cue } from '@/games/last-local/types';

const cue = (type: Cue['type'], text?: string): Cue => ({ type, x: 0, y: 0, text });

class Source {
  loop = false;
  buffer!: { getChannelData: () => Float32Array };
  onended: (() => void) | null = null;
  connect() {}
  start = vi.fn();
  stop = vi.fn();
  disconnect = vi.fn();
}

class Context {
  currentTime = 0;
  state = 'running';
  destination = {};
  sources: Source[] = [];
  createGain() {
    return { gain: { value: 0 }, connect() {}, disconnect() {} };
  }
  createDynamicsCompressor() {
    return { connect() {} };
  }
  createBuffer(channels: number, count: number, rate: number) {
    expect(channels).toBe(1);
    expect(count / rate).toBeLessThan(14);
    const data = new Float32Array(count);
    return { getChannelData: () => data, duration: count / rate };
  }
  createBufferSource() {
    const source = new Source();
    this.sources.push(source);
    return source;
  }
  resume = vi.fn(async () => {
    this.state = 'running';
  });
  close = vi.fn(async () => {
    this.state = 'closed';
  });
}

function setup() {
  const ctx = new Context();
  const AudioContext = vi.fn(function () {
    return ctx;
  });
  vi.stubGlobal('window', { AudioContext });
  const bank = soundBank();
  return { bank, ctx, AudioContext };
}

// Inspect the real generated PCM, not the name of the cue or an oscillator call.
function signature(source: Source) {
  const data = source.buffer.getChannelData();
  expect(data.length / sampleRate).toBeLessThan(1.3);
  expect(source.start).toHaveBeenCalledOnce();
  expect(data.every((x) => Number.isFinite(x) && Math.abs(x) < 1)).toBe(true);
  expect(data.some((x) => Math.abs(x) > 0.05)).toBe(true);
  const hash = data.reduce((v, x) => Math.imul(31, v) + Math.round(x * 32767), 0);
  source.onended?.();
  expect(source.disconnect).toHaveBeenCalledOnce();
  return hash;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Last Local one-shot audio', () => {
  it('waits for an explicit unlock, resumes once and stays silent if the API is missing or denied', () => {
    const { ctx, bank, AudioContext } = setup();
    bank.play(cue('shot'), pistol, false);
    expect(AudioContext).not.toHaveBeenCalled();
    ctx.state = 'suspended';
    bank.unlock();
    bank.unlock();
    expect(AudioContext).toHaveBeenCalledOnce();
    expect(ctx.resume).toHaveBeenCalledOnce();
    expect(ctx.sources).toHaveLength(0);
    bank.close();
    vi.stubGlobal('window', {});
    bank.unlock();
    vi.stubGlobal('window', {
      AudioContext: class {
        constructor() {
          throw new Error('denied');
        }
      },
    });
    bank.unlock();
    bank.play(cue('shot'), pistol, false);
    expect(ctx.sources).toHaveLength(0);
  });

  it('recovers an interrupted Safari audio context on explicit resume without replaying missed shots', () => {
    const { ctx, bank } = setup();
    bank.unlock();
    bank.suspend();
    ctx.state = 'interrupted';
    bank.play(cue('shot'), pistol, false);
    expect(ctx.sources).toHaveLength(0);
    bank.unlock();
    bank.unlock();
    expect(ctx.resume).toHaveBeenCalledOnce();
    expect(ctx.sources).toHaveLength(0);
    bank.play(cue('shot'), pistol, false);
    expect(ctx.sources).toHaveLength(1);
    bank.close();
  });

  it('renders every family, burst and upgraded variant as one distinct, bounded clip', () => {
    const { bank, ctx } = setup();
    bank.unlock();
    const sounds = new Set<number>();
    for (const gun of [pistol, ...guns]) {
      for (const upgraded of gun === pistol ? [false] : [false, true]) {
        ctx.currentTime += 0.2;
        bank.play(cue('shot'), gun, upgraded);
        sounds.add(signature(ctx.sources[ctx.sources.length - 1]));
      }
    }
    expect(sounds.size).toBe(1 + guns.length * 2);
    expect(ctx.sources.length).toBe(sounds.size);
    bank.close();
  });

  it('gives each map event, boss warning and gameplay cue an audible signature and ignores unrelated text', () => {
    const { bank, ctx } = setup();
    bank.unlock();
    const warnings = ['Boss incoming', 'Boss rush', 'Boss volley', 'Boss phase 2'];
    const actions = [
      'hit',
      'kill',
      'blast',
      'link',
      'dash',
      'reload',
      'pickup',
      'hurt',
      'buy',
      'mod',
      'wave',
      'upgrade',
      'extract',
      'over',
    ] as const;
    const hashes = new Set<number>();
    for (const map of maps) {
      bank.play(cue('message', map.eventName), pistol, false, map);
      hashes.add(signature(ctx.sources[ctx.sources.length - 1]));
    }
    const remaining = [...warnings.map((text) => cue('message', text)), ...actions.map((type) => cue(type))];
    for (const event of remaining) {
      ctx.currentTime += 1;
      bank.play(event, pistol, false);
      hashes.add(signature(ctx.sources[ctx.sources.length - 1]));
    }
    bank.play(cue('message', 'Need 25 more scrap'), pistol, false, maps[0]);
    bank.play(cue('message', 'hit'), pistol, false);
    bank.play(cue('message', maps[0].eventName), pistol, false, maps[1]);
    expect(ctx.sources).toHaveLength(maps.length + remaining.length);
    expect(hashes.size).toBe(ctx.sources.length);
    bank.close();
  });

  it('coalesces crowd hits, reuses clips and reserves headroom for incoming danger', () => {
    const { bank, ctx } = setup();
    bank.unlock();
    for (let i = 0; i < 2000; i++) bank.play(cue('hit'), pistol, false);
    expect(ctx.sources).toHaveLength(1);
    for (let i = 0; i < 100; i++) {
      ctx.currentTime += 0.1;
      bank.play(cue('hit'), pistol, false);
      bank.play(cue('kill'), pistol, false);
      bank.play(cue('blast'), pistol, false);
    }
    expect(ctx.sources).toHaveLength(6);
    expect(ctx.sources[0].buffer).toBe(ctx.sources[1].buffer);
    for (let i = 0; i < 100; i++) {
      ctx.currentTime += 0.2;
      bank.play(cue('shot'), pistol, false);
    }
    expect(ctx.sources).toHaveLength(9);
    bank.play(cue('message', 'Boss rush'), pistol, false);
    bank.play(cue('hurt'), pistol, false);
    bank.play(cue('dash'), pistol, false);
    bank.play(cue('mod'), pistol, false);
    expect(ctx.sources).toHaveLength(12);
    ctx.sources[0].onended?.();
    bank.play(cue('mod'), pistol, false);
    expect(ctx.sources).toHaveLength(13);
    bank.close();
    bank.close();
    expect(ctx.close).toHaveBeenCalledOnce();
    expect(ctx.sources[0].stop).not.toHaveBeenCalled();
    for (const source of ctx.sources.slice(1)) {
      expect(source.stop).toHaveBeenCalledOnce();
      expect(source.disconnect).toHaveBeenCalledOnce();
      expect(source.onended).toBeNull();
    }
    bank.play(cue('dash'), pistol, false);
    expect(ctx.sources).toHaveLength(13);
    const fresh = setup();
    bank.unlock();
    bank.play(cue('dash'), pistol, false);
    expect(fresh.ctx.sources).toHaveLength(1);
    bank.close();
  });
});

describe('Last Local soundscapes', () => {
  it('uses a single, quiet, map-specific loop and stops it across pause, switch and mute', () => {
    const { bank, ctx, AudioContext } = setup();
    bank.configure(maps[0], true, true);
    expect(AudioContext).not.toHaveBeenCalled();
    const hashes = new Set<number>();
    bank.unlock();
    for (const map of maps) {
      bank.configure(map, true, true);
      bank.unlock();
      const source = ctx.sources[ctx.sources.length - 1];
      expect(source.loop).toBe(true);
      const data = source.buffer.getChannelData();
      expect(data.length / sampleRate).toBeGreaterThan(7);
      expect(data.every((x) => Number.isFinite(x) && Math.abs(x) < 0.43)).toBe(true);
      expect(Math.abs(data[0] - data[data.length - 1])).toBeLessThan(0.01);
      hashes.add(data.reduce((v, x) => Math.imul(31, v) + Math.round(x * 32767), 0));
    }
    expect(hashes.size).toBe(maps.length);
    expect(ctx.sources).toHaveLength(maps.length);
    bank.suspend();
    bank.suspend();
    for (const source of ctx.sources) {
      expect(source.stop).toHaveBeenCalledOnce();
      expect(source.disconnect).toHaveBeenCalledOnce();
    }
    bank.unlock();
    expect(ctx.sources[maps.length].buffer).toBe(ctx.sources[maps.length - 1].buffer);
    bank.close();
    expect(ctx.sources[maps.length].stop).toHaveBeenCalledOnce();
  });

  it('distinguishes the two shot profiles, blood setting and sparse death cries without horde spam', () => {
    const { bank, ctx } = setup();
    bank.unlock();
    function play(type: Cue['type']) {
      ctx.currentTime += 0.2;
      bank.play(cue(type), guns[0], false);
      return ctx.sources[ctx.sources.length - 1];
    }
    const modern = signature(play('shot'));
    bank.configure(maps[0], true, false);
    expect(signature(play('shot'))).not.toBe(modern);
    const dry = signature(play('hit'));
    bank.configure(maps[0], true, true);
    expect(signature(play('hit'))).not.toBe(dry);
    const before = ctx.sources.length;
    for (let i = 0; i < 100; i++) bank.play(cue('kill'), guns[0], false);
    expect(ctx.sources).toHaveLength(before + 1);
    const first = ctx.sources[before];
    expect(first.buffer.getChannelData().length / sampleRate).toBeGreaterThan(0.4);
    expect(play('kill').buffer.getChannelData().length / sampleRate).toBeLessThan(0.3);
    ctx.currentTime += 1;
    expect(signature(play('kill'))).not.toBe(signature(first));
    bank.close();
  });

  it('resumes on the same beat and resets to beat one when moving to another arena', () => {
    const { ctx, bank } = setup();
    bank.configure(maps[0], true, true);
    bank.unlock();
    const loop = ctx.sources[0].buffer;
    const length = loop.getChannelData().length / sampleRate;
    ctx.currentTime = 2 * length + 1.25;
    bank.suspend();
    ctx.currentTime += 14;
    bank.unlock();
    const next = ctx.sources.at(-1)!;
    expect(next.buffer).toBe(loop);
    expect(next.start.mock.calls[0][1]).toBeCloseTo(1.25);
    ctx.currentTime += 0.45;
    bank.suspend();
    ctx.currentTime += 4;
    bank.unlock();
    expect(ctx.sources.at(-1)!.start.mock.calls[0][1]).toBeCloseTo(1.7);
    bank.suspend();
    bank.configure(maps[1], true, true);
    expect(ctx.sources).toHaveLength(3);
    bank.unlock();
    expect(ctx.sources.at(-1)!.start).toHaveBeenCalledWith(0, 0);
    expect(ctx.sources.at(-1)!.buffer).not.toBe(loop);
    bank.close();
  });

  it('schedules the opening siege call once while the audio device is waking', async () => {
    const { ctx, bank } = setup();
    ctx.state = 'suspended';
    let wake!: () => void;
    const ready = new Promise<void>((resolve) => {
      wake = resolve;
    });
    ctx.resume.mockImplementationOnce(async () => {
      await ready;
      ctx.state = 'running';
    });
    bank.configure(maps[0], true, true);
    for (let i = 0; i < 4; i++) {
      bank.unlock();
      bank.play(cue('wave', 'Siege 1 · Flank'), pistol, false);
      bank.play(cue('shot'), pistol, false);
    }
    expect(ctx.resume).toHaveBeenCalledOnce();
    expect(ctx.sources).toHaveLength(2);
    expect(ctx.sources[0].loop).toBe(true);
    expect(ctx.sources[1].loop).toBe(false);
    wake();
    await ready;
    bank.play(cue('shot'), pistol, false);
    expect(ctx.sources).toHaveLength(3);
    bank.close();
  });

  it('admits the first new siege signal and gun immediately on switching a crowded arena', () => {
    const { ctx, bank } = setup();
    bank.configure(maps[0], false, true);
    bank.unlock();
    for (let n = 0; n < 125; n++) {
      ctx.currentTime += 0.05;
      for (const type of ['kill', 'hit', 'shot'] as const) bank.play(cue(type), guns[0], false);
    }
    // Nine combat voices and three priority events fill the mixer.
    bank.play(cue('message', 'Boss volley'), guns[0], false);
    bank.play(cue('hurt'), guns[0], false);
    bank.play(cue('wave', 'Round 5'), guns[0], false);
    const old = [...ctx.sources];
    expect(old).toHaveLength(13); // 12 voices and one ambient loop
    const last = ctx.sources.at(-1)!;
    bank.configure(maps[1], false, true);
    bank.play(cue('wave', 'Siege 6 · Flank'), guns[0], false);
    const signal = ctx.sources.at(-1)!;
    bank.play(cue('shot'), guns[0], false);
    expect(ctx.sources).toHaveLength(16);
    for (const source of old) {
      expect(source.stop).toHaveBeenCalledOnce();
      expect(source.disconnect).toHaveBeenCalledOnce();
      expect(source.onended).toBeNull();
    }
    expect(signal.buffer.getChannelData().length).not.toBe(last.buffer.getChannelData().length);
    expect(signature(signal)).not.toBe(0);
    bank.close();
  });

  it('keeps all eight expansion soundscapes distinct and deterministic without a browser', () => {
    const ids = ['charminar', 'bangkok', 'vegas', 'antarctica', 'filmcity', 'singapore', 'berlin', 'kyoto'];
    const sounds = new Set<number>();
    for (const id of ids) {
      const map = maps.find((m) => m.id === id)!;
      const preview = soundPreview(map, true, true, 1.5);
      const base = preview.finish();
      preview.play(0.25, cue('message', map.eventName), guns[0], false);
      const result = preview.finish();
      expect(result.length).toBe(sampleRate * 1.5);
      expect(result.some((x, i) => Math.abs(x - base[i]) > 0.09)).toBe(true);
      const rerun = soundPreview(map, true, true, 1.5);
      rerun.play(0.25, cue('message', map.eventName), guns[0], false);
      const copy = rerun.finish();
      expect(result.every((x, i) => Number.isFinite(x) && x === copy[i])).toBe(true);
      sounds.add(base.reduce((v, x) => Math.imul(31, v) + Math.round(x * 32767), 0));
    }
    expect(sounds.size).toBe(ids.length);
  });

  it('mixes a bounded offline preview with the same timeline gates', () => {
    const preview = soundPreview(maps[0], true, true, 2);
    const quiet = preview.finish();
    preview.play(0.5, cue('shot'), guns[1], true);
    preview.play(0.55, cue('kill'), guns[1], true);
    const reference = preview.finish();
    for (let i = 0; i < 100; i++) preview.play(0.55, cue('kill'), guns[1], true);
    const out = preview.finish();
    expect(out.length).toBe(sampleRate * 2);
    expect(out.every((x, i) => Number.isFinite(x) && Math.abs(x) < 1 && x === reference[i])).toBe(true);
    expect(out.slice(0, sampleRate / 2).every((x, i) => x === quiet[i])).toBe(true);
    expect(out.some((x, i) => Math.abs(x - quiet[i]) > 0.4)).toBe(true);
  });
});
