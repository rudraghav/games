import { expect, it, vi } from 'vitest';
import { Store } from './store';

const empty = { count: 0, word: '' };
class Counter extends Store<typeof empty> {
  constructor() {
    super(empty);
  }
  count = (count: number) => this.patch({ count });
  clear = () => this.replace(empty);
}

it('merges a patch, and hands back the very object it was given', () => {
  const store = new Counter();
  expect(store.snapshot()).toBe(empty);
  store.count(2);
  expect(store.snapshot()).toEqual({ count: 2, word: '' });
  expect(store.snapshot()).toBe(store.snapshot());
  store.clear();
  expect(store.snapshot()).toBe(empty);
});

it('tells every listener after each change, even when one leaves on hearing it', () => {
  const store = new Counter();
  const second = vi.fn(() => store.snapshot().count);
  const first = vi.fn(() => leave());
  const leave = store.subscribe(first);
  const stop = store.subscribe(second);
  store.count(1);
  store.count(1);
  expect(first).toHaveBeenCalledOnce();
  expect(second.mock.results.map((result) => result.value)).toEqual([1, 1]);
  stop();
  store.clear();
  expect(second).toHaveBeenCalledTimes(2);
});
