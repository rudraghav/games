import { treatments, type Treatment } from './direction';

// The only moving part of the haze is its centre. Reuse a soft mask and
// let canvas clip to its bounds instead of shading the whole screen 3x.
function haze() {
  const a = document.createElement('canvas');
  a.width = a.height = 192;
  const c = a.getContext('2d')!;
  const fog = c.createRadialGradient(96, 96, 0, 96, 96, 96);
  fog.addColorStop(0, '#b7cec71c');
  fog.addColorStop(1, '#b7cec700');
  c.fillStyle = fog;
  c.fillRect(0, 0, 192, 192);
  return a;
}

export function atmosphere(c: CanvasRenderingContext2D) {
  let fog: HTMLCanvasElement | undefined;
  let edge: CanvasGradient | undefined,
    width = 0,
    height = 0;
  const slopes = Array.from({ length: 120 }, (_, i) => 0.08 + 0.06 * Math.sin(i * 15));
  return (w: number, h: number, t: number, look: Treatment, still: boolean, hit: number) => {
    if (!edge || width !== w || height !== h) {
      width = w;
      height = h;
      edge = c.createRadialGradient(w / 2, h / 2, h * 0.19, w / 2, h / 2, Math.hypot(w, h) / 1.85);
      edge.addColorStop(0, '#02040800');
      edge.addColorStop(0.56, '#0408132c');
      edge.addColorStop(1, '#03071489');
    }
    c.fillStyle = edge;
    c.fillRect(0, 0, w, h);
    if (still) return;
    if (hit > 0) {
      c.lineWidth = 8;
      c.strokeStyle = '#f54b34';
      c.globalAlpha = Math.min(0.7, hit * 3.5);
      c.strokeRect(0, 0, w, h);
      c.globalAlpha = 1;
    }
    if (look === 'vhs') {
      c.fillStyle = '#0b0a1d09';
      c.beginPath();
      for (let j = 0; j < h; j += 4) c.rect(0, j, w, 1);
      c.fill();
      return;
    }
    if (look === 'jade') {
      fog ??= haze();
      const r = Math.min(w * 0.38, h * 0.51);
      for (let i = 0; i < 3; i++) {
        const x = w * (0.5 + 0.5 * Math.sin(t * 0.18 + i * 1.2));
        c.drawImage(fog, x - r, h * (i % 2) - r, r * 2, r * 2);
      }
    }
    const rain = look === 'rain',
      embers = look === 'ember';
    c.fillStyle = treatments[look].dust;
    if (rain) {
      c.strokeStyle = c.fillStyle;
      c.lineWidth = 0.8;
      c.globalAlpha = 0.25;
      c.beginPath();
    }
    for (let i = 0; i < (rain ? 120 : 38); i++) {
      const yr = (i * 0.1532 + t * (rain ? 1.06 : 0.064) * (1 + 0.1 * (i % 3))) % 1;
      const x = ((i * 0.618 - slopes[i] * yr + 1) % 1) * w,
        y = (embers ? 1 - yr : yr) * h;
      if (rain) {
        c.moveTo(x, y);
        c.lineTo(x - 3, y + 12);
      } else {
        c.globalAlpha = 0.22 + 0.2 * Math.sin(i + 2 * t);
        c.fillRect(x, y, 1.4, embers ? 2.5 : 1.4);
      }
    }
    if (rain) c.stroke();
    c.globalAlpha = 1;
  };
}
