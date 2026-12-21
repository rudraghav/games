import { cacheStyle } from './cache';
import type { SimState } from './sim-model';
import type { View } from './world';

const gold = '#e5b559',
  rim = '#1b1720';

export function drawCache(
  c: CanvasRenderingContext2D,
  v: View,
  s: SimState,
  arcade: boolean,
  still: boolean,
) {
  const box = s.supplyCache;
  if (!box || box.opened || box.wave !== s.wave) return;
  const p = v.project(box);
  if (p.x < -60 || p.y < -60 || p.x > v.width + 60 || p.y > v.height + 60) return;
  const style = cacheStyle(s.map.id);
  const scale = Math.max(0.9, Math.min(2.6, v.scale / 25));
  const block = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  c.save();
  c.translate(Math.round(p.x), Math.round(p.y));
  c.scale(scale, scale);
  // Fade so the overlay cannot hide a runner or the player crossing the cache.
  const overlaps = (actor: SimState['player'] | SimState['enemies'][number]) =>
    Math.abs(actor.x - box.x) < actor.radius + 0.8 && Math.abs(actor.y - box.y) < actor.radius + 1;
  if (overlaps(s.player) || s.enemies.some(overlaps)) c.globalAlpha *= 0.32;
  if (arcade) block(-15, 2, 30, 7, '#0e0a1466');
  else {
    c.beginPath();
    c.ellipse(0, 5, 17, 6, 0, 0, Math.PI * 2);
    c.fillStyle = '#0e0a1466';
    c.fill();
  }
  block(-15, -13, 30, 20, rim);
  block(-13, -15, 26, 24, rim);
  if (style === 'parcel') {
    block(-13, -12, 26, 18, '#723240');
    block(-13, -12, 26, 11, '#b46157');
    block(-13, -8, 26, 3, '#f3ca99');
    block(-2, -13, 4, 20, '#edba81');
    for (const x of [-7, 2]) {
      block(x, -16, 5, 4, '#f3ca99');
      block(x + 1, -15, 3, 2, '#923946');
    }
  } else if (style === 'crate') {
    block(-13, -13, 26, 20, '#704533');
    for (const y of [-12, -7, -2, 3]) block(-12, y, 24, 4, y < 0 ? '#b78751' : '#906039');
    for (const x of [-12, 9]) {
      block(x, -13, 3, 20, '#cc9959');
      for (const y of [-11, 4]) block(x + 1, y, 1, 2, rim);
    }
  } else if (style === 'trunk') {
    block(-13, -13, 26, 20, '#374248');
    block(-13, -13, 26, 10, '#59616a');
    block(-14, -3, 28, 2, rim);
    for (const x of [-12, 8]) {
      block(x, -14, 4, 21, rim);
      block(x, -3, 4, 5, '#b0a697');
      block(x + 1, -2, 2, 2, rim);
    }
    block(-5, 3, 10, 2, '#b0a697');
  } else {
    block(-12, -8, 24, 15, '#32616d');
    block(-14, -13, 28, 10, '#aecac8');
    block(-12, -12, 24, 6, '#719498');
    block(-14, -5, 28, 3, '#e1e1ca');
    for (const x of [-11, -8, 7, 10]) block(x, 0, 1, 5, '#1e424c');
  }
  // The same stamped diamond and aiming corners identify every breakable.
  block(-9, -13, 18, 1, s.map.accent);
  c.save();
  c.translate(0, -5);
  c.rotate(Math.PI / 4);
  block(-5, -5, 10, 10, rim);
  block(-4, -4, 8, 8, gold);
  block(-2, -2, 4, 4, rim);
  c.restore();
  const pad = still || arcade ? 0 : Math.sin(s.time * 3) * 1.2;
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const x = sx * (18 + pad),
        y = sy * (15 + pad) - 3;
      block(x, y, -sx * 5, sy * 2, gold);
      block(x, y, -sx * 2, sy * 5, gold);
    }
  c.restore();
}
