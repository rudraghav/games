export interface TagBox {
  id: string;
  /** Centre of the tag on screen, in CSS pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Lower comes first: you, then the people nearest you, then tables. */
  priority: number;
}

/** Tags and labels keep at least this many pixels between each other. */
export const TAG_GAP = 6;

/**
 * Which tags to show: the most important first, skipping any that would come within `gap` of
 * a tag already shown, and never more than `max`. The rest are dropped until there is room.
 */
export function declutter(boxes: readonly TagBox[], max: number, gap = TAG_GAP): Set<string> {
  const shown: TagBox[] = [];
  const ordered = [...boxes].sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  for (const box of ordered) {
    if (shown.length >= max) break;
    const overlaps = shown.some(
      (other) =>
        Math.abs(box.x - other.x) * 2 < box.width + other.width + gap * 2 &&
        Math.abs(box.y - other.y) * 2 < box.height + other.height + gap * 2,
    );
    if (!overlaps) shown.push(box);
  }
  return new Set(shown.map((box) => box.id));
}
