import { localX, localY, roaming } from './sim-geometry';
import { cacheName } from './cache';
import { phase } from './sim-horde';
import type { SimState } from './sim-model';
import { crew } from './operator-art';
import type { Arena, Hazard, Point, Rect } from './types';

// A map can have two effects running at once or switch sides without a gap.
// Use the next start or end across the entire map, on the local stop's clock.
export function eventClock({ map, time }: SimState) {
  let next = Infinity,
    end = Infinity,
    active = 0;
  for (const h of map.hazards) {
    const elapsed = time - h.offset;
    if (phase(h, time) === 'active') {
      active++;
      end = Math.min(end, h.duration - (elapsed % h.period));
    } else {
      next = Math.min(next, elapsed < 0 ? -elapsed : h.period - (elapsed % h.period));
    }
  }
  const remaining = Math.min(next, end);
  if (!Number.isFinite(remaining)) return '';
  const seconds = Math.max(0.1, Math.ceil(remaining * 10 - 1e-8) / 10) + 's';
  if (!active) return ' in ' + seconds;
  return active > 1 || next <= end ? ' · changes in ' + seconds : ' · ' + seconds + ' left';
}

const box = (r: Rect, fill: string, opacity = 1, border = '') =>
  `<rect x="${r.x - r.w / 2}" y="${r.y - r.h / 2}" width="${r.w}" height="${r.h}" rx=".2" fill="${fill}" fill-opacity="${opacity}" ${border}/>`;
const dot = (p: Point, r: number, fill: string) =>
  `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${fill}"/>`;

function zone(h: Hazard, time?: number) {
  const stage = time === undefined ? 'off' : phase(h, time);
  const safe = h.kind === 'haste' || h.kind === 'heal';
  if (stage === 'off') return box(h, safe ? '#69d99d' : '#e08160', 0.19);
  const warn = stage === 'warn';
  const color = safe ? '#7ae6b2' : warn ? '#ffc967' : '#ff654c';
  const stroke = `stroke="${color}" stroke-width=".4"${warn ? ' stroke-dasharray="1 .7"' : ''}`;
  return box(h, color, warn ? 0.17 : 0.42, stroke);
}

// Draw the real collision rectangles. The paused plan tracks the open gate and
// the player, and never contains future spawns or invisible loot.
export function radar(map: Arena, state?: SimState) {
  const field = map.id === 'field';
  const player = state?.player ?? map.spawn;
  const open = state && roaming(state);
  const relative = (point: Point) =>
    open ? { x: localX(point.x, player.x), y: localY(point.y, player.y) } : point;
  const position = state ? 'You' : 'Start';
  const cache = state?.supplyCache;
  const sealed = cache && !cache.opened && cache.wave === state?.wave;
  const name = cacheName(map.id);
  // Paint the dormant footprint first when effects alternate on the same tile.
  const zones = map.hazards
    .slice()
    .sort((a, b) =>
      state ? Number(phase(a, state.time) !== 'off') - Number(phase(b, state.time) !== 'off') : 0,
    );
  return `<figure class="ll-plan">
 <svg viewBox="-1 -1 42 32" role="img" aria-label="${map.name} floor plan">
 <rect x="0" y="0" width="40" height="30" rx=".6" stroke="#9aa7bd60" stroke-width=".2" fill="#090c10"/>
 ${open ? '<path d="M 20 0 V 30 M 0 15 H 40" stroke="#a7cebf35" stroke-width=".12"/><circle cx="20" cy="15" r="9" stroke="#a7cebf65" fill="none" stroke-dasharray=".55 .55" stroke-width=".13"/>' : ''}
 ${zones.map((h) => zone(h, state?.time)).join('')}
 ${map.blocks.map((b) => box(b, b.prop === 0 ? '#929aa5' : '#47525f')).join('')}
 ${(state?.doors ?? []).map((d) => box({ ...d, w: 1, h: 4 }, d.hp > 0 ? '#70e5be' : '#ff6344')).join('')}
 ${field || state?.gateOpen ? '' : box(map.gate, '#ad8951')}
 ${(state?.enemies ?? []).map((e) => dot(relative(e), 0.33, '#fa8066')).join('')}
 ${
   field
     ? (state?.pickups ?? [])
         .map((item) => dot(relative(item), 0.65, item.gun ? '#efab52' : '#6be2cc'))
         .join('')
     : dot(map.shop, 1.02, '#6be2cc') + dot(map.press, 1.02, '#efab52')
 }
 ${sealed ? `<path transform="translate(${cache.x} ${cache.y})" d="M0 -1.5 1.5 0 0 1.5 -1.5 0Z" stroke="#ffc967" stroke-width=".55" fill="#19131a"><title>${name}</title></path>` : ''}
 ${(state?.team ?? []).map((p) => `<path transform="translate(${p.x} ${p.y})" d="M0 -1.3 1.3 0 0 1.3 -1.3 0Z" fill="${crew[p.id]}" stroke="#142320" stroke-width=".38"><title>Teammate</title></path>`).join('')}
 ${dot(relative(player), 0.98, '#0f1114')}${dot(relative(player), 0.66, '#fff')}
 </svg>
 <figcaption><span>${position}</span><span>${field ? 'Guns' : 'Forge'}</span><span>${field ? 'Ammo' : 'Shop'}</span></figcaption>
 ${sealed ? `<div class="ll-supply-hint"><b aria-hidden="true">◇</b> Shoot the ${name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}</div>` : ''}
 </figure>`;
}
