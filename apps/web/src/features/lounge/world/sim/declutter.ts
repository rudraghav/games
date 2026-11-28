export interface TagBox {
  id: string;
  /** Centre of the tag on screen, in CSS pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Lower comes first: you, then whoever is selected or talking, then the nearest. */
  priority: number;
}

/**
 * Which name tags to show: the most important first, skipping any that would overlap a tag
 * already shown, and never more than `max`. The rest fade out until there is room.
 */
export function declutter(boxes: readonly TagBox[], max: number, gap = 4): Set<string> {
  const shown: TagBox[] = [];
  const ordered = [...boxes].sort((a, b) => a.priority - b.priority);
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
