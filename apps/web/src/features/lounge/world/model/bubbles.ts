import { TOY_REVEAL_MS, toyPendingText, type Toy } from './toys';

/**
 * How a chat bubble is shown over a person (the words themselves are in `lounge-world.ts`).
 * Pure, so the scene only writes what these return.
 */

/** Bubbles keep at least this far from the screen's left and right edges, in pixels. */
export const BUBBLE_EDGE = 8;
/** The tail stays this far inside the bubble's rounded corners, in pixels. */
const TAIL_INSET = 16;

/**
 * Hold a bubble of `width` centred near `x` fully on a screen `screen` wide: the centre it
 * gets, and how far (in pixels, right is positive) its tail sits from that centre so it still
 * points at the speaker. A bubble wider than the screen is centred on the screen.
 */
export function holdInside(x: number, width: number, screen: number) {
  const half = width / 2;
  const low = half + BUBBLE_EDGE;
  const high = screen - half - BUBBLE_EDGE;
  const held = low > high ? screen / 2 : Math.min(high, Math.max(low, x));
  return { x: held, tail: tailOffset(x, held, width) };
}

/** How far from a bubble's centre its tail sits to point at a speaker at `speakerX`. */
export function tailOffset(speakerX: number, bubbleX: number, width: number) {
  const reach = Math.max(0, width / 2 - TAIL_INSET);
  return Math.min(reach, Math.max(-reach, speakerX - bubbleX));
}

/**
 * Where a bubble may sit, best first: over the speaker, then slid right or left (the tail
 * still reaches them), then a row higher, then under the speaker (`below`, the centre there),
 * then two rows up. The scene takes the first that covers nobody else's circle and no other
 * bubble, so a bubble does not hide the person standing behind.
 */
export function bubbleSpots(speakerX: number, y: number, width: number, height: number, screen: number, below?: number) {
  const hold = (x: number) => holdInside(x, width, screen).x;
  const slide = Math.max(0, width / 2 - TAIL_INSET - 8);
  const over = hold(speakerX);
  const right = hold(speakerX + slide);
  const left = hold(speakerX - slide);
  // A row up is high enough to clear a circle standing in the bubble's own row; a second
  // row clears that person's own bubble too (three people talking in a huddle).
  const up = y - (height / 2 + 44);
  const higher = up - (height + 12);
  return [
    { x: over, y },
    { x: right, y },
    { x: left, y },
    { x: over, y: up },
    { x: right, y: up },
    { x: left, y: up },
    // Under the speaker (their name tag moves aside): a wide bubble on a narrow phone
    // cannot slide, and the rows above may hold other people's bubbles.
    ...(below === undefined ? [] : [{ x: over, y: below }]),
    { x: over, y: higher },
  ];
}

/**
 * The words a bubble shows now. An action (an emote or a toy) over someone else leads with
 * their name ("Ben waves"), because several people stand close and a bare "waves" has no
 * owner; your own needs none. A toy holds its result back for a beat ("rolls a die…").
 */
export function bubbleWords(
  bubble: { text: string; at: number; emote: string | null; toy: Toy | null; landmark?: boolean },
  name: string | null,
  now: number,
) {
  const words = bubble.toy && now - bubble.at < TOY_REVEAL_MS ? toyPendingText(bubble.toy.kind) : bubble.text;
  return name && (bubble.emote || bubble.toy || bubble.landmark) ? `${name} ${words}` : words;
}
