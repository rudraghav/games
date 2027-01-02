import { expect, it } from 'vitest';
import { stream } from './stream';

// The painted floors and the sounds are only repeatable while these exact sequences hold.
it.each([-1290177, 0, 17, 713, 342541, 975144, 4294967295])(
  'keeps the sequence of seed %i',
  (seed) => {
    const one = stream(seed);
    const two = stream(seed);
    const three = stream(seed);
    let state = seed;
    for (let i = 0; i < 500; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const n = 1 + (i % 400);
      expect(one.next()).toBe(state / 4294967296);
      expect(two.upTo(n)).toBe(Math.floor((state * n) / 4294967296));
      expect(three.pick(n)).toBe((state >>> 8) % n);
    }
  },
);
