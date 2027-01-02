import { describe, expect, it } from 'vitest';
import { idle } from './model';
import { decodeInput, encodeInput, inputBuffer } from './network-wire';

describe('Cinder Cross LAN controls', () => {
  it('round trips local controls and only permits bounded input packets', () => {
    const input = {
      ...idle(-1.73, 0.371),
      forward: 0.5,
      right: -1,
      aim: true,
      fire: true,
      sprint: true,
      reload: true,
      use: true,
      swap: true,
    };
    expect(decodeInput(encodeInput(input))).toEqual(input);
    expect(decodeInput(encodeInput(idle(10 * Math.PI + 0.5)))).toEqual(idle(0.5));
    for (const bad of [
      null,
      {},
      'start',
      { hp: 100 },
      [1],
      [0, 0, 0, 0, 0, 0],
      [-1001, 0, 0, 0, 0],
      [0, 1001, 0, 0, 0],
      [0, 0, 62833, 0, 0],
      [0, 0, 0, -15709, 0],
      [0, 0, 0, 0, 64],
      [1.5, 0, 0, 0, 0],
      [0, 0, NaN, 0, 0],
      [0, 0, 0, 0, '1'],
    ]) {
      expect(decodeInput(bad)).toBeUndefined();
    }
  });

  it('consumes discrete actions once, preserves fast taps and clears stale controls', () => {
    const controls = inputBuffer();
    const intent = { ...idle(1), forward: 1 };
    controls.push({ ...intent, use: true, fire: true });
    controls.push({ ...intent, swap: true, reload: true });
    controls.push(intent);
    expect(controls.take()).toEqual({ ...intent, fire: true, use: true, swap: true, reload: true });
    expect(controls.take()).toEqual(intent);
    controls.push({ ...intent, fire: true, swap: true });
    controls.take();
    expect(controls.take()).toEqual({ ...intent, fire: true });
    controls.stop();
    expect(controls.take()).toEqual(idle(1));
  });
});
