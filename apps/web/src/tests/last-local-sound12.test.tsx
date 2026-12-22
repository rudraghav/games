import { describe, expect, it } from 'vitest';
import { sampleRate, soundPreview } from '@/games/last-local/audio';
import { classicMaps } from '@/games/last-local/classic-maps';
import { powerFor } from '@/games/last-local/special';
import { soundscape } from '@/games/last-local/sound-scene';
import { render } from '@/games/last-local/sound-synthesis';
import { reload, shot } from '@/games/last-local/sound-weapons';
import type { Cue } from '@/games/last-local/types';
import { guns, pistol } from '@/games/last-local/weapons';

const peak = (data: Float32Array) => data.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
const rms = (data: Float32Array) => Math.sqrt(data.reduce((v, x) => v + x * x, 0) / data.length);
const signature = (data: Float32Array) =>
  data.reduce((v, x) => Math.imul(v, 31) + Math.round(x * 32767), 0);
const position = { x: 3, y: 3 };

describe('Last Local combat mix', () => {
  it('keeps attacks ahead of tails on every gun and varies reload mechanisms', () => {
    const mechanisms = new Set<number>();
    for (const gun of [pistol, ...guns]) {
      const pcm = render(shot(gun, false, true));
      const attack = rms(pcm.subarray(0, sampleRate * 0.025));
      expect(attack, gun.name).toBeGreaterThan(0.17);
      expect(attack, gun.name).toBeGreaterThan(5 * rms(pcm.subarray(-sampleRate * 0.025)));
      const mag = render(reload(gun));
      expect(peak(mag)).toBeGreaterThan(0.18);
      expect(mag.length / sampleRate).toBeLessThan(0.4);
      mechanisms.add(signature(mag));
    }
    expect(mechanisms.size).toBeGreaterThan(15);
  });

  it('changes the forged payload signature independently of the weapon noise seed', () => {
    const signatures = new Set<number>();
    const effects = new Set(guns.map((gun) => gun.evoEffect));
    for (const evoEffect of effects) {
      const gun = { ...guns[0], evoEffect };
      const data = render(shot(gun, true, false));
      signatures.add(signature(data));
    }
    expect(signatures.size).toBe(effects.size);
  });

  it('rotates four shot takes, with rejected triggers leaving the cycle intact', () => {
    const preview = soundPreview(classicMaps[0], true, true, 2.5);
    const base = preview.finish();
    for (let i = 0; i < 5; i++) {
      const shot: Cue = { type: 'shot', ...position };
      preview.play(i / 2, shot, guns[0], false);
      preview.play(i / 2 + 0.01, shot, guns[0], false);
    }
    // Undo final soft limiting and subtract the moving soundscape.
    const pcm = preview.finish().map((v, i) => Math.atanh(v) - Math.atanh(base[i]));
    const take = (index: number) =>
      pcm.subarray((index * sampleRate) / 2, (index * sampleRate) / 2 + 2400);
    const first = take(0);
    for (let i = 1; i < 5; i++) {
      const difference = rms(take(i).map((x, j) => x - first[j]));
      if (i === 4) expect(difference).toBeLessThan(1e-6);
      else expect(difference).toBeGreaterThan(0.04);
    }
  });

  it('keeps walls and armour dry, and applies blood to body hits only', () => {
    function contacts(blood: boolean) {
      const mix = soundPreview(classicMaps[1], true, blood, 1);
      const hit: Cue = { type: 'hit', ...position, color: pistol.color };
      mix.play(0, hit, pistol, false);
      mix.play(0.5, { ...hit, to: position }, pistol, false);
      return mix.finish();
    }
    const wet = contacts(true),
      dry = contacts(false);
    const delta = wet.map((x, i) => x - dry[i]);
    expect(peak(delta.subarray(0, sampleRate / 2))).toBe(0);
    expect(peak(delta.subarray(sampleRate / 2))).toBeGreaterThan(0.08);
  });

  it('keeps headroom in sustained automatic fire mixed with hits, blasts and deaths', () => {
    const gun = guns.reduce((a, b) => (a.rate > b.rate ? a : b));
    const mix = soundPreview(classicMaps[2], true, true, 2);
    for (let t = 0; t < 2; t += 1 / (gun.rate * 1.75)) {
      for (const type of ['shot', 'hit', 'kill', 'blast'] as const)
        mix.play(t, { type, ...position, to: position }, gun, true);
    }
    const pcm = mix.finish();
    expect(peak(pcm)).toBeLessThan(0.95);
    expect(rms(pcm)).toBeLessThan(0.32);
    expect(rms(pcm)).toBeGreaterThan(0.12);
  });

  it('separates each ambient loop, hazard and power from ordinary explosions', () => {
    const sounds = new Set<number>();
    for (const map of classicMaps) {
      const loop = soundscape(map.id, true);
      expect(loop[0]).toBeCloseTo(loop[loop.length - 1], 6);
      expect(rms(loop)).toBeLessThan(0.05);
      sounds.add(signature(loop));
      const mix = soundPreview(map, true, false, 2);
      const ambient = mix.finish();
      mix.play(0, { type: 'message', text: map.eventName, ...position }, pistol, false);
      mix.play(1, { type: 'blast', ...position }, pistol, false);
      const first = mix.finish();
      mix.play(1, { type: 'blast', text: powerFor(map).name, ...position }, pistol, false);
      const final = mix.finish();
      const hazard = first.subarray(0, sampleRate).map((x, i) => x - ambient[i]);
      const power = final.subarray(sampleRate).map((x, i) => x - first[i + sampleRate]);
      for (const response of [hazard, power]) {
        expect(peak(response)).toBeGreaterThan(0.1);
        sounds.add(signature(response));
      }
    }
    expect(sounds.size).toBe(12);
  });
});
