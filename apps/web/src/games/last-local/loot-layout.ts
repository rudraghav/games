import { clamp } from './sim-geometry';
import type { Pickup, Point, State } from './types';
import type { View } from './world';

export const gunScale = (v: View) => clamp(v.scale / 42, 1, 1.55);

// Bulky supply icons can mask a gun dropped at the same point. Keep the
// gun at its true position and hang a small supply badge below the ring.
// Screen-space separation also works when a phone compresses the playfield.
export function supplyOffset(v: View, s: Pick<State, 'pickups'>, position: Point) {
  const scale = gunScale(v);
  let offset = 0;
  for (const item of s.pickups) {
    if (item.kind !== 'gun' || !item.gun) continue;
    if (Math.abs(item.x - position.x) * v.scale > 52 * scale) continue;
    const dy = (item.y - position.y) * v.squash * v.scale;
    if (dy < -37 * scale || dy > 38 * scale) continue;
    offset = Math.max(offset, 24 * scale + dy, 14 * scale);
  }
  return offset;
}

export function pickupScale(v: View, kind: Pickup['kind'], offset: number, arcade: boolean) {
  return offset
    ? 0.72 * gunScale(v)
    : kind === 'gun'
      ? gunScale(v)
      : clamp(v.scale / (arcade ? 46 : 39), arcade ? 0.68 : 0.81, 1.55);
}

// Both renderers use the same screen-space footprint. A drop under a
// character yields to a faded badge so the player can still track attacks.
export function coverAlpha(
  v: View,
  s: State,
  position: Point,
  kind: Pickup['kind'],
  scale: number,
  offset: number,
  atForge = false,
) {
  const rx = kind === 'gun' ? 31 : 16;
  const pixel = v.project(position, atForge ? 0.28 : 0);
  let alpha = 1;
  // Unclaimed items stay visible underfoot without concealing the tiny player.
  const operator = v.project(s.player, 1.04);
  const center = offset ? pixel.y + offset : pixel.y - (kind === 'gun' ? 16 : 12) * scale;
  const height = (kind === 'gun' ? 21 : 16) * scale;
  if (
    Math.abs(pixel.x - operator.x) < (rx + 3) * scale + v.scale * 0.47 &&
    Math.abs(center - operator.y) < height + v.scale * 0.52
  )
    alpha *= 0.18;
  // An enemy standing over supplies is still a threat. Fade just the obscured
  // pickup, measuring in screen space because icons have a minimum pixel size.
  const extent = (rx + 4) * scale;
  for (const e of s.enemies) {
    if (Math.abs(e.x - position.x) * v.scale > extent + e.radius * v.scale) continue;
    const torso = v.project(e, 1.04);
    if (Math.abs(torso.y - center) < height + e.radius * v.scale) {
      alpha *= 0.24;
      break;
    }
  }
  return alpha;
}
