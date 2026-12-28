import type { Drink } from './drinks';

export const mixes = {
  chai: ['Citrus iced chai', 'Masala float'],
  coffee: ['Espresso tonic', 'Cold brew float'],
  soda: ['Lime fizz', 'Cream soda'],
} satisfies Record<Exclude<Drink, 'sweet'>, [string, string]>;

export type Roast = 'raw' | 'golden' | 'dark' | 'burnt';
export function roast(seconds: number): Roast {
  if (seconds >= 8) return 'burnt';
  if (seconds >= 6) return 'dark';
  return seconds >= 3 ? 'golden' : 'raw';
}

export type Deck = 'dj' | 'loft';
export const records = ['Courtyard', 'Afterglow'] as const;
export type RecordIndex = 0 | 1;
// Choices are local to this tab, independent at each turntable and survive mute.
const playing: Record<Deck, RecordIndex> = { dj: 1, loft: 0 };
export const recordAt = (deck: Deck) => playing[deck];
export function cueRecord(deck: Deck, index: RecordIndex) {
  playing[deck] = index;
  window.dispatchEvent(new Event('house-record'));
}
