import { blastRadius, type Blast } from './blast';
import type { Point } from './types';
import type { View } from './world';

const tau = Math.PI * 2;
type Pen = CanvasRenderingContext2D;

function band(c: Pen, r: number, width: number, ink: string) {
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  c.strokeStyle = ink;
  c.lineWidth = width;
  c.stroke();
}

// Four swept ribbons contract into a dark core. The outer wisps stay at
// full reach, so it is possible to judge the next shot even after the pull.
function gravity(c: Pen, radius: number, t: number, still: boolean) {
  band(c, radius, 1.3, '#bea5ff87');
  c.save();
  c.rotate(still ? 0 : t * 2.8);
  for (let i = 0; i < 4; i++) {
    const tail = radius * (1 - 0.76 * t ** 2);
    c.rotate(tau / 4);
    c.beginPath();
    c.moveTo(tail, 0);
    c.bezierCurveTo(tail * 0.74, -tail * 0.51, tail * 0.1, -tail * 0.42, 0, 0);
    c.quadraticCurveTo(tail * 0.26, -tail * 0.63, tail, 0);
    c.fillStyle = i % 2 ? '#9bf1ff74' : '#c8a2ff97';
    c.fill();
    c.beginPath();
    c.arc(0, 0, radius, 0.24, 0.59);
    c.strokeStyle = '#dbd8ff';
    c.lineWidth = 1.6;
    c.stroke();
  }
  const core = Math.min(radius * 0.16, 19) * (1 - t * 0.8);
  band(c, core, 7, '#ad80ff55');
  band(c, core, 3, '#f5edff');
  c.fillStyle = '#140f28';
  c.fill();
  c.restore();
}

function detonation(c: Pen, radius: number, t: number, still: boolean) {
  const front = still ? radius : radius * (1 - 0.86 * (1 - t) ** 4);
  band(c, front, 2 + (1 - t) * 7, '#f785384d');
  band(c, front, 2.3 - t, '#ffda88');
  if (still) return;
  // Split soot and incandescent tips into two batches, no particle objects.
  for (let pass = 0; pass < 2; pass++) {
    c.beginPath();
    for (let i = pass; i < 22; i += 2) {
      const a = 2.4 * i;
      const dx = Math.cos(a),
        dy = Math.sin(a);
      const far = front * (0.59 + ((i * 7) % 11) * 0.04);
      const near = far * (0.4 + 0.6 * t);
      const w = (pass ? 1.8 : 3.5) * (1 - t);
      c.moveTo(dx * near, dy * near);
      c.lineTo(dx * far - dy * w, dy * far + dx * w);
      c.lineTo(dx * far + dy * w, dy * far - dx * w);
      c.closePath();
    }
    c.fillStyle = pass ? '#ffedb4' : '#331c19bc';
    c.fill();
  }
}

// Paint on the floor, not at muzzle height. Both passes share the caller's
// fade. Reduced motion keeps the two distances and removes radial travel.
export function drawBlast(
  c: Pen,
  v: View,
  x: number,
  y: number,
  kind: Blast,
  age: number,
  still: boolean,
  at?: Point,
) {
  c.save();
  if (v.lens && at) v.flat(c, at);
  else {
    c.translate(x, y);
    c.scale(1, v.squash);
  }
  const t = still ? 0 : age;
  if (kind !== 'vortex') detonation(c, v.scale * blastRadius.splash, t, still);
  if (kind !== 'splash') gravity(c, v.scale * blastRadius.vortex, t, still);
  c.restore();
}
