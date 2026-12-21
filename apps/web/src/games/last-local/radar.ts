import type { Arena, Point, Rect, State } from './types';

// Draw the real collision rectangles. The paused plan tracks the open gate and
// the player, and never contains future spawns or invisible loot.
export function radar(map: Arena, state?: State) {
  const box = (r: Rect, fill: string, opacity = 1) =>
    `<rect x="${r.x - r.w / 2}" y="${r.y - r.h / 2}" width="${r.w}" height="${r.h}" rx=".2" fill="${fill}" opacity="${opacity}"/>`;
  const dot = (p: Point, r: number, fill: string) =>
    `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${fill}"/>`;
  const player = state?.player ?? map.spawn;
  const position = state ? 'You' : 'Start';
  return `<figure class="ll-plan">
 <svg viewBox="-1 -1 42 32" role="img" aria-label="${map.name} floor plan">
 <rect x="0" y="0" width="40" height="30" rx=".6" stroke="#9aa7bd60" stroke-width=".2" fill="#090c10"/>
 ${map.hazards.map((h) => box(h, ['haste', 'heal'].includes(h.kind) ? '#69d99d' : '#e08160', 0.19)).join('')}
 ${map.blocks.map((b) => box(b, b.prop === 0 ? '#929aa5' : '#47525f')).join('')}
 ${state?.gateOpen ? '' : box(map.gate, '#ad8951')}
 ${(state?.enemies ?? []).map((e) => dot(e, 0.33, '#fa8066')).join('')}
 ${dot(map.shop, 1.02, '#6be2cc')}${dot(map.press, 1.02, '#efab52')}
 ${dot(player, 0.98, '#0f1114')}${dot(player, 0.66, '#fff')}
 </svg>
 <figcaption><span>${position}</span><span>Forge</span><span>Shop</span></figcaption>
 </figure>`;
}
