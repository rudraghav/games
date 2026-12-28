export type Bounds = Pick<DOMRectReadOnly, 'left' | 'right' | 'top' | 'bottom'>;

export function overlapsHud(boxes: readonly Bounds[], x: number, y: number, half: number) {
  return boxes.some(
    (b) => x + half + 4 > b.left && x - half - 4 < b.right && y + 14 > b.top && y - 14 < b.bottom,
  );
}

// Measure after layout, never in the animation loop. A wrapping message or
// disappearing action can also shift the other controls without resizing them.
export function labelSpace(root: HTMLElement, items: HTMLElement[]) {
  const boxes: Bounds[] = [];
  const observer =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(() => {
          boxes.length = 0;
          const area = root.getBoundingClientRect();
          if (!area.width || !area.height) return;
          for (const item of items) {
            if (item.hidden) continue;
            const r = item.getBoundingClientRect();
            if (r.width && r.height)
              boxes.push({
                left: r.left - area.left,
                top: r.top - area.top,
                right: r.right - area.left,
                bottom: r.bottom - area.top,
              });
          }
        });
  observer?.observe(root);
  for (const item of items) observer?.observe(item);
  return { boxes, dispose: () => observer?.disconnect() };
}

// Move a clipped north/south pointer toward the centre, never into the
// opposite control bar. In the tightest layouts only the radar remains.
export function pointerLane(boxes: readonly Bounds[], x: number, y: number, height: number) {
  const sign = y < height / 2 ? 1 : -1;
  for (let i = 0; i <= boxes.length; i++) {
    const box = boxes.find(
      (b) => x + 42 > b.left && x - 42 < b.right && y + 14 > b.top && y - 14 < b.bottom,
    );
    if (!box) return y;
    y = sign > 0 ? box.bottom + 16 : box.top - 16;
    if ((y - height / 2) * sign >= 0) break;
  }
}
