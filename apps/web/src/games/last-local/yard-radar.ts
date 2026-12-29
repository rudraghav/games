import { localX, localY, roaming } from './sim-geometry';
import type { View } from './world';
import type { SimState } from './sim-model';
import { crew } from './operator-art';

// North is up. Only draw living enemies that have actually spawned.
// The boss bar takes this slot during boss fights.
export function yardRadar(c: CanvasRenderingContext2D, v: View, s: SimState) {
  c.save();
  const x = Math.round(v.width * 0.5) - 40;
  c.translate(x - 5, 9);
  c.fillStyle = '#090d12da';
  c.fillRect(-3, -3, 74, 57);
  c.strokeStyle = '#a9d3ca75';
  c.lineWidth = 1;
  c.strokeRect(-2.5, -2.5, 73, 56);
  const open = roaming(s);
  const block = (x: number, y: number, w: number, h: number) => {
    if (open) {
      x = localX(x, s.player.x);
      y = localY(y, s.player.y);
    }
    c.fillRect((x - w / 2) * 1.7, (y - h / 2) * 1.7, w * 1.7, h * 1.7);
  };
  c.fillStyle = '#56636b';
  for (const b of s.map.blocks) block(b.x, b.y, b.w, b.h);
  if (s.map.id !== 'field' && !s.gateOpen) {
    c.fillStyle = '#e5b264';
    const { x, y, w, h } = s.map.gate;
    block(x, y, w, h);
  }
  for (const d of s.doors ?? []) {
    c.fillStyle = d.hp ? '#87e8ce' : '#f08651';
    block(d.x, d.y, 1.4, 4);
  }
  for (const e of s.enemies) {
    c.fillStyle = e.plate ? '#88c8fc' : e.windup || e.charge ? '#fff3c1' : '#fb6953cf';
    block(e.x, e.y, 1.15, 1.15);
  }
  if (s.map.id === 'field') {
    for (const item of s.pickups) {
      c.fillStyle = item.gun ? '#efab52' : '#6be2cc';
      block(item.x, item.y, 1.7, 1.7);
    }
  }
  for (const mate of s.team ?? []) {
    c.save();
    c.translate(mate.x * 1.7, mate.y * 1.7);
    c.rotate(Math.PI / 4);
    c.fillStyle = '#0a1e23';
    c.fillRect(-4, -4, 8, 8);
    c.fillStyle = mate.hp > 0 ? crew[mate.id] : '#ff654c';
    c.fillRect(-2.8, -2.8, 5.6, 5.6);
    c.restore();
  }
  c.translate((open ? 20 : s.player.x) * 1.7, (open ? 15 : s.player.y) * 1.7);
  c.rotate(s.player.angle);
  c.fillStyle = '#ffea9c';
  c.strokeStyle = '#07090d';
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(5, 0);
  c.lineTo(-2.5, -3);
  c.lineTo(-1.4, 0);
  c.lineTo(-2.5, 3);
  c.closePath();
  c.stroke();
  c.fill();
  c.restore();
}
