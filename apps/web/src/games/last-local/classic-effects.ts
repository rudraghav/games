import { phase } from './sim-horde';
import type { SimState } from './sim-model';

// Emissive effects are drawn into the tile layer, below actors and loot.
// The HUD traces the exact hazard footprint independently at display size.
export function drawEvent(c: CanvasRenderingContext2D, s: SimState, unit: number, still: boolean) {
  for (const h of s.map.hazards) {
    const mode = phase(h, s.time);
    if (mode === 'off') continue;
    const active = mode === 'active';
    const tick = still ? 0 : Math.floor(s.time * 12);
    const w = h.w * unit,
      height = h.h * unit;
    c.save();
    c.translate(h.x * unit, h.y * unit);
    c.beginPath();
    c.rect(-w / 2, -height / 2, w, height);
    c.clip();
    c.globalAlpha = active ? 0.85 : 0.48;
    if (h.kind === 'heal') {
      c.fillStyle = '#a5fce8';
      const size = active ? 9 : 5;
      c.fillRect(-size, -23, size * 2, 46);
      c.fillRect(-23, -size, 46, size * 2);
      if (active)
        for (let i = 0; i < 9; i++) {
          const x = ((23 * i) % 76) - 38,
            y = 38 - ((i * 9 + 2 * tick) % 76);
          c.fillStyle = '#d9fff4ad';
          c.fillRect(x - 3, y, 7, 1);
          c.fillRect(x, y - 3, 1, 7);
        }
    } else if (h.kind === 'blast') {
      const time = (s.time - h.offset + h.period) % h.period;
      const t = still
        ? 0.5
        : active
          ? Math.min(time / h.duration, 1)
          : Math.min((h.period - time) / 1.5, 1);
      const radius = active ? 6 + t * 50 : 6 + 32 * t;
      c.strokeStyle = active ? '#ffd097' : '#ffb25d';
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        c.fillStyle = active ? '#ffedd2' : '#ff8c51';
        c.fillRect(radius + 3, -1, 14, 2);
        if (active)
          for (let j = 0; j < 6; j++)
            c.fillRect(radius * (0.5 + j / 10), -radius / 2 + ((j * 15) % radius), 2, 3);
      }
    } else if (h.kind === 'burn') {
      for (let i = 0; i < 48; i++) {
        const x = ((i * 37) % w) - w / 2,
          y = ((i * 29) % (height - 10)) - height / 2 + 10;
        const k = (i * 5 + tick) % 9;
        c.fillStyle = active ? '#e76525' : '#f5bb64';
        c.fillRect(x, y, 5, 2);
        if (!active) continue;
        c.fillRect(x + 1, y - k, 3, k);
        c.fillStyle = '#ffda74';
        c.fillRect(x + 1, y - 3, 2, 4);
        c.fillRect(x + 3, y - 2 * k - 1, 1, 2);
      }
    } else if (h.kind === 'fog') {
      for (let i = 0; i < 28; i++) {
        const x = ((i * 57 + tick * (1 + (i % 2))) % (w + 56)) - w / 2 - 56,
          y = ((i * 17) % height) - height / 2;
        c.fillStyle = '#d7dedd29';
        c.fillRect(x, y, 38, 6);
        c.fillStyle = '#ecfff420';
        c.fillRect(x + 11, y - 3, 44, 5);
      }
    }
    c.restore();
  }
}
