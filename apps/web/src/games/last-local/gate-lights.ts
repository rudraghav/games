import type { SimState } from './sim-model';
import { gateNames, outward, warningLight } from './gates';
import type { View } from './world';

/**
 * Name the gates a push is about to use and point at the ones out of view. The street camera has
 * its own light on the paving. The simple renderer gets a flat one here.
 */
export function gateLights(
  c: CanvasRenderingContext2D,
  v: View,
  s: SimState,
  still: boolean,
  say: (x: number, y: number, text: string, color: string) => void,
) {
  const g = s.streets ?? s.score?.rush;
  if (!g) return;
  const light = warningLight(g, s.time, still);
  if (light <= 0) return;
  for (const index of g.gates) {
    const gate = s.map.portals[index];
    if (!v.lens) {
      const out = outward(gate);
      const from = v.project(gate),
        to = v.project({ x: gate.x - out.x * 5, y: gate.y - out.y * 5 });
      const glow = c.createRadialGradient(from.x, from.y, 0, from.x, from.y, 3 * v.scale);
      glow.addColorStop(0, '#ff5a3ccc');
      glow.addColorStop(1, '#ff5a3c00');
      c.save();
      c.globalAlpha = 0.6 * light;
      c.fillStyle = glow;
      c.translate((to.x - from.x) * 0.1, (to.y - from.y) * 0.1);
      c.fillRect(from.x - 3 * v.scale, from.y - 3 * v.scale, 6 * v.scale, 6 * v.scale);
      c.restore();
    }
    if (!g.at) continue;
    const at = v.project(gate, 2.3);
    const x = Math.max(34, Math.min(v.width - 34, at.x)),
      y = Math.max(112, Math.min(v.height - 96, at.y));
    if (Math.abs(x - at.x) + Math.abs(y - at.y) < 4) {
      say(x, y, gateNames(s, [index]), '#ffb49c');
      continue;
    }
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(at.y - y, at.x - x));
    c.globalAlpha = light;
    c.beginPath();
    c.moveTo(17, 0);
    c.lineTo(-8, -12);
    c.lineTo(-3, 0);
    c.lineTo(-8, 12);
    c.closePath();
    c.lineWidth = 4;
    c.strokeStyle = '#0a1018';
    c.stroke();
    c.fillStyle = '#ff6a48';
    c.fill();
    c.restore();
  }
}
