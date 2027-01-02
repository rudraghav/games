// The Soaked: the four people the zombies were, and the way in to their models and movement.
import type { Kind } from './cast-rig';

export { body, sculpt, type Figure, type Kind, type Model } from './cast-rig';
export { pose } from './cast-pose';

const SHARED = { skin: 0x7b7c69, hair: 0x17110d, shoe: 0x1a1614 };

/** A zombie's `kind` is an index into this list. */
export const KINDS: readonly Kind[] = [
  {
    name: 'driver',
    seed: 3,
    collar: true,
    palette: { ...SHARED, top: 0x4f6f80, trousers: 0x4b4234, collar: 0x54241b },
  },
  {
    name: 'cook',
    seed: 8,
    hair: false,
    palette: {
      ...SHARED,
      skin: 0x828371,
      top: 0x3c4245,
      trousers: 0x7a6a50,
      collar: 0x6b6152,
    },
  },
  {
    name: 'traveller',
    seed: 5,
    collar: true,
    palette: {
      ...SHARED,
      skin: 0x6c7468,
      top: 0x63291e,
      trousers: 0x6a5a40,
      collar: 0x6b4a22,
    },
  },
  {
    name: 'conductor',
    seed: 21,
    palette: {
      ...SHARED,
      skin: 0x757a6a,
      top: 0x6a5c36,
      trousers: 0x2f332c,
      collar: 0x3a2a1c,
    },
  },
];
