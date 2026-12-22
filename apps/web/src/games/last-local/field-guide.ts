import type { SimState } from './sim-model';
import type { Pickup } from './types';
import type { View } from './world';

// Point toward a refill only near the end of the last magazine. Supplies
// under the player's feet will be collected on the next simulation step.
export function refillTarget(s: SimState) {
  const p = s.player,
    slot = p.primary;
  if (s.map.id !== 'field' || !slot || slot.reserve || slot.ammo > Math.ceil(slot.gun.mag * 0.35))
    return;
  let best: Pickup | undefined,
    limit = Infinity;
  for (const item of s.pickups) {
    if (item.kind !== 'ammo') continue;
    const d = (p.x - item.x) ** 2 + (p.y - item.y) ** 2;
    if (d < limit) {
      best = item;
      limit = d;
    }
  }
  return limit > (s.swarm ? 1.95 : 1.23) ** 2 ? best : undefined;
}

export function pointToAmmo(c: CanvasRenderingContext2D, v: View, s: SimState) {
  const pack = refillTarget(s);
  if (!pack) return;
  const p = s.player,
    a = v.project(p),
    b = v.project(pack);
  c.save();
  if (b.x > 17 && b.x < v.width - 17 && b.y > 76 && b.y < v.height - 69) {
    c.translate(b.x, b.y - 11);
    c.beginPath();
    c.arc(0, 0, 18, 0, 2 * Math.PI);
    c.strokeStyle = '#ffce70';
    c.lineWidth = 1.8;
    c.stroke();
  } else {
    c.translate(a.x, a.y);
    c.rotate(Math.atan2(pack.y - p.y, pack.x - p.x));
    c.translate(v.scale * 1.22, 0);
    c.beginPath();
    c.moveTo(7, 0);
    c.lineTo(-4, -6);
    c.lineTo(-1, 0);
    c.lineTo(-4, 6);
    c.closePath();
    c.lineWidth = 3;
    c.strokeStyle = '#251910';
    c.stroke();
    c.fillStyle = '#ffca6e';
    c.fill();
  }
  c.restore();
}
