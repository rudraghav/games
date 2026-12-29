import { elites, mortarRadius, rallyRadius, type EliteKind } from './elites';
import type { Mob } from './sim-model';
import type { View } from './world';

type Canvas = CanvasRenderingContext2D;
const ink = '#101218';
const tau = 2 * Math.PI;

function outline(c: Canvas, color: string, width: number) {
  c.lineWidth = width + 2.5;
  c.strokeStyle = ink;
  c.stroke();
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

// The marker is deliberately in screen units, so it stays legible at
// phone sizes. Distinct silhouettes preserve the tell without colour.
function emblem(c: Canvas, kind: EliteKind) {
  c.fillStyle = ink;
  c.beginPath();
  c.arc(0, 0, 9, 0, tau);
  c.fill();
  c.strokeStyle = c.fillStyle = elites[kind].color;
  c.lineWidth = 1.7;
  c.beginPath();
  if (kind === 'guard') {
    c.moveTo(-5, -5);
    c.lineTo(5, -5);
    c.lineTo(5, 1);
    c.lineTo(0, 6);
    c.lineTo(-5, 1);
    c.fill();
  } else if (kind === 'mortar') {
    c.arc(0, 0, 4, 0, tau);
    for (let i = 0; i < 4; i++) {
      c.moveTo(3, 0);
      c.lineTo(6, 0);
      c.rotate(tau / 4);
    }
    c.stroke();
  } else {
    c.moveTo(-6, -2);
    c.lineTo(-3, -2);
    c.lineTo(2, -5);
    c.lineTo(2, 5);
    c.lineTo(-3, 2);
    c.lineTo(-6, 2);
    c.fill();
    c.beginPath();
    c.arc(1, 0, 5, -0.7, 0.7);
    c.stroke();
  }
}

export function drawElite(c: Canvas, v: View, e: Mob) {
  const p = v.project(e);
  c.save();
  c.lineCap = c.lineJoin = 'round';
  if (e.elite && e.windup > 0) {
    const { color, windup } = elites[e.elite];
    const progress = 1 - e.windup / windup;
    // Lay the ring on the ground, then stroke it at an even width.
    const lie = (r: number, from = 0, to = tau) => {
      c.save();
      v.flat(c, e.mark ?? e);
      c.beginPath();
      c.arc(0, 0, r, from, to);
      c.restore();
    };
    if (e.elite === 'guard') {
      const start = e.angle - Math.PI / 2;
      const r = 0.86 * v.scale;
      lie(r, start, start + Math.PI);
      outline(c, color, 4);
    } else {
      const r = v.scale * (e.mark ? mortarRadius : rallyRadius);
      lie(r);
      if (!e.mark) c.setLineDash([5, 12]);
      outline(c, color, e.mark ? 2.5 : 1);
      c.setLineDash([]);
      lie(r * progress);
      c.fillStyle = color + (e.mark ? '42' : '13');
      c.fill();
      c.strokeStyle = color;
      c.lineWidth = 1.5;
      c.stroke();
    }
  }
  c.translate(p.x, p.y - 1.09 * v.scale * v.near(e) - 13);
  if (e.champion) {
    // No extra label over the aiming lane. The gold rim doubles as
    // the champion's health gauge even in a crowd of matching elites.
    c.beginPath();
    c.arc(0, 0, 10.5, 0, tau);
    c.lineWidth = 5;
    c.strokeStyle = ink;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 10.5, -Math.PI / 2, -Math.PI / 2 + tau * Math.max(0, e.hp / e.maxHp));
    c.strokeStyle = '#ffd367';
    c.lineWidth = 2;
    c.stroke();
    c.beginPath();
    c.moveTo(-6, -10);
    c.lineTo(-8, -17);
    c.lineTo(-3, -14);
    c.lineTo(0, -20);
    c.lineTo(3, -14);
    c.lineTo(8, -17);
    c.lineTo(6, -10);
    c.closePath();
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#ffd367';
    c.fill();
  }
  if (e.elite) emblem(c, e.elite);
  else {
    c.beginPath();
    c.moveTo(-4, 2);
    c.lineTo(0, -2);
    c.lineTo(4, 2);
    outline(c, elites.caller.color, 2);
  }
  c.restore();
}
