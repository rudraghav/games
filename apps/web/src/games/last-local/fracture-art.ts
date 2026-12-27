import { shatterRadius } from './ice';
import type { Cue } from './types';
import type { View } from './world';

type Canvas = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const steel = '#b5daee',
  ice = '#bcf5fc',
  gold = '#ffc264';

// A short silhouette at the point of contact communicates the outcome even
// without sound, blood or motion. Always use a surface or shot bearing from
// the simulation. The player may already be facing in another direction.
export function drawFracture(c: Canvas, v: View, f: Cue, age: number, still: boolean) {
  const type = f.contact;
  if (!type || type === 'cache') return;
  const broken = type === 'breach';
  const frozen = type === 'ice';
  const pos = v.project(frozen && f.to ? f.to : f, 1.04);
  const u = v.scale;
  const t = still ? 0.48 : Math.min(1, age * 1.28);
  const spread = 1 - (1 - t) ** 3;
  const light = frozen ? ice : broken || type === 'ricochet' ? gold : steel;
  c.save();
  c.translate(pos.x, pos.y);
  c.scale(1, v.squash);
  c.rotate(f.angle ?? 0);
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1.1, u * 0.032);
  if (type === 'guard' || type === 'plate') {
    const r = u * (0.52 + 0.12 * spread);
    c.beginPath();
    c.arc(r, 0, r, Math.PI * 0.68, Math.PI * 1.32);
    c.strokeStyle = '#18273c';
    c.lineWidth += 3;
    c.stroke();
    c.strokeStyle = light;
    c.lineWidth -= 3;
    c.stroke();
    if (type === 'guard') {
      c.beginPath();
      c.moveTo(-r * 0.35, -r * 0.32);
      c.lineTo(-r * 0.54, 0);
      c.lineTo(-r * 0.35, r * 0.32);
      c.stroke();
    }
  }
  if (frozen || broken) {
    const count = frozen ? 9 : 5;
    const radius = frozen ? shatterRadius : 1.04;
    for (let i = 0; i < count; i++) {
      const a = frozen ? (i * tau) / count + 0.06 * (i % 3) : (i - 2) * 0.76 + 0.29;
      const r = u * radius * (0.2 + 0.73 * spread) * (0.72 + ((i * 7) % 5) * 0.066);
      const x = Math.cos(a) * r,
        y = Math.sin(a) * r;
      const d = u * (0.18 + (i % 3) * 0.05) * (1 - 0.51 * t);
      c.save();
      c.translate(x, y - u * t * (1 - t) * 0.94);
      c.rotate(a + (i % 2 ? 1 : -1) * t * (broken ? 4.5 : 0.93));
      c.beginPath();
      c.moveTo(-d, 0);
      c.lineTo(-0.23 * d, -0.51 * d);
      c.lineTo(d, broken ? -d * 0.24 : 0);
      c.lineTo(broken ? d * 0.46 : -d * 0.36, d * 0.49);
      c.closePath();
      c.fillStyle = frozen ? (i % 2 ? '#57aeca' : '#35728e') : '#435368';
      c.fill();
      c.strokeStyle = light;
      c.stroke();
      c.restore();
    }
  }
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.55 + (frozen ? i * 0.74 : broken || type === 'ricochet' ? 0 : Math.PI);
    const dx = Math.cos(a),
      dy = Math.sin(a);
    const r = (0.05 + spread * (0.34 + (i % 2) * 0.24)) * u;
    c.moveTo(dx * r * t, dy * r * t);
    c.lineTo(dx * r, dy * r);
  }
  c.strokeStyle = light;
  c.stroke();
  c.restore();
}
