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

export interface Placement extends TagBox {
  /** Other centres to try, in order, when the first would overlap (a table label above its
   * table, or on its far side). */
  alternatives?: { x: number; y: number }[];
  /** Always there and never moved: a person's circle, which labels must keep clear of. */
  fixed?: boolean;
  /** A fixed box this label may touch (a person's own circle, for their own tag). */
  ignore?: string;
}

function overlaps(a: TagBox, b: TagBox, gap: number) {
  return Math.abs(a.x - b.x) * 2 < a.width + b.width + gap * 2 && Math.abs(a.y - b.y) * 2 < a.height + b.height + gap * 2;
}

/**
 * Where each label goes: fixed boxes (people's circles) first, then labels by priority, each at
 * the first of its positions that keeps `gap` pixels from everything already placed; a label
 * with no free position is dropped, as are any past `max`. Returns the chosen centres by id.
 */
export function place(boxes: readonly Placement[], max: number, gap = TAG_GAP) {
  const placed: Placement[] = boxes.filter((box) => box.fixed);
  const chosen = new Map<string, { x: number; y: number }>();
  const ordered = boxes.filter((box) => !box.fixed).sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  for (const box of ordered) {
    if (chosen.size >= max) break;
    for (const at of [{ x: box.x, y: box.y }, ...(box.alternatives ?? [])]) {
      const candidate = { ...box, ...at };
      if (placed.some((other) => other.id !== box.ignore && overlaps(candidate, other, gap))) continue;
      placed.push(candidate);
      chosen.set(box.id, at);
      break;
    }
  }
  return chosen;
}

/**
 * Which tags to show: the most important first, skipping any that would come within `gap` of
 * a tag already shown, and never more than `max`. The rest are dropped until there is room.
 */
export function declutter(boxes: readonly TagBox[], max: number, gap = TAG_GAP): Set<string> {
  return new Set(place(boxes, max, gap).keys());
}


/** A private table sign is also a button. Allow a full finger target without
 * moving an off-screen table's label onto a different rug. */
export const TABLE_TARGET = 44;
export function fitTableButton(
  at: { x: number; y: number },
  width: number,
  size: { width: number; height: number },
  insets: { left: number; right: number; top: number; bottom: number },
) {
  const left = insets.left + width / 2;
  const right = size.width - insets.right - width / 2;
  if (left > right || at.x < 0 || at.x > size.width ||
      at.y - TABLE_TARGET / 2 < insets.top ||
      at.y + TABLE_TARGET / 2 > size.height - insets.bottom) return null;
  return { x: Math.min(right, Math.max(left, at.x)), y: at.y };
}
